import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';

// End-to-end test of the 7-stage vehicle transport workflow, driven only
// through the public HTTP API. It boots the real server (production mode,
// isolated DATA_DIR) and plays every role: admin, dubai_agent, lenghe_user,
// anzali_user, manager, customer and the Bale bot.
//
// All credentials below are generated at runtime for this ephemeral server
// only; no real secret is ever stored in the repository.

const PROJECT_ROOT = path.resolve(import.meta.dirname, '..');
const ADMIN_ACCESS_CODE = randomBytes(12).toString('hex');
const BOT_API_TOKEN = randomBytes(16).toString('hex');
const USER_PASSWORD = `Pw!${randomBytes(6).toString('hex')}`;
const RESET_PASSWORD = `Pw!${randomBytes(6).toString('hex')}`;
// 1x1 transparent PNG.
const PNG_1X1_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

let serverProcess;
let baseUrl;
let dataDir;
const tokens = {};

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

async function waitForHealth(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${url}/api/health`);
      if (res.ok) return;
      lastError = new Error(`health responded ${res.status}`);
    } catch (err) {
      lastError = err;
    }
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  throw new Error(`server did not become healthy: ${lastError?.message}`);
}

async function api(method, apiPath, { token, body, headers } = {}) {
  const fetchHeaders = { ...(headers ?? {}) };
  if (body !== undefined) fetchHeaders['Content-Type'] = 'application/json';
  if (token) fetchHeaders.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}${apiPath}`, {
    method,
    headers: fetchHeaders,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: res.status, json, text, headers: res.headers };
}

function botHeaders() {
  return { 'x-bot-token': BOT_API_TOKEN };
}

before(async () => {
  if (!fs.existsSync(path.join(PROJECT_ROOT, 'dist', 'index.html'))) {
    throw new Error('Production build is missing. Run "npm run build" before the e2e test.');
  }
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'transport-e2e-'));
  const port = await getFreePort();
  baseUrl = `http://127.0.0.1:${port}`;

  serverProcess = spawn(
    process.execPath,
    [path.join(PROJECT_ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs'), path.join(PROJECT_ROOT, 'server.ts')],
    {
      // Run from the temp dir so the SQLite database and uploads stay isolated
      // from the developer's ./data (the server resolves them from its cwd).
      cwd: dataDir,
      env: {
        ...process.env,
        NODE_ENV: 'production',
        PORT: String(port),
        ADMIN_ACCESS_CODE,
        BOT_API_TOKEN,
        GEMINI_API_KEY: '',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    }
  );
  let stderr = '';
  serverProcess.stderr.on('data', (chunk) => {
    stderr += chunk;
  });
  serverProcess.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error('Server exited early:', stderr);
    }
  });

  await waitForHealth(baseUrl);
});

