#!/usr/bin/env node
/**
 * i18n auto-translation sync for src/i18n/translations.ts
 *
 * Source of truth: the `fa` (Persian) object. `en` and `ar` are regenerated
 * from it so that every add/remove in `fa` is mirrored automatically:
 *   - new string keys  -> machine-translated (Gemini) into en/ar
 *   - new arrays       -> element-wise machine-translated into en/ar
 *   - removed keys     -> dropped from en/ar (orphans cleaned)
 *   - changed keys     -> untouched (existing translations are preserved)
 *   - function keys    -> kept (existing implementation transplanted verbatim;
 *                         missing ones reference the `fa` implementation)
 *
 * Modes:
 *   node scripts/i18n-sync.mjs            sync (translate + rewrite file)
 *   node scripts/i18n-sync.mjs --check    verify parity only, exit 1 on gaps
 *   node scripts/i18n-sync.mjs --no-api   sync without network (fa fallback)
 *
 * Requires GEMINI_API_KEY in .env (repo root) for real translations; without
 * it missing keys fall back to the Persian text so the UI never shows raw keys.
 *
 * Safety: the file is written only after the regenerated module re-imports and
 * every previously-existing key still resolves (values preserved, functions
 * still functions, arrays deep-equal). On any mismatch the backup is restored.
 */
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdtempSync, copyFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const TS_FILE = join(ROOT, 'src', 'i18n', 'translations.ts');

const argv = new Set(process.argv.slice(2));
const CHECK_ONLY = argv.has('--check');
const NO_API = argv.has('--no-api');

const LANGS = {
  en: { name: 'English', label: 'en' },
  ar: { name: 'Arabic (Modern Standard)', label: 'ar' },
};

// ---------------------------------------------------------------------------
// Load translations.ts as a real module via esbuild
// ---------------------------------------------------------------------------
async function importModule(source, tag) {
  const tmp = mkdtempSync(join(tmpdir(), `i18n-${tag}-`));
  const outfile = join(tmp, 'translations.mjs');
  const entry = join(tmp, 'entry.ts');
  writeFileSync(entry, source, 'utf8');
  await build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    format: 'esm',
    platform: 'neutral',
    logLevel: 'silent',
  });
  const mod = await import(pathToFileURL(outfile).href);
  if (!mod?.TRANSLATIONS?.fa) throw new Error('TRANSLATIONS not found in translations.ts');
  rmSync(tmp, { recursive: true, force: true });
  return mod.TRANSLATIONS;
}

