import { config } from './config.js';

async function call(method, payload = {}) {
  const res = await fetch(`${config.apiBase}/bot${config.token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.ok === false) {
    throw new Error(`Bale API error in ${method}: ${json.description || res.status}`);
  }
  return json.result;
}

export const baleApi = {
  getMe: () => call('getMe'),
  getUpdates: (offset) => call('getUpdates', { offset, timeout: 30 }),
  sendMessage: (chatId, text, extra = {}) =>
    call('sendMessage', { chat_id: chatId, text, ...extra }),
  answerCallbackQuery: (callbackQueryId, text = '') =>
    call('answerCallbackQuery', { callback_query_id: callbackQueryId, text }),
  getFile: (fileId) => call('getFile', { file_id: fileId }),
  setWebhook: (url) => call('setWebhook', { url }),
  deleteWebhook: () => call('deleteWebhook'),
};

export async function downloadFile(filePath) {
  const res = await fetch(`${config.fileBase}/file/bot${config.token}/${filePath}`);
  if (!res.ok) {
    throw new Error(`Failed to download file from Bale: ${res.status}`);
  }
  return Buffer.from(await res.arrayBuffer());
}
