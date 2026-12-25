import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { assertConfig, config } from './config.js';
import { baleApi } from './baleApi.js';
import { handleUpdate } from './bot.js';

const log = (...args) => console.log(new Date().toISOString(), ...args);
const logError = (...args) => console.error(new Date().toISOString(), ...args);

// Last confirmed update id, persisted so a restart never replays old updates.
const offsetFile = () => path.join(config.storageDir, 'polling-offset');

function readOffset() {
  try {
    const value = Number(fs.readFileSync(offsetFile(), 'utf8').trim());
    return Number.isInteger(value) && value >= 0 ? value : 0;
  } catch {
    return 0;
  }
}

function writeOffset(offset) {
  fs.mkdirSync(config.storageDir, { recursive: true });
  fs.writeFileSync(offsetFile(), String(offset));
}

function healthServer(mode) {
  return http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, mode }));
      return;
    }
    res.writeHead(404);
    res.end();
  });
}

let stopping = false;
const servers = new Set();

function listen(server) {
  servers.add(server);
  server.listen(config.port, () => {
    log(`HTTP server listening on port ${config.port}`);
  });
}

async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  log(`Received ${signal}; shutting down gracefully.`);
  for (const server of servers) {
    await new Promise((resolve) => server.close(resolve));
  }
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

async function runPolling() {
  log('Bot started in polling mode.');
  // Polling has no inbound webhook endpoint, but a health endpoint is still
  // required so hosts (Render, systemd, Docker) can probe the process.
  listen(healthServer('polling'));
  let offset = readOffset();
  if (offset > 0) log(`Resumed polling from persisted offset ${offset}.`);
  while (!stopping) {
    try {
      const updates = await baleApi.getUpdates(offset);
      for (const update of updates) {
        offset = update.update_id + 1;
        await handleUpdate(update);
      }
      if (updates.length > 0) writeOffset(offset);
    } catch (err) {
      if (stopping) break;
      logError('Polling error:', err.message);
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }
}

async function runWebhook() {
  const server = http.createServer(async (req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, mode: 'webhook' }));
      return;
    }
    if (req.method === 'GET' && req.url.startsWith(config.webhookPath)) {
      res.writeHead(200);
      res.end('ok');
      return;
    }
    if (req.method !== 'POST' || !req.url.startsWith(config.webhookPath)) {
      res.writeHead(404);
      res.end();
      return;
    }
    let body = '';
    for await (const chunk of req) body += chunk;
    try {
      const update = JSON.parse(body);
      res.writeHead(200);
      res.end('ok');
      await handleUpdate(update);
    } catch (err) {
      logError('Webhook error:', err.message);
      res.writeHead(500);
      res.end();
    }
  });
  listen(server);
  // Bale only delivers webhooks to HTTPS ports 443 and 88 (docs.bale.ai).
  // Render injects RENDER_EXTERNAL_URL automatically; WEBHOOK_URL works anywhere else.
  const publicUrl = process.env.WEBHOOK_URL || process.env.RENDER_EXTERNAL_URL;
  if (config.token && publicUrl) {
    await baleApi.setWebhook(`${publicUrl}${config.webhookPath}`);
    log('Webhook registered with Bale.');
    const info = await baleApi.getWebhookInfo().catch(() => null);
    if (info) log(`Webhook info: ${JSON.stringify(info)}`);
  } else {
    logError('Webhook mode needs WEBHOOK_URL (or RENDER_EXTERNAL_URL) to register with Bale.');
  }
}

async function main() {
  assertConfig();
  const me = await baleApi.getMe();
  log(`Logged in as @${me.username || me.first_name || 'bot'}`);
  if (config.mode === 'webhook') {
    await runWebhook();
  } else {
    await baleApi.deleteWebhook().catch(() => undefined);
    await runPolling();
  }
}

main().catch((err) => {
  logError('Fatal:', err.message);
  process.exit(1);
});
