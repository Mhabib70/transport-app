import assert from 'node:assert/strict';
import http from 'node:http';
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

  const { handleUpdate } = await import('../bot.js');
  globalThis.handleUpdate = handleUpdate;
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
  await globalThis.handleUpdate({ message: { chat: { id: 3 }, text: 'UNKNOWN-VIN' } });
  assert.match(lastMessage().text, /یافت نشد/);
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

test('video media flow stays in the bot and never calls the site', async () => {
  const callsBefore = siteCalls.filter((c) => c.path === '/api/bot/media').length;
  await globalThis.handleUpdate({ callback_query: { id: 'cb7', message: { chat: { id: 6 } }, data: 'media_start' } });
  await globalThis.handleUpdate({ callback_query: { id: 'cb8', message: { chat: { id: 6 } }, data: 'media_type:video_unload' } });
  await globalThis.handleUpdate({ message: { chat: { id: 6 }, text: 'VT2BW07X0NC123001' } });
  await globalThis.handleUpdate({
    message: { chat: { id: 6 }, video: { file_id: 'video-file' } },
  });
  const mediaCallsAfter = siteCalls.filter((c) => c.path === '/api/bot/media').length;
  assert.equal(mediaCallsAfter, callsBefore, 'videos must not be uploaded to the site');
  assert.ok(
    sentMessages.some((m) => m.chat_id === 6 && /به‌صورت خصوصی در ربات ذخیره شد/.test(m.text)),
    'should confirm the video was stored privately in the bot'
  );
});