after(async () => {
  if (serverProcess && serverProcess.exitCode === null) {
    serverProcess.kill('SIGTERM');
    await new Promise((resolve) => {
      const timer = setTimeout(() => {
        serverProcess.kill('SIGKILL');
        resolve();
      }, 5000);
      serverProcess.on('exit', () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }
  if (dataDir) fs.rmSync(dataDir, { recursive: true, force: true });
});

let shipId;
let declarationId;
let trailerId;
const VIN_A = 'E2EVIN0000000001';
const VIN_B = 'E2EVIN0000000002';
const VIN_C = 'E2EVIN0000000003';
const VIN_MISSING = 'E2EVIN0000000009';

test('health endpoint is public', async () => {
  const res = await api('GET', '/api/health');
  assert.equal(res.status, 200);
  assert.equal(res.json.ok, true);
});

test('admin claims the access code and receives a session', async () => {
  const res = await api('POST', '/api/auth/admin-claim', { body: { password: ADMIN_ACCESS_CODE } });
  assert.equal(res.status, 200, res.text);
  assert.ok(res.json.token);
  assert.equal(res.json.user.role, 'admin');
  tokens.admin = res.json.token;
});

test('stage 1 — Dubai registers a ship, declaration and cars with bill of lading', async () => {
  const ship = await api('POST', '/api/transport/ships', {
    token: tokens.admin,
    body: { name: 'کشتی تست خلیج', departureDate: '۱۴۰۵/۰۹/۱۰', originPort: 'دبی', destinationPort: 'لنگه' },
  });
  assert.equal(ship.status, 201, ship.text);
  shipId = ship.json.id;

  const declaration = await api('POST', '/api/transport/declarations', {
    token: tokens.admin,
    body: { shipId, declarationCode: 'E2E-DECL-100', carCount: 2 },
  });
  assert.equal(declaration.status, 201, declaration.text);
  declarationId = declaration.json.id;

  const carA = await api('POST', '/api/transport/cars', {
    token: tokens.admin,
    body: {
      declarationId,
      vin: VIN_A,
      model: 'تویوتا لندکروزر',
      name: 'لندکروزر GXR',
      color: 'سفید مرواریدی',
      ownerName: 'مالک تست یک',
    },
  });
  assert.equal(carA.status, 201, carA.text);
  assert.equal(carA.json.car.status, 'registered_dubai');
  assert.equal(carA.json.car.currentLocation, 'دبی');
  assert.match(carA.json.car.bolToken, /^[0-9a-f]{48}$/, 'BoL token must be long and random');
  assert.equal(carA.json.car.bolUrl, `/#/bol/${carA.json.car.bolToken}`);
  assert.ok(
    carA.json.car.statusHistory.some((h) => h.status === 'registered_dubai'),
    'registration must be recorded in the status history'
  );

  const carB = await api('POST', '/api/transport/cars', {
    token: tokens.admin,
    body: {
      declarationId,
      vin: VIN_B,
      model: 'لکسوس LX600',
      name: 'LX600',
      color: 'مشکی',
      ownerName: 'مالک تست دو',
    },
  });
  assert.equal(carB.status, 201, carB.text);

  const overflow = await api('POST', '/api/transport/cars', {
    token: tokens.admin,
    body: { declarationId, vin: VIN_C, model: 'مدل اضافی', name: 'اضافی' },
  });
  assert.equal(overflow.status, 400);
  assert.match(overflow.json.error, /تعداد خودروهای اظهار/);

  const audit = await api('GET', '/api/transport/audit-log', { token: tokens.admin });
  assert.equal(audit.status, 200);
  assert.ok(audit.json.entries.length > 0, 'audit log must contain the registration');
});

test('public BoL page filters fields by customer visibility settings', async () => {
  const car = await api('GET', `/api/transport/cars/${VIN_A}`, { token: tokens.admin });
  const res = await api('GET', `/api/public/bol/${car.json.car.bolToken}`);
  assert.equal(res.status, 200, res.text);
  assert.equal(res.json.car.vin, VIN_A);
  assert.equal(res.json.car.model, 'تویوتا لندکروزر');
  assert.ok(Array.isArray(res.json.car.images));
  assert.equal(res.json.car.declarationCode, undefined, 'customs declaration code must stay hidden');
  assert.equal(res.json.car.nationalId, undefined, 'national id must stay hidden');
  assert.equal(res.json.car.mobile, undefined, 'mobile must stay hidden');
  assert.equal(res.json.car.internalNotes, undefined, 'internal notes must stay hidden');
  assert.equal(res.json.car.ownerForm, undefined, 'owner form must stay hidden by default');

  const unknown = await api('GET', '/api/public/bol/not-a-real-token');
  assert.equal(unknown.status, 404);
});

test('user codes can be created by the main admin only', async () => {
  const lenghe = await api('POST', '/api/transport/user-codes', {
    token: tokens.admin,
    body: { name: 'لنگه یک', email: 'e2e-lenghe@transport.ir', password: USER_PASSWORD, role: 'lenghe_user' },
  });
  assert.equal(lenghe.status, 201, lenghe.text);

  const anzali = await api('POST', '/api/transport/user-codes', {
    token: tokens.admin,
    body: { name: 'انزالی یک', email: 'e2e-anzali@transport.ir', password: USER_PASSWORD, role: 'anzali_user' },
  });
  assert.equal(anzali.status, 201, anzali.text);

  const manager = await api('POST', '/api/transport/user-codes', {
    token: tokens.admin,
    body: { name: 'تأییدکننده مدیریتی', email: 'e2e-manager@transport.ir', password: USER_PASSWORD, role: 'manager' },
  });
  assert.equal(manager.status, 201, manager.text);

  const customer = await api('POST', '/api/auth/register', {
    body: { name: 'مشتری تست', email: 'e2e-customer@example.com', password: USER_PASSWORD, phone: '۰۹۱۲۰۰۰۰۰۰۰' },
  });
  assert.equal(customer.status, 201, customer.text);
  tokens.customer = customer.json.token;

  const loginLenghe = await api('POST', '/api/auth/login', {
    body: { email: 'e2e-lenghe@transport.ir', password: USER_PASSWORD },
  });
  assert.equal(loginLenghe.status, 200, loginLenghe.text);
  tokens.lenghe = loginLenghe.json.token;

  const loginAnzali = await api('POST', '/api/auth/login', {
    body: { email: 'e2e-anzali@transport.ir', password: USER_PASSWORD },
  });
  assert.equal(loginAnzali.status, 200, loginAnzali.text);
  tokens.anzali = loginAnzali.json.token;

  const loginManager = await api('POST', '/api/auth/login', {
    body: { email: 'e2e-manager@transport.ir', password: USER_PASSWORD },
  });
  assert.equal(loginManager.status, 200, loginManager.text);
  tokens.manager = loginManager.json.token;
});

test('stage 2 — Lenghe approves clearance, assigns a trailer and sends the car on its way', async () => {
  const trailer = await api('POST', '/api/transport/trailers', {
    token: tokens.lenghe,
    body: { plate: 'تست ۴۴ ب ۱۲۳', driverName: 'احمد راننده', driverPhone: '۰۹۱۲۱۱۱۲۲۳۳', driverPlate: '۱۲ب۳۴۵۶۷' },
  });
  assert.equal(trailer.status, 201, trailer.text);
  trailerId = trailer.json.id;

  const lenghe = await api('POST', `/api/transport/cars/${VIN_A}/lenghe`, {
    token: tokens.lenghe,
    body: {
      trailerId,
      loadingDate: '۱۴۰۵/۰۹/۱۲',
      departureDate: '۱۴۰۵/۰۹/۱۳',
      etaAnzali: '۱۴۰۵/۰۹/۱۵',
    },
  });
  assert.equal(lenghe.status, 200, lenghe.text);
  assert.equal(lenghe.json.car.status, 'loaded_lenghe');
  assert.equal(lenghe.json.car.currentLocation, 'لنگه');
  assert.equal(lenghe.json.car.loadingDate, '۱۴۰۵/۰۹/۱۲');
  assert.equal(lenghe.json.car.trailerPlate, 'تست ۴۴ ب ۱۲۳');
  assert.equal(lenghe.json.car.driverName, 'احمد راننده');

  const transit = await api('POST', `/api/transport/cars/${VIN_A}/transit`, { token: tokens.lenghe, body: {} });
  assert.equal(transit.status, 200, transit.text);
  assert.equal(transit.json.car.status, 'in_transit');
  assert.equal(transit.json.car.currentLocation, 'در مسیر به انزلی');
});

test('stage 4 — Anzali unloads the trailer and controls the chassis', async () => {
  const unload = await api('POST', `/api/transport/cars/${VIN_A}/unload`, {
    token: tokens.anzali,
    body: { chassisChecked: true, unloadDate: '۱۴۰۵/۰۹/۱۶' },
  });
  assert.equal(unload.status, 200, unload.text);
  assert.equal(unload.json.car.status, 'unloaded_anzali');
  assert.equal(unload.json.car.currentLocation, 'انزلی');
  assert.equal(unload.json.car.chassisChecked, true);
  assert.equal(unload.json.car.chassisCheckedBy, 'انزالی یک');
  assert.equal(unload.json.car.unloadDate, '۱۴۰۵/۰۹/۱۶');
});

test('stage 5 — owner clearance form arrives through the bot API and is validated', async () => {
  const unauthorized = await api('POST', '/api/bot/validate-vin', { body: { vin: VIN_A } });
  assert.equal(unauthorized.status, 401, 'bot endpoints require the shared token');

  const valid = await api('POST', '/api/bot/validate-vin', { body: { vin: VIN_A }, headers: botHeaders() });
  assert.equal(valid.status, 200, valid.text);
  assert.equal(valid.json.exists, true);

  const missing = await api('POST', '/api/bot/validate-vin', { body: { vin: VIN_MISSING }, headers: botHeaders() });
  assert.equal(missing.status, 200, missing.text);
  assert.equal(missing.json.exists, false);

  const form = await api('POST', '/api/bot/owner-form', {
    body: {
      vin: VIN_A,
      firstName: 'سارا',
      lastName: 'محمدی',
      nationalId: '0012345678',
      vehicleType: 'لندکروزر',
      mobile: '09121234567',
    },
    headers: botHeaders(),
  });
  assert.equal(form.status, 201, form.text);
  assert.ok(form.json.id);

  const car = await api('GET', `/api/transport/cars/${VIN_A}`, { token: tokens.admin });
  assert.equal(car.json.car.ownerForm.firstName, 'سارا');
  assert.equal(car.json.car.ownerForm.nationalId, '0012345678');

  const forms = await api('GET', '/api/transport/owner-forms', { token: tokens.admin });
  assert.equal(forms.status, 200);
  assert.ok(forms.json.forms.some((f) => f.vin === VIN_A));
});

test('bot photos reach the site while videos stay private', async () => {
  const image = await api('POST', '/api/bot/media', {
    body: { vin: VIN_A, kind: 'image', data: PNG_1X1_BASE64, mimeType: 'image/png' },
    headers: botHeaders(),
  });
  assert.equal(image.status, 201, image.text);
  assert.match(image.json.url, /^\/api\/public\/media\/.+\.png$/);

  const media = await api('GET', image.json.url);
  assert.equal(media.status, 200);
  assert.match(media.headers.get('content-type') || '', /image\/png/);

  const video = await api('POST', '/api/bot/media', {
    body: { vin: VIN_A, kind: 'video', url: 'bot-storage://videos/e2e.mp4' },
    headers: botHeaders(),
  });
  assert.equal(video.status, 201, video.text);

  const car = await api('GET', `/api/transport/cars/${VIN_A}`, { token: tokens.admin });
  assert.ok(car.json.car.images.includes(image.json.url), 'photo must appear in the car gallery');
  assert.ok(
    !car.json.car.images.some((u) => String(u).includes('bot-storage')),
    'video references must never be exposed as images'
  );
});

test('stage 6 — delivery is blocked until both switch and owner presence are confirmed', async () => {
  const blocked = await api('POST', `/api/transport/cars/${VIN_A}/deliver`, { token: tokens.anzali, body: {} });
  assert.equal(blocked.status, 400);
  assert.match(blocked.json.error, /سوئیچ/);
  assert.match(blocked.json.error, /حضور مالک/);

  const switchOk = await api('POST', `/api/transport/cars/${VIN_A}/switch`, { token: tokens.anzali, body: {} });
  assert.equal(switchOk.status, 200, switchOk.text);
  assert.equal(switchOk.json.car.switchVerified, true);

  const stillBlocked = await api('POST', `/api/transport/cars/${VIN_A}/deliver`, { token: tokens.anzali, body: {} });
  assert.equal(stillBlocked.status, 400);
  assert.match(stillBlocked.json.error, /حضور مالک/);

  const ownerPresent = await api('POST', `/api/transport/cars/${VIN_A}/owner-present`, {
    token: tokens.anzali,
    body: { ownerPresentAt: '۱۴۰۵/۰۹/۱۷' },
  });
  assert.equal(ownerPresent.status, 200, ownerPresent.text);
  assert.equal(ownerPresent.json.car.ownerPresent, true);
  assert.equal(ownerPresent.json.car.ownerPresentAt, '۱۴۰۵/۰۹/۱۷');
  assert.equal(ownerPresent.json.car.status, 'ready_for_delivery');
});

test('stage 7 — final delivery closes the workflow', async () => {
  const delivered = await api('POST', `/api/transport/cars/${VIN_A}/deliver`, { token: tokens.anzali, body: {} });
  assert.equal(delivered.status, 200, delivered.text);
  assert.equal(delivered.json.car.status, 'delivered');
  assert.equal(delivered.json.car.currentLocation, 'تحویل به مالک');
  assert.ok(delivered.json.car.deliveredAt);

  const historyStatuses = delivered.json.car.statusHistory.map((h) => h.status);
  for (const expected of [
    'registered_dubai',
    'loaded_lenghe',
    'in_transit',
    'unloaded_anzali',
    'ready_for_delivery',
    'delivered',
  ]) {
    assert.ok(historyStatuses.includes(expected), `status history must include ${expected}`);
  }
});

test('manager verification records verifier name and time', async () => {
  const verified = await api('POST', '/api/transport/verify', {
    token: tokens.manager,
    body: { entityType: 'car', entityId: VIN_A, field: 'status' },
  });
  assert.equal(verified.status, 201, verified.text);
  assert.equal(verified.json.verifiedBy, 'تأییدکننده مدیریتی');
  assert.ok(verified.json.verifiedAt);

  const car = await api('GET', `/api/transport/cars/${VIN_A}`, { token: tokens.admin });
  const record = car.json.car.verifications.find((v) => v.field === 'status');
  assert.ok(record, 'verification must be attached to the car');
  assert.equal(record.verifiedBy, 'تأییدکننده مدیریتی');
  assert.ok(record.verifiedAt);
});

test('role-based access control is enforced on the server', async () => {
  const customerCars = await api('GET', '/api/transport/cars', { token: tokens.customer });
  assert.equal(customerCars.status, 403, 'customers must not list internal cars');

  const customerCreate = await api('POST', '/api/transport/cars', {
    token: tokens.customer,
    body: { declarationId, vin: 'E2EVIN0000000077', model: 'x' },
  });
  assert.equal(customerCreate.status, 403);

  const lengheUnload = await api('POST', `/api/transport/cars/${VIN_B}/unload`, {
    token: tokens.lenghe,
    body: { chassisChecked: true },
  });
  assert.equal(lengheUnload.status, 403, 'lenghe users cannot unload in Anzali');

  const anzaliRegister = await api('POST', '/api/transport/cars', {
    token: tokens.anzali,
    body: { declarationId, vin: 'E2EVIN0000000078', model: 'x' },
  });
  assert.equal(anzaliRegister.status, 403, 'anzali users cannot register cars in Dubai');

  const customerUserCodes = await api('GET', '/api/transport/user-codes', { token: tokens.customer });
  assert.equal(customerUserCodes.status, 403);
});

test('deactivating a user code blocks login and kills the session', async () => {
  const created = await api('POST', '/api/transport/user-codes', {
    token: tokens.admin,
    body: { name: 'کاربر موقت', email: 'e2e-temp@transport.ir', password: USER_PASSWORD, role: 'dubai_agent' },
  });
  assert.equal(created.status, 201, created.text);

  const login = await api('POST', '/api/auth/login', {
    body: { email: 'e2e-temp@transport.ir', password: USER_PASSWORD },
  });
  assert.equal(login.status, 200, login.text);
  const tempToken = login.json.token;

  const meBefore = await api('GET', '/api/auth/me', { token: tempToken });
  assert.equal(meBefore.status, 200);

  const list = await api('GET', '/api/transport/user-codes', { token: tokens.admin });
  const target = list.json.codes.find((c) => c.email === 'e2e-temp@transport.ir');
  assert.ok(target);

  const deactivated = await api('PATCH', `/api/transport/user-codes/${target.id}`, {
    token: tokens.admin,
    body: { active: false },
  });
  assert.equal(deactivated.status, 200, deactivated.text);

  const blockedLogin = await api('POST', '/api/auth/login', {
    body: { email: 'e2e-temp@transport.ir', password: USER_PASSWORD },
  });
  assert.equal(blockedLogin.status, 403, 'deactivated codes must not log in');

  const meAfter = await api('GET', '/api/auth/me', { token: tempToken });
  assert.ok([401, 403].includes(meAfter.status), 'existing session must be invalidated');
});

test('role change and password reset work through the admin API', async () => {
  const list = await api('GET', '/api/transport/user-codes', { token: tokens.admin });
  const target = list.json.codes.find((c) => c.email === 'e2e-temp@transport.ir');

  const roleChange = await api('PATCH', `/api/transport/user-codes/${target.id}`, {
    token: tokens.admin,
    body: { role: 'lenghe_user' },
  });
  assert.equal(roleChange.status, 200, roleChange.text);

  const reset = await api('PATCH', `/api/transport/user-codes/${target.id}`, {
    token: tokens.admin,
    body: { active: true, password: RESET_PASSWORD },
  });
  assert.equal(reset.status, 200, reset.text);

  const relogin = await api('POST', '/api/auth/login', {
    body: { email: 'e2e-temp@transport.ir', password: RESET_PASSWORD },
  });
  assert.equal(relogin.status, 200, relogin.text);
  assert.equal(relogin.json.user.role, 'lenghe_user');
});
