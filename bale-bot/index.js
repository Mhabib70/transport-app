import http from 'node:http';
import { assertConfig, config } from './config.js';
import { baleApi } from './baleApi.js';
import { handleUpdate } from './bot.js';

function healthServer() {
  return http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, mode: config.mode }));
      return;
    }
    res.writeHead(404);
    res.end();
  });
}

async function runPolling() {
  console.log('Bot started in polling mode.');
  // Polling has no inbound webhook endpoint, but a health endpoint is still
  // required so hosts (Render, systemd, Docker) can probe the process.
  healthServer().listen(config.port, () => {
    console.log(`Health endpoint listening on port ${config.port}/health`);
  });
  let offset = 0;
  for (;;) {
    try {
      const updates = await baleApi.getUpdates(offset);
      for (const update of updates) {
        offset = update.update_id + 1;
        await handleUpdate(update);
      }
    } catch (err) {
      console.error('Polling error:', err.message);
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
      console.error('Webhook error:', err.message);
      res.writeHead(500);
      res.end();
    }
  });
  server.listen(config.port, () => {
    console.log(`Webhook server listening on port ${config.port}${config.webhookPath}`);
  });
  // Render injects RENDER_EXTERNAL_URL automatically; WEBHOOK_URL works anywhere else.
  const publicUrl = process.env.WEBHOOK_URL || process.env.RENDER_EXTERNAL_URL;
  if (config.token && publicUrl) {
    await baleApi.setWebhook(`${publicUrl}${config.webhookPath}`);
    console.log('Webhook registered with Bale.');
  }
}

async function main() {
  assertConfig();
  const me = await baleApi.getMe();
  console.log(`Logged in as @${me.username || me.first_name || 'bot'}`);
  if (config.mode === 'webhook') {
    await runWebhook();
  } else {
    await baleApi.deleteWebhook().catch(() => undefined);
    await runPolling();
  }
}

main().catch((err) => {
  console.error('Fatal:', err.message);
  process.exit(1);
});
