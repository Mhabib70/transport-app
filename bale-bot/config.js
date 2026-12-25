export const config = {
  token: process.env.BALE_BOT_TOKEN || '',
  apiBase: (process.env.BALE_API_BASE || 'https://tapi.bale.ai').replace(/\/$/, ''),
  fileBase: (process.env.BALE_FILE_BASE || 'https://tapi.bale.ai').replace(/\/$/, ''),
  appUrl: (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, ''),
  botApiToken: process.env.BOT_API_TOKEN || '',
  storageDir: process.env.BOT_STORAGE_DIR || './storage',
  mode: process.env.BOT_MODE || 'polling',
  webhookPath: process.env.WEBHOOK_PATH || '/bale-webhook',
  port: Number(process.env.PORT || 3001),
  // In-progress conversations expire after this much inactivity.
  sessionTtlMs: Number(process.env.BOT_SESSION_TTL_MS || 30 * 60 * 1000),
};

export function assertConfig() {
  if (!config.token) {
    throw new Error('BALE_BOT_TOKEN is required. Set it in the environment of the machine running the bot.');
  }
}