// ---------------------------------------------------------------------------
// Flatten helpers
// ---------------------------------------------------------------------------
function flatten(obj, prefix = '', out = new Map()) {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (Array.isArray(value)) {
      out.set(path, { type: 'array', value });
    } else if (value !== null && typeof value === 'object') {
      flatten(value, path, out);
    } else {
      out.set(path, { type: typeof value === 'function' ? 'function' : 'string', value });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Gemini machine translation (batched, placeholder-safe)
// ---------------------------------------------------------------------------
function loadEnvKey() {
  try {
    const env = readFileSync(join(ROOT, '.env'), 'utf8');
    const line = env.split(/\r?\n/).find((l) => l.trim().startsWith('GEMINI_API_KEY='));
    const value = line ? line.split('=').slice(1).join('=').trim() : '';
    return value || null;
  } catch {
    return null;
  }
}

const PLACEHOLDER_RE = /\{[^}]+\}/g;

function placeholdersOf(text) {
  return (String(text).match(PLACEHOLDER_RE) ?? []).sort().join('|');
}

async function callGemini(prompt, apiKey) {
  const res = await fetch(
    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.15, responseMimeType: 'application/json' },
      }),
      signal: AbortSignal.timeout(120_000),
    }
  );
  if (!res.ok) throw new Error(`gemini ${res.status}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('gemini returned non-JSON');
    return JSON.parse(match[0]);
  }
}

async function translateItems(items, lang, apiKey) {
  const { name } = LANGS[lang];
  const payload = Object.fromEntries(items.map(([id, text]) => [id, String(text)]));
  const prompt =
    `You are a professional UI localizer for a vehicle import tracking web app ` +
    `(car shipping corridor Dubai -> Bandar Lengeh -> Anzali).\n` +
    `Translate the following Persian (fa) UI strings into ${name} (${lang}).\n` +
    `Rules:\n` +
    `- Keep every placeholder exactly as-is, e.g. {order_code}, {stage_name}, {count}.\n` +
    `- Keep brand/product words untranslated: Bale, EPL, VIN.\n` +
    `- Use concise, professional product-UI tone (buttons, labels, toasts).\n` +
    `- Return ONLY JSON: an object mapping each id to its translated string.\n\n` +
    `JSON input:\n${JSON.stringify(payload, null, 0)}`;

  let parsed = null;
  for (let attempt = 0; attempt < 2 && !parsed; attempt += 1) {
    try {
      parsed = await callGemini(prompt, apiKey);
    } catch (err) {
      if (attempt === 1) console.warn(`  ! translation API failed for ${lang}: ${err.message}`);
      else await new Promise((r) => setTimeout(r, 1500));
    }
  }
  const out = new Map();
  if (!parsed) return out;
  for (const [id, translated] of Object.entries(parsed)) {
    if (typeof translated !== 'string' || !translated.trim()) continue;
    const source = payload[id];
    // Placeholder integrity: reject translations that dropped a placeholder
    if (placeholdersOf(source) !== placeholdersOf(translated)) continue;
    out.set(id, translated.trim());
  }
  return out;
}

// ---------------------------------------------------------------------------
// Function-key source transplant (string/template-aware balanced scanner)
// ---------------------------------------------------------------------------
function isIdentStart(ch) {
  return /[A-Za-z_$]/.test(ch);
}
function isIdentPart(ch) {
  return /[\w$]/.test(ch);
}

/** Scan from `start` (just after `key:`) to the end of the value expression. */
function skipValue(src, start, n) {
  let i = start;
  let paren = 0;
  let brace = 0;
  let bracket = 0;
  while (i < n) {
    const ch = src[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      i += 1;
      while (i < n) {
        if (src[i] === '\\') {
          i += 2;
          continue;
        }
        if (src[i] === quote) break;
        i += 1;
      }
      i += 1;
      continue;
    }
    if (ch === '(') paren += 1;
    else if (ch === ')') paren -= 1;
    else if (ch === '{') brace += 1;
    else if (ch === '}') {
      if (brace === 0 && paren === 0 && bracket === 0) return i; // end of enclosing object
      brace -= 1;
    } else if (ch === '[') bracket += 1;
    else if (ch === ']') bracket -= 1;
    else if (ch === ',' && paren === 0 && brace === 0 && bracket === 0) return i;
    i += 1;
  }
  return n;
}

/**
 * Walks the object body (text between the outer braces) and records the exact
 * source text of every function-valued leaf, keyed by its dotted path.
 */
function mapFunctionLines(bodySource) {
  const map = new Map();
  const stack = [];
  const n = bodySource.length;
  let i = 0;
  while (i < n) {
    const ch = bodySource[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (ch === '{') {
      i += 1;
      continue;
    }
    if (ch === '}') {
      stack.pop();
      i += 1;
      continue;
    }
    if (ch === ',') {
      i += 1;
      continue;
    }
    if (!isIdentStart(ch) && ch !== "'" && ch !== '"') {
      i += 1;
      continue;
    }
    // Read the key
    let key;
    if (ch === "'" || ch === '"') {
      const quote = ch;
      let j = i + 1;
      let name = '';
      while (j < n && bodySource[j] !== quote) {
        if (bodySource[j] === '\\') j += 1;
        name += bodySource[j];
        j += 1;
      }
      key = name;
      i = j + 1;
    } else {
      let j = i;
      while (j < n && isIdentPart(bodySource[j])) j += 1;
      key = bodySource.slice(i, j);
      i = j;
    }
    while (i < n && /\s/.test(bodySource[i])) i += 1;
    if (bodySource[i] !== ':') continue; // stray token; skip
    i += 1;
    while (i < n && /\s/.test(bodySource[i])) i += 1;
    if (bodySource[i] === '{') {
      stack.push(key);
      i += 1;
      continue;
    }
    if (bodySource[i] === '[') {
      i = skipValue(bodySource, i + 1, n); // skip balanced array
      if (bodySource[i] === ',') i += 1;
      continue;
    }
    const valueStart = i;
    const valueEnd = skipValue(bodySource, i, n);
    const valueText = bodySource.slice(valueStart, valueEnd).trim();
    if (valueText.includes('=>')) {
      map.set([...stack, key].join('.'), valueText);
    }
    i = valueEnd;
    if (bodySource[i] === ',') i += 1;
  }
  return map;
}

// ---------------------------------------------------------------------------
// Code generation
// ---------------------------------------------------------------------------
const IDENT_RE = /^[A-Za-z_$][\w$]*$/;

function renderString(value) {
  const escaped = String(value)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\r?\n/g, '\\n');
  return `'${escaped}'`;
}

function renderValue(node, indent) {
  const pad = ' '.repeat(indent);
  if (node === null || node === undefined) return renderString('');
  if (node.__fnRef) return `fa.${node.__fnRef}`;
  if (node.__fnSrc) return node.__fnSrc;
  if (node.__arr) {
    const items = node.__arr.map((v) => renderString(v));
    if (items.length <= 3) return `[${items.join(', ')}]`;
    return `[\n${items.map((i) => `${pad}  ${i}`).join(',\n')},\n${pad}]`;
  }
  if (typeof node === 'string') return renderString(node);
  const entries = Object.entries(node);
  const lines = entries.map(([key, child]) => {
    const label = IDENT_RE.test(key) ? key : `'${key.replace(/'/g, "\\'")}'`;
    return `${pad}${label}: ${renderValue(child, indent + 2)},`;
  });
  return `{\n${lines.join('\n')}\n${' '.repeat(indent - 2)}}`;
}

