import { config } from './config.js';

// Bale Bot API client. Responses always carry an `ok` boolean; failures throw
// an Error carrying Bale's description and HTTP status. Every call has a
// timeout so a hung connection can never stall the update loop forever.

async function call(method, payload = {}, timeoutMs = 15_000) {
  const res = await fetch(`${config.apiBase}/bot${config.token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.ok === false) {
    const detail = json.description || `HTTP ${res.status}`;
    const error = new Error(`Bale API error in ${method}: ${detail}`);
    error.errorCode = json.error_code;
    throw error;
  }
  return json.result;
}

export const baleApi = {
  getMe: () => call('getMe'),
  // Long polling: server waits up to 30s, so the client timeout must exceed it.
  getUpdates: (offset) => call('getUpdates', { offset, timeout: 30 }, 40_000),
  sendMessage: (chatId, text, extra = {}) =>
    call('sendMessage', { chat_id: chatId, text, ...extra }),
  answerCallbackQuery: (callbackQueryId, text = '') =>
    call('answerCallbackQuery', { callback_query_id: callbackQueryId, text }),
  getFile: (fileId) => call('getFile', { file_id: fileId }),
  setWebhook: (url) => call('setWebhook', { url }),
  deleteWebhook: () => call('deleteWebhook'),
  getWebhookInfo: () => call('getWebhookInfo'),
};

export async function downloadFile(filePath) {
  const res = await fetch(`${config.fileBase}/file/bot${config.token}/${filePath}`, {
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) {
    throw new Error(`Failed to download file from Bale: ${res.status}`);
  }
  return Buffer.from(await res.arrayBuffer());
}
