import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

// Persistent conversation sessions. Sessions survive bot restarts and expire
// after config.sessionTtlMs of inactivity. State is cached in memory and
// written through to disk atomically (tmp file + rename) on every change.

const sessionsFile = () => path.join(config.storageDir, 'sessions.json');

let cache = null;

function load() {
  if (cache) return cache;
  cache = new Map();
  let entries = {};
  try {
    entries = JSON.parse(fs.readFileSync(sessionsFile(), 'utf8'));
  } catch {
    // Missing or unreadable store: start with an empty session set.
  }
  const now = Date.now();
  for (const [chatId, session] of Object.entries(entries)) {
    if (
      session &&
      typeof session.step === 'string' &&
      typeof session.updatedAt === 'number' &&
      now - session.updatedAt < config.sessionTtlMs
    ) {
      cache.set(chatId, session);
    }
  }
  return cache;
}

function persist() {
  fs.mkdirSync(config.storageDir, { recursive: true });
  const tmp = `${sessionsFile()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(Object.fromEntries(cache), null, 2));
  fs.renameSync(tmp, sessionsFile());
}

export function getSession(chatId) {
  const key = String(chatId);
  const session = load().get(key);
  if (!session) return null;
  if (Date.now() - session.updatedAt >= config.sessionTtlMs) {
    load().delete(key);
    persist();
    return null;
  }
  return session;
}

export function saveSession(chatId, step, data = {}) {
  load().set(String(chatId), { step, data, updatedAt: Date.now() });
  persist();
}

export function clearSession(chatId) {
  if (load().delete(String(chatId))) persist();
}