/** Build target tree in fa's exact key order, preserving approved translations. */
function buildTargetTree(faObj, targetObj, translations, fnLineMap) {
  function walk(faNode, targetNode, faPath) {
    const out = {};
    for (const [key, faValue] of Object.entries(faNode)) {
      const path = faPath ? `${faPath}.${key}` : key;
      const existing = targetNode && typeof targetNode === 'object' ? targetNode[key] : undefined;
      if (Array.isArray(faValue)) {
        if (Array.isArray(existing) && existing.length === faValue.length) {
          out[key] = { __arr: existing.map((v) => String(v)) }; // keep approved array
        } else {
          const items = faValue.map((v, i) => {
            const translated = translations.get(`${path}.${i}`);
            return { translated: translated ?? String(v), fallback: !translations.has(`${path}.${i}`) };
          });
          out[key] = { __arr: items.map((it) => it.translated) };
        }
      } else if (typeof faValue === 'function') {
        if (typeof existing === 'function' && fnLineMap.has(path)) {
          out[key] = { __fnSrc: fnLineMap.get(path) }; // transplant existing source
        } else {
          out[key] = { __fnRef: path }; // reference the fa implementation
        }
      } else if (faValue !== null && typeof faValue === 'object') {
        out[key] = walk(faValue, typeof existing === 'object' && existing !== null ? existing : {}, path);
      } else if (typeof existing === 'string' && existing.trim()) {
        out[key] = existing; // preserve human-approved translation
      } else if (translations.has(path)) {
        out[key] = translations.get(path);
      } else {
        out[key] = faValue; // last-resort fallback (fa text)
      }
    }
    return out;
  }
  return walk(faObj, targetObj ?? {}, '');
}

function collectPaths(obj, prefix = '', out = new Map()) {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      collectPaths(value, path, out);
    } else {
      out.set(path, value);
    }
  }
  return out;
}

function deepEqualArrays(a, b) {
  return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]);
}

function matchObjectBrace(src, openIdx) {
  let depth = 0;
  let i = openIdx;
  const n = src.length;
  while (i < n) {
    const ch = src[i];
    if (ch === "'" || ch === '"' || ch === '`') {
      const quote = ch;
      i += 1;
      while (i < n) {
        if (src[i] === '\\') {
          i += 2;
          continue;
        }
        if (src[i] === quote) break;
        i += 1;
      }
      i += 1;
      continue;
    }
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
    i += 1;
  }
  return -1;
}

