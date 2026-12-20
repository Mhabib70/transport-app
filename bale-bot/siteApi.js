import { config } from './config.js';

async function post(path, body) {
  const res = await fetch(`${config.appUrl}/api${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-bot-token': config.botApiToken,
    },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(json.error || `Site request failed with status ${res.status}`);
  }
  return json;
}

export const siteApi = {
  validateVin: (vin) => post('/bot/validate-vin', { vin }),
  submitOwnerForm: (form) => post('/bot/owner-form', form),
  uploadImage: (vin, dataBase64, mimeType) =>
    post('/bot/media', { vin, kind: 'image', data: dataBase64, mimeType }),
};
