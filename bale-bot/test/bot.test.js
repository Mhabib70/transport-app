import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';

// Mock Bale + site servers; the bot talks to them through its env config.
const sentMessages = [];
const siteCalls = [];
let updatesQueue = [];
let mockServer;
let baseUrl;

function json(res, body) {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

before(async () => {
  mockServer = http.createServer(async (req, res) => {
    let body = '';
    for await (const chunk of req) body += chunk;
    const payload = body ? JSON.parse(body) : {};

    if (req.url.endsWith('/getMe')) {
      return json(res, { ok: true, result: { username: 'test_bot' } });
    }
    if (req.url.endsWith('/getUpdates')) {
      const updates = updatesQueue;
      updatesQueue = [];
      return json(res, { ok: true, result: updates });
    }
    if (req.url.endsWith('/deleteWebhook')) {
      return json(res, { ok: true, result: true });
    }
    if (req.url.endsWith('/sendMessage')) {
      sentMessages.push(payload);
      return json(res, { ok: true, result: { message_id: sentMessages.length } });
    }
    if (req.url.endsWith('/answerCallbackQuery')) {
      return json(res, { ok: true, result: true });
    }
    if (req.url.endsWith('/getFile')) {
      return json(res, { ok: true, result: { file_path: 'photos/test.jpg' } });
    }
    if (req.url.includes('/file/bot')) {
      res.writeHead(200, { 'Content-Type': 'image/jpeg' });
      return res.end(Buffer.from('fake-image-bytes'));
    }
    if (req.url === '/api/bot/validate-vin') {
      siteCalls.push({ path: req.url, ...payload });
      if (payload.vin === 'VT2BW07X0NC123001') {
        return json(res, {
          exists: true,
          vin: payload.vin,
          model: 'تویوتا لندکروزر',
          name: 'لندکروزر',
          bolUrl: '/#/bol/test-token',
        });
      }
      return json(res, { exists: false });
    }
    if (req.url === '/api/bot/owner-form') {
      siteCalls.push({ path: req.url, ...payload });
      return json(res, { ok: true, id: 'owner-form-1' });
    }
    if (req.url === '/api/bot/media') {
      siteCalls.push({ path: req.url, ...payload });
      return json(res, { ok: true, id: 'media-1', url: '/api/public/media/test.jpg' });
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((resolve) => mockServer.listen(0, resolve));
  baseUrl = `http://127.0.0.1:${mockServer.address().port}`;

  process.env.BALE_BOT_TOKEN = 'TEST';
  process.env.BALE_API_BASE = baseUrl;
  process.env.BALE_FILE_BASE = baseUrl;
  process.env.APP_URL = baseUrl;
  process.env.BOT_API_TOKEN = 'test-shared-secret';
  // Isolate sessions, videos and the polling offset from the repository.
  process.env.BOT_STORAGE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'bale-bot-test-'));

  const { handleUpdate } = await import('../bot.js');
  globalThis.handleUpdate = handleUpdate;
  globalThis.sessionStore = await import('../sessionStore.js');
});

after(() => mockServer.close());

function lastMessage() {
  return sentMessages[sentMessages.length - 1];
}

test('/start shows the main menu', async () => {
  await globalThis.handleUpdate({ message: { chat: { id: 1 }, text: '/start' } });
  assert.match(lastMessage().text, /خوش آمدید/);
  assert.ok(lastMessage().reply_markup.inline_keyboard.length >= 3);
});

test('owner form flow completes and submits to the site', async () => {
  await globalThis.handleUpdate({ callback_query: { id: 'cb1', message: { chat: { id: 2 } }, data: 'form_start' } });
  assert.match(lastMessage().text, /شماره شاسی/);

  await globalThis.handleUpdate({ message: { chat: { id: 2 }, text: 'VT2BW07X0NC123001' } });
  assert.match(lastMessage().text, /لندکروزر/);

  await globalThis.handleUpdate({ message: { chat: { id: 2 }, text: 'علی' } });
  await globalThis.handleUpdate({ message: { chat: { id: 2 }, text: 'محمدی' } });
  await globalThis.handleUpdate({ message: { chat: { id: 2 }, text: '0012345678' } });
  assert.match(lastMessage().text, /موبایل/);
  await globalThis.handleUpdate({ message: { chat: { id: 2 }, text: '09121234567' } });
  assert.match(lastMessage().text, /تأیید کنید/);
  // Sensitive values must be masked in the confirmation preview (bale-bot spec §6).
  assert.ok(!lastMessage().text.includes('0012345678'), 'full national id must not be echoed');
  assert.ok(!lastMessage().text.includes('09121234567'), 'full mobile must not be echoed');
  assert.match(lastMessage().text, /5678/, 'masked national id keeps last 4 digits');
  assert.match(lastMessage().text, /0912\*\*\*4567/, 'mobile is partially masked');

  await globalThis.handleUpdate({ callback_query: { id: 'cb2', message: { chat: { id: 2 } }, data: 'form_submit' } });
  const formCall = siteCalls.find((c) => c.path === '/api/bot/owner-form');
  assert.ok(formCall, 'owner form should be submitted to the site');
  assert.equal(formCall.vin, 'VT2BW07X0NC123001');
  assert.equal(formCall.firstName, 'علی');
  assert.equal(formCall.nationalId, '0012345678');
  assert.ok(
    sentMessages.some((m) => m.chat_id === 2 && /با موفقیت ثبت شد/.test(m.text)),
    'should confirm the form was registered'
  );
});

test('unknown VIN is rejected with a Persian error', async () => {
  await globalThis.handleUpdate({ callback_query: { id: 'cb3', message: { chat: { id: 3 } }, data: 'form_start' } });
  await globalThis.handleUpdate({ message: { chat: { id: 3 }, text: 'ZZZ8ZZZ0NC123999' } });
  assert.match(lastMessage().text, /یافت نشد/);
});

test('malformed VIN is rejected before calling the site', async () => {
  const callsBefore = siteCalls.filter((c) => c.path === '/api/bot/validate-vin').length;
  await globalThis.handleUpdate({ callback_query: { id: 'cb3b', message: { chat: { id: 31 } }, data: 'form_start' } });
  await globalThis.handleUpdate({ message: { chat: { id: 31 }, text: 'abc' } });
  assert.match(lastMessage().text, /فرمت شماره شاسی/);
  const callsAfter = siteCalls.filter((c) => c.path === '/api/bot/validate-vin').length;
  assert.equal(callsAfter, callsBefore, 'invalid VIN must not reach the site API');
});

test('message flood per chat is rate limited', async () => {
  const chatId = 32;
  for (let i = 0; i < 21; i += 1) {
    await globalThis.handleUpdate({ message: { chat: { id: chatId }, text: `/start ${i}` } });
  }
  const floodMessage = sentMessages.filter((m) => m.chat_id === chatId).pop();
  assert.match(floodMessage.text, /بیش از حد مجاز/);
});

test('tracking returns the public BoL link', async () => {
  await globalThis.handleUpdate({ callback_query: { id: 'cb4', message: { chat: { id: 4 } }, data: 'track_start' } });
  await globalThis.handleUpdate({ message: { chat: { id: 4 }, text: 'VT2BW07X0NC123001' } });
  const trackMessage = sentMessages.find((m) => m.chat_id === 4 && m.text.includes('/#/bol/'));
  assert.ok(trackMessage, 'should contain the public BoL link');
});

test('photo media flow uploads the image to the site', async () => {
  await globalThis.handleUpdate({ callback_query: { id: 'cb5', message: { chat: { id: 5 } }, data: 'media_start' } });
  await globalThis.handleUpdate({ callback_query: { id: 'cb6', message: { chat: { id: 5 } }, data: 'media_type:photo_loading' } });
  await globalThis.handleUpdate({ message: { chat: { id: 5 }, text: 'VT2BW07X0NC123001' } });
  await globalThis.handleUpdate({
    message: { chat: { id: 5 }, photo: [{ file_id: 'small' }, { file_id: 'large' }] },
  });
  const mediaCall = siteCalls.find((c) => c.path === '/api/bot/media');
  assert.ok(mediaCall, 'image should be uploaded to the site');
  assert.equal(mediaCall.kind, 'image');
  assert.equal(mediaCall.vin, 'VT2BW07X0NC123001');
  assert.ok(mediaCall.data.length > 0, 'base64 image data should be sent');
});

test('video stays in bot storage; only a metadata record reaches the site', async () => {
  const imageCallsBefore = siteCalls.filter((c) => c.path === '/api/bot/media' && c.kind === 'image').length;
  await globalThis.handleUpdate({ callback_query: { id: 'cb7', message: { chat: { id: 6 } }, data: 'media_start' } });
  await globalThis.handleUpdate({ callback_query: { id: 'cb8', message: { chat: { id: 6 } }, data: 'media_type:video_unload' } });
  await globalThis.handleUpdate({ message: { chat: { id: 6 }, text: 'VT2BW07X0NC123001' } });
  await globalThis.handleUpdate({
    message: { chat: { id: 6 }, video: { file_id: 'video-file' } },
  });
  const videoCalls = siteCalls.filter((c) => c.path === '/api/bot/media' && c.kind === 'video');
  assert.equal(videoCalls.length, 1, 'video metadata should be registered on the site');
  assert.ok(!videoCalls[0].data, 'video binary must never be uploaded to the site');
  assert.match(videoCalls[0].url, /^bot-storage:\/\//, 'only a private storage reference is sent');
  const imageCallsAfter = siteCalls.filter((c) => c.path === '/api/bot/media' && c.kind === 'image').length;
  assert.equal(imageCallsAfter, imageCallsBefore, 'no image upload happens for a video');
  assert.ok(
    sentMessages.some((m) => m.chat_id === 6 && /به‌صورت خصوصی در ربات ذخیره شد/.test(m.text)),
    'should confirm the video was stored privately in the bot'
  );
});

test('main menu uses Bale Markdown bold formatting', async () => {
  await globalThis.handleUpdate({ message: { chat: { id: 7 }, text: '/start' } });
  assert.ok(lastMessage().text.includes('**'), 'menu title should be bold Markdown');
});

test('/help lists the available commands', async () => {
  await globalThis.handleUpdate({ message: { chat: { id: 8 }, text: '/help' } });
  assert.match(lastMessage().text, /راهنما/);
  assert.ok(lastMessage().text.includes('/cancel'), 'help should document /cancel');
});

test('form prompts offer a cancel button and /cancel resets progress', async () => {
  await globalThis.handleUpdate({ callback_query: { id: 'cb9', message: { chat: { id: 9 } }, data: 'form_start' } });
  const buttons = lastMessage().reply_markup.inline_keyboard.flat();
  assert.ok(buttons.some((b) => b.callback_data === 'cancel'), 'VIN prompt should have a cancel button');

  await globalThis.handleUpdate({ message: { chat: { id: 9 }, text: 'VT2BW07X0NC123001' } });
  await globalThis.handleUpdate({ message: { chat: { id: 9 }, text: '/cancel' } });
  assert.match(lastMessage().text, /خوش آمدید/, 'cancel should return to the main menu');

  // Progress was cleared: a plain text message now lands on the main menu,
  // not on the old first-name step.
  await globalThis.handleUpdate({ message: { chat: { id: 9 }, text: 'علی' } });
  assert.match(lastMessage().text, /خوش آمدید/);
});

test('invalid names are rejected with a Persian error', async () => {
  await globalThis.handleUpdate({ callback_query: { id: 'cb10', message: { chat: { id: 10 } }, data: 'form_start' } });
  await globalThis.handleUpdate({ message: { chat: { id: 10 }, text: 'VT2BW07X0NC123001' } });
  await globalThis.handleUpdate({ message: { chat: { id: 10 }, text: '12345' } });
  assert.match(lastMessage().text, /نام معتبر نیست/);
  await globalThis.handleUpdate({ message: { chat: { id: 10 }, text: 'علی' } });
  assert.match(lastMessage().text, /نام خانوادگی/);
});

test('invalid mobile is rejected and +98 numbers are normalized', async () => {
  const chatId = 11;
  await globalThis.handleUpdate({ callback_query: { id: 'cb11', message: { chat: { id: chatId } }, data: 'form_start' } });
  await globalThis.handleUpdate({ message: { chat: { id: chatId }, text: 'VT2BW07X0NC123001' } });
  await globalThis.handleUpdate({ message: { chat: { id: chatId }, text: 'علی' } });
  await globalThis.handleUpdate({ message: { chat: { id: chatId }, text: 'محمدی' } });
  await globalThis.handleUpdate({ message: { chat: { id: chatId }, text: '0012345678' } });
  await globalThis.handleUpdate({ message: { chat: { id: chatId }, text: '123' } });
  assert.match(lastMessage().text, /موبایل معتبر نیست/);

  await globalThis.handleUpdate({ message: { chat: { id: chatId }, text: '+989121234567' } });
  assert.match(lastMessage().text, /تأیید کنید/);
  assert.ok(lastMessage().text.includes('0912***4567'), 'normalized mobile should be masked in preview');
});

test('session store persists, reads and clears conversations', () => {
  const store = globalThis.sessionStore;
  store.saveSession(999, 'form_vin', { probe: true });
  assert.equal(store.getSession(999).step, 'form_vin');
  assert.equal(store.getSession(999).data.probe, true);
  store.clearSession(999);
  assert.equal(store.getSession(999), null);
});