function patchBlock(source, constName, rendered) {
  const marker = `const ${constName}: TranslationDict = `;
  const start = source.indexOf(marker);
  if (start === -1) throw new Error(`marker not found: ${constName}`);
  const braceStart = source.indexOf('{', start);
  if (braceStart === -1) throw new Error(`block opening not found: ${constName}`);
  const braceEnd = matchObjectBrace(source, braceStart);
  if (braceEnd === -1) throw new Error(`block end not found: ${constName}`);
  let after = braceEnd + 1;
  if (source[after] === ';') after += 1;
  return source.slice(0, start) + marker + rendered + ';' + source.slice(after);
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  console.log(`i18n-sync: ${CHECK_ONLY ? 'check' : 'sync'} (${NO_API ? 'no-api' : 'api'})`);
  const originalSource = readFileSync(TS_FILE, 'utf8');
  const T = await importModule(originalSource, 'load');
  const faLeaves = flatten(T.fa);
  console.log(`fa (base): ${faLeaves.size} keys`);

  const apiKey = NO_API ? null : loadEnvKey();
  if (!NO_API && !apiKey) console.log('GEMINI_API_KEY not found — falling back to Persian text for missing keys.');

  let hasGap = false;
  let nextSource = originalSource;

  for (const lang of Object.keys(LANGS)) {
    const target = T[lang];
    const targetFlat = flatten(target);

    const missing = new Map();
    for (const [path, info] of faLeaves) {
      const existing = targetFlat.get(path);
      if (!existing) {
        missing.set(path, info);
        continue;
      }
      if (info.type === 'array' && existing.type !== 'array') missing.set(path, info);
      if (info.type === 'string' && existing.type !== 'string') missing.set(path, info);
    }
    const orphans = [...targetFlat.keys()].filter((p) => !faLeaves.has(p));

    console.log(`\n[${lang}] missing: ${missing.size}, orphans: ${orphans.length}`);
    if (orphans.length) {
      hasGap = true;
      for (const p of orphans.slice(0, 20)) console.log(`  - orphan: ${p}`);
      if (orphans.length > 20) console.log(`  ... ${orphans.length - 20} more`);
    }
    if (missing.size) hasGap = true;

    if (CHECK_ONLY) {
      for (const p of missing.keys()) console.log(`  + missing: ${p}`);
      continue;
    }

    // Translation items: plain strings + array elements
    const items = [];
    for (const [path, info] of missing) {
      if (info.type === 'array') {
        info.value.forEach((v, i) => items.push([`${path}.${i}`, String(v)]));
      } else {
        items.push([path, info.value]);
      }
    }
    const translations = new Map();
    if (items.length && apiKey) {
      const BATCH = 50;
      for (let i = 0; i < items.length; i += BATCH) {
        const batch = items.slice(i, i + BATCH);
        const got = await translateItems(batch, lang, apiKey);
        for (const [id, text] of got) translations.set(id, text);
      }
      const translatedCount = [...translations.keys()].filter((k) => !k.includes('.__')).length;
      console.log(`  machine-translated: ${translatedCount}/${items.length} items (rest fell back to fa text)`);
    } else if (items.length) {
      for (const [id, text] of items) translations.set(id, text);
      console.log('  filled missing items with fa text (no API)');
    }

    const blockMatch = originalSource.match(new RegExp(`const ${lang}: TranslationDict = \\{[\\s\\S]*?\\n\\};`));
    const fnLineMap = blockMatch
      ? mapFunctionLines(blockMatch[0].slice(blockMatch[0].indexOf('{') + 1, blockMatch[0].lastIndexOf('}')))
      : new Map();

    const tree = buildTargetTree(T.fa, target, translations, fnLineMap);
    const rendered = renderValue(tree, 2);
    nextSource = patchBlock(nextSource, lang, rendered);
    console.log(`  regenerated ${lang} block`);
  }

  if (!CHECK_ONLY && nextSource !== originalSource) {
    if (process.env.I18N_DEBUG_DUMP) writeFileSync(process.env.I18N_DEBUG_DUMP, nextSource, 'utf8');
    // --- Safety verification before writing ---
    let newT;
    try {
      newT = await importModule(nextSource, 'verify');
    } catch (err) {
      console.error('verification: regenerated file failed to import — aborting, no changes written.', err);
      process.exit(1);
    }
    let corrupted = false;
    for (const lang of Object.keys(LANGS)) {
      const oldPaths = collectPaths(T[lang]);
      const newPaths = collectPaths(newT[lang]);
      for (const [path, oldValue] of oldPaths) {
        const newValue = newPaths.get(path);
        if (newValue === undefined) {
          console.error(`verification FAILED [${lang}]: existing key lost: ${path}`);
          corrupted = true;
          continue;
        }
        if (typeof oldValue === 'function' && typeof newValue !== 'function') {
          console.error(`verification FAILED [${lang}]: function lost: ${path}`);
          corrupted = true;
        }
        if (Array.isArray(oldValue) && !deepEqualArrays(oldValue, newValue)) {
          console.error(`verification FAILED [${lang}]: array changed: ${path}`);
          corrupted = true;
        }
        if (typeof oldValue === 'string' && oldValue !== newValue) {
          console.error(`verification FAILED [${lang}]: approved string changed: ${path}`);
          corrupted = true;
        }
      }
    }
    if (corrupted) {
      console.error('verification failed — no changes written.');
      process.exit(1);
    }
    copyFileSync(TS_FILE, `${TS_FILE}.bak`);
    writeFileSync(TS_FILE, nextSource, 'utf8');
    console.log(`\n${TS_FILE} updated (backup at translations.ts.bak).`);
  }

  if (CHECK_ONLY) {
    if (hasGap) {
      console.log('\ni18n check FAILED — run `npm run i18n:sync` to fix.');
      process.exit(1);
    }
    console.log('\ni18n check OK — all languages complete.');
    return;
  }
  console.log('\ni18n sync done.');
}

export { buildTargetTree, renderValue, mapFunctionLines, patchBlock, flatten, importModule };

const isMain = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isMain) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
