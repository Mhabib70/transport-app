import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { randomBytes, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getCurrentPersianDateTime, ROLE_LABELS } from '../src/shared/persian.ts';
import type { CarStatus, TransportCar, UserRole } from '../src/types.ts';
import { db, newId, resolveSafeUploadPath, UPLOADS_DIR, withTransaction } from './db.ts';
import { hashPassword, safeEqualStrings } from './security.ts';
import { requireAuth, requireRoles } from './routes.ts';
import type { AuthedRequest } from './routes.ts';

const DUBAI_ROLES: UserRole[] = ['dubai_agent', 'manager', 'admin'];
const LENGHE_ROLES: UserRole[] = ['lenghe_user', 'manager', 'admin'];
const ANZALI_ROLES: UserRole[] = ['anzali_user', 'manager', 'admin'];
const VERIFY_ROLES: UserRole[] = ['manager', 'admin'];
const STAFF_ROLES: UserRole[] = [
  'admin',
  'sales',
  'dubai_agent',
  'transport_operator',
  'manager',
  'lenghe_user',
  'anzali_user',
];
const EDITABLE_CODE_ROLES: UserRole[] = [
  'manager',
  'dubai_agent',
  'lenghe_user',
  'anzali_user',
  'sales',
  'transport_operator',
  'customer',
];

interface CarRow {
  vin: string;
  model: string;
  name: string;
  color: string;
  owner_name: string;
  customer_email: string | null;
  declaration_id: string | null;
  declaration_code: string | null;
  ship_id: string | null;
  ship_name: string | null;
  origin_port: string | null;
  trailer_id: string | null;
  trailer_plate: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  status: CarStatus;
  current_location: string;
  image_url: string | null;
  loading_date: string | null;
  departure_date: string | null;
  eta_anzali: string | null;
  unload_date: string | null;
  chassis_checked: number;
  chassis_checked_by: string | null;
  switch_verified: number;
  switch_verified_by: string | null;
  owner_present: number;
  owner_present_at: string | null;
  owner_present_by: string | null;
  delivered_at: string | null;
  internal_notes: string | null;
  created_at: string;
  updated_at: string;
}

function now(): string {
  return getCurrentPersianDateTime();
}

function writeAudit(actorName: string, action: string, entityType: string, entityId: string, details?: string): void {
  db.prepare(
    'INSERT INTO audit_log (id, actor_name, action, entity_type, entity_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  ).run(newId('audit'), actorName, action, entityType, entityId, details ?? null, now());
}

function addStatusHistory(vin: string, status: CarStatus, location: string, actor: string, note?: string): void {
  db.prepare(
    'INSERT INTO car_status_history (vin, status, location, actor, note, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(vin, status, location, actor, note ?? null, now());
}

function getVisibilityMap(): Record<string, boolean> {
  const rows = db.prepare('SELECT field, visible FROM field_visibility').all() as unknown as Array<{
    field: string;
    visible: number;
  }>;
  const map: Record<string, boolean> = {};
  for (const row of rows) {
    map[row.field] = Boolean(row.visible);
  }
  return map;
}

export function getCarFull(vin: string): TransportCar | null {
  const row = db
    .prepare(
      `SELECT c.*, d.declaration_code, s.id AS ship_id, s.name AS ship_name, s.origin_port,
              t.plate AS trailer_plate, t.driver_name, t.driver_phone
       FROM cars c
       LEFT JOIN declarations d ON d.id = c.declaration_id
       LEFT JOIN ships s ON s.id = d.ship_id
       LEFT JOIN trailers t ON t.id = c.trailer_id
       WHERE c.vin = ?`
    )
    .get(vin) as CarRow | undefined;
  if (!row) return null;

  const bol = db
    .prepare('SELECT token FROM bills_of_lading WHERE vin = ? ORDER BY rowid DESC LIMIT 1')
    .get(vin) as { token: string } | undefined;
  const images = db
    .prepare("SELECT url FROM car_media WHERE vin = ? AND kind = 'image' ORDER BY rowid DESC")
    .all(vin) as unknown as Array<{ url: string }>;
  const history = db
    .prepare(
      'SELECT id, status, location, actor, note, created_at AS createdAt FROM car_status_history WHERE vin = ? ORDER BY id ASC'
    )
    .all(vin) as unknown as TransportCar['statusHistory'];
  const verifications = db
    .prepare(
      `SELECT id, entity_type AS entityType, entity_id AS entityId, field,
              verified_by AS verifiedBy, verified_at AS verifiedAt
       FROM verifications WHERE entity_type = 'car' AND entity_id = ? ORDER BY id DESC`
    )
    .all(vin) as unknown as TransportCar['verifications'];
  const ownerForm = db
    .prepare(
      `SELECT id, vin, first_name AS firstName, last_name AS lastName, national_id AS nationalId,
              vehicle_type AS vehicleType, mobile, created_at AS createdAt
       FROM owner_forms WHERE vin = ? ORDER BY rowid DESC LIMIT 1`
    )
    .get(vin) as TransportCar['ownerForm'] | undefined;

  return {
    vin: row.vin,
    model: row.model,
    name: row.name,
    color: row.color,
    ownerName: row.owner_name,
    customerEmail: row.customer_email ?? undefined,
    declarationId: row.declaration_id ?? undefined,
    declarationCode: row.declaration_code ?? undefined,
    shipId: row.ship_id ?? undefined,
    shipName: row.ship_name ?? undefined,
    trailerId: row.trailer_id ?? undefined,
    trailerPlate: row.trailer_plate ?? undefined,
    driverName: row.driver_name ?? undefined,
    driverPhone: row.driver_phone ?? undefined,
    status: row.status,
    currentLocation: row.current_location,
    imageUrl: row.image_url ?? undefined,
    loadingDate: row.loading_date ?? undefined,
    departureDate: row.departure_date ?? undefined,
    etaAnzali: row.eta_anzali ?? undefined,
    unloadDate: row.unload_date ?? undefined,
    chassisChecked: Boolean(row.chassis_checked),
    chassisCheckedBy: row.chassis_checked_by ?? undefined,
    switchVerified: Boolean(row.switch_verified),
    switchVerifiedBy: row.switch_verified_by ?? undefined,
    ownerPresent: Boolean(row.owner_present),
    ownerPresentAt: row.owner_present_at ?? undefined,
    ownerPresentBy: row.owner_present_by ?? undefined,
    deliveredAt: row.delivered_at ?? undefined,
    internalNotes: row.internal_notes ?? undefined,
    bolToken: bol?.token,
    bolUrl: bol ? `/#/bol/${bol.token}` : undefined,
    images: [row.image_url, ...images.map((i) => i.url)].filter(
      (u): u is string => Boolean(u)
    ),
    statusHistory: history,
    verifications,
    ownerForm: ownerForm ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toPublicCarView(car: TransportCar): Record<string, unknown> {
  const visibility = getVisibilityMap();
  const view: Record<string, unknown> = {
    vin: car.vin,
    model: car.model,
    name: car.name,
    color: car.color,
    images: car.images,
  };
  if (visibility['general_status']) view.status = car.status;
  if (visibility['current_location']) view.currentLocation = car.currentLocation;
  if (visibility['vin']) view.vin = car.vin;
  if (visibility['driver_name']) view.driverName = car.driverName ?? null;
  if (visibility['origin']) view.origin = car.shipName ? `دبی (${car.shipName})` : 'دبی';
  if (visibility['loading_date']) view.loadingDate = car.loadingDate ?? null;
  if (visibility['declaration_code']) view.declarationCode = car.declarationCode ?? null;
  if (visibility['owner_info']) view.ownerName = car.ownerName;
  if (visibility['internal_notes']) view.internalNotes = car.internalNotes ?? null;
  if (visibility['owner_form'] && car.ownerForm) {
    view.ownerForm = car.ownerForm;
    if (visibility['national_id']) view.nationalId = car.ownerForm.nationalId;
    if (visibility['mobile']) view.mobile = car.ownerForm.mobile;
  }
  return view;
}

function requireBotToken(req: Request, res: Response, next: NextFunction): void {
  const expected = process.env.BOT_API_TOKEN?.trim();
  if (expected) {
    const provided = String(req.headers['x-bot-token'] ?? '');
    if (!provided || !safeEqualStrings(provided, expected)) {
      res.status(401).json({ error: 'توکن ربات نامعتبر است.' });
      return;
    }
    next();
    return;
  }
  // Without a shared token the bot API is open demo mode; never allow that in
  // production because these endpoints write owner forms and media.
  if (process.env.NODE_ENV === 'production') {
    res.status(503).json({ error: 'API ربات در production نیازمند تنظیم BOT_API_TOKEN است.' });
    return;
  }
  next();
}

function issueBillOfLading(vin: string, actorName: string): { token: string; url: string } {
  const token = randomBytes(24).toString('hex');
  db.prepare('INSERT INTO bills_of_lading (id, vin, token, issued_by, issued_at) VALUES (?, ?, ?, ?, ?)').run(
    newId('bol'),
    vin,
    token,
    actorName,
    now()
  );
  return { token, url: `/#/bol/${token}` };
}

export function createTransportRouter(): express.Router {
  const router = express.Router();

  // ------------------------------------------------------------------
  // Public bill-of-lading page (unique unguessable token, no auth)
  // ------------------------------------------------------------------
  router.get('/public/bol/:token', (req, res) => {
    const bol = db
      .prepare('SELECT vin FROM bills_of_lading WHERE token = ?')
      .get(req.params.token) as { vin: string } | undefined;
    if (!bol) {
      res.status(404).json({ error: 'بارنامه با این لینک یافت نشد.' });
      return;
    }
    const car = getCarFull(bol.vin);
    if (!car) {
      res.status(404).json({ error: 'خودرو یافت نشد.' });
      return;
    }
    res.json({ car: toPublicCarView(car) });
  });

  // ------------------------------------------------------------------
  // Bot API (owner forms + media sync)
  // ------------------------------------------------------------------
  // Health probe for the embedded bot child process (same token guard as the
  // other bot endpoints). The bot serves {ok,mode} on its loopback health port.
  router.get('/bot/status', requireBotToken, async (req, res) => {
    const port = process.env.BOT_HEALTH_PORT || '3001';
    try {
      const health = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(3000) });
      if (!health.ok) throw new Error(`health status ${health.status}`);
      res.json({ ok: true, bot: await health.json() });
    } catch {
      res.status(503).json({ ok: false, bot: null });
    }
  });

  // Session-guarded bot connection status for the admin panel (Settings → Bale tab).
  // Probes the embedded bot child over loopback and reports linkage metadata.
  router.get('/admin/bot/status', requireAuth, requireRoles(...STAFF_ROLES), async (_req: AuthedRequest, res) => {
    const port = process.env.BOT_HEALTH_PORT || '3001';
    const configured = Boolean(process.env.BALE_BOT_TOKEN?.trim());
    const embedEnabled = process.env.BOT_EMBED !== 'false';
    let health: { ok?: boolean; mode?: string } | null = null;
    try {
      const probe = await fetch(`http://127.0.0.1:${port}/health`, { signal: AbortSignal.timeout(2500) });
      if (probe.ok) health = (await probe.json()) as { ok?: boolean; mode?: string };
    } catch {
      health = null;
    }
    const connectedRow = db
      .prepare('SELECT COUNT(*) AS cnt FROM users WHERE bale_connected = 1')
      .get() as { cnt: number };
    res.json({
      configured,
      embedEnabled,
      mode: process.env.BOT_MODE || 'polling',
      appUrl: process.env.APP_URL || null,
      health,
      running: Boolean(health?.ok),
      baleConnectedUsers: connectedRow.cnt,
    });
  });

  router.post('/bot/validate-vin', requireBotToken, (req, res) => {
    const vin = String(req.body?.vin ?? '').trim();
    if (!vin) {
      res.status(400).json({ error: 'شماره شاسی الزامی است.' });
      return;
    }
    const car = getCarFull(vin);
    if (!car) {
      res.json({ exists: false });
      return;
    }
    res.json({ exists: true, vin: car.vin, model: car.model, name: car.name, bolUrl: car.bolUrl ?? null });
  });

  router.get('/public/media/:file', (req, res) => {
    const filePath = resolveSafeUploadPath(req.params.file);
    if (!filePath || !fs.existsSync(filePath)) {
      res.status(404).json({ error: 'فایل یافت نشد.' });
      return;
    }
    const mimeByExt: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.webp': 'image/webp',
    };
    const mime = mimeByExt[path.extname(filePath).toLowerCase()];
    if (!mime) {
      res.status(404).json({ error: 'فایل یافت نشد.' });
      return;
    }
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    fs.createReadStream(filePath).pipe(res);
  });

  router.post('/bot/owner-form', requireBotToken, (req, res) => {
    const { vin, firstName, lastName, nationalId, vehicleType, mobile } = req.body ?? {};
    if (!vin || !firstName || !lastName || !nationalId) {
      res.status(400).json({ error: 'شماره شاسی، نام، نام خانوادگی و کد ملی الزامی است.' });
      return;
    }
    if (!getCarFull(String(vin))) {
      res.status(404).json({ error: 'خودرو با این شماره شاسی یافت نشد.' });
      return;
    }
    const id = newId('owner-form');
    db.prepare(
      `INSERT INTO owner_forms (id, vin, first_name, last_name, national_id, vehicle_type, mobile, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, String(vin), String(firstName), String(lastName), String(nationalId), String(vehicleType ?? ''), String(mobile ?? ''), now());
    writeAudit('ربات سامانه', 'ثبت فرم ترخیص مالک', 'car', String(vin), `${firstName} ${lastName}`);
    res.status(201).json({ ok: true, id });
  });

  router.post('/bot/media', requireBotToken, (req, res) => {
    const { vin, kind, url, data, mimeType } = req.body ?? {};
    if (!vin || (kind !== 'image' && kind !== 'video')) {
      res.status(400).json({ error: 'شماره شاسی و نوع رسانه (image/video) الزامی است.' });
      return;
    }
    if (!getCarFull(String(vin))) {
      res.status(404).json({ error: 'خودرو با این شماره شاسی یافت نشد.' });
      return;
    }

    // Image sent as base64 by the bot: store it in site upload storage.
    if (kind === 'image' && data && mimeType) {
      const extByMime: Record<string, string> = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/webp': 'webp',
      };
      const ext = extByMime[String(mimeType)];
      if (!ext) {
        res.status(400).json({ error: 'نوع تصویر معتبر نیست (JPG، PNG یا WebP).' });
        return;
      }
      const buffer = Buffer.from(String(data), 'base64');
      if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024) {
        res.status(400).json({ error: 'حجم تصویر معتبر نیست (حداکثر ۵ مگابایت).' });
        return;
      }
      const filename = `${randomUUID()}.${ext}`;
      fs.writeFileSync(path.join(UPLOADS_DIR, filename), buffer);
      const publicUrl = `/api/public/media/${filename}`;
      const id = newId('media');
      withTransaction(() => {
        db.prepare('INSERT INTO car_media (id, vin, kind, url, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
          id,
          String(vin),
          'image',
          publicUrl,
          'ربات سامانه',
          now()
        );
        writeAudit('ربات سامانه', 'ارسال عکس', 'car', String(vin));
      });
      res.status(201).json({ ok: true, id, url: publicUrl });
      return;
    }

    if (!url) {
      res.status(400).json({ error: 'آدرس فایل یا محتوای base64 الزامی است.' });
      return;
    }
    // Videos are stored for the bot only and are never returned by site APIs.
    const id = newId('media');
    db.prepare('INSERT INTO car_media (id, vin, kind, url, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
      id,
      String(vin),
      kind,
      String(url),
      'ربات سامانه',
      now()
    );
    writeAudit('ربات سامانه', kind === 'image' ? 'ارسال عکس' : 'ارسال ویدیو', 'car', String(vin));
    res.status(201).json({ ok: true, id });
  });

  // ------------------------------------------------------------------
  // Meta for filters (ships, declarations, trailers)
  // ------------------------------------------------------------------
  router.get('/transport/meta', requireAuth, requireRoles(...STAFF_ROLES), (_req, res) => {
    const ships = db.prepare('SELECT * FROM ships ORDER BY rowid DESC').all();
    const declarations = db
      .prepare(
        `SELECT d.*, s.name AS ship_name,
                (SELECT COUNT(*) FROM cars c WHERE c.declaration_id = d.id) AS registered_count
         FROM declarations d LEFT JOIN ships s ON s.id = d.ship_id ORDER BY d.rowid DESC`
      )
      .all();
    const trailers = db
      .prepare(
        `SELECT t.*, (SELECT COUNT(*) FROM cars c WHERE c.trailer_id = t.id) AS car_count
         FROM trailers t ORDER BY t.rowid DESC`
      )
      .all();
    res.json({ ships, declarations, trailers });
  });

  router.post('/transport/ships', requireAuth, requireRoles(...DUBAI_ROLES), (req: AuthedRequest, res) => {
    const { name, departureDate, originPort, destinationPort } = req.body ?? {};
    if (!name) {
      res.status(400).json({ error: 'نام کشتی الزامی است.' });
      return;
    }
    const id = newId('ship');
    withTransaction(() => {
      db.prepare(
        `INSERT INTO ships (id, name, origin_port, departure_date, destination_port, status, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, 'active', ?, ?)`
      ).run(id, String(name), String(originPort ?? 'دبی'), String(departureDate ?? ''), String(destinationPort ?? 'لنگه'), req.authUser!.name, now());
      writeAudit(req.authUser!.name, 'ثبت کشتی', 'ship', id, String(name));
    });
    res.status(201).json({ id, name: String(name) });
  });

  router.post('/transport/declarations', requireAuth, requireRoles(...DUBAI_ROLES), (req: AuthedRequest, res) => {
    const { shipId, declarationCode, carCount } = req.body ?? {};
    if (!shipId || !declarationCode) {
      res.status(400).json({ error: 'کشتی و کد اظهار الزامی است.' });
      return;
    }
    const ship = db.prepare('SELECT id FROM ships WHERE id = ?').get(String(shipId));
    if (!ship) {
      res.status(404).json({ error: 'کشتی یافت نشد.' });
      return;
    }
    const id = newId('decl');
    withTransaction(() => {
      db.prepare('INSERT INTO declarations (id, ship_id, declaration_code, car_count, created_at) VALUES (?, ?, ?, ?, ?)').run(
        id,
        String(shipId),
        String(declarationCode),
        Math.max(0, Number(carCount) || 0),
        now()
      );
      writeAudit(req.authUser!.name, 'ثبت اظهار', 'declaration', id, String(declarationCode));
    });
    res.status(201).json({ id, declarationCode: String(declarationCode) });
  });

  router.post('/transport/trailers', requireAuth, requireRoles(...LENGHE_ROLES), (req: AuthedRequest, res) => {
    const { plate, driverName, driverPhone, driverPlate } = req.body ?? {};
    if (!plate) {
      res.status(400).json({ error: 'پلاک تریلی الزامی است.' });
      return;
    }
    const id = newId('trailer');
    withTransaction(() => {
      db.prepare('INSERT INTO trailers (id, plate, driver_name, driver_phone, driver_plate, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
        id,
        String(plate),
        String(driverName ?? ''),
        String(driverPhone ?? ''),
        String(driverPlate ?? ''),
        now()
      );
      writeAudit(req.authUser!.name, 'ثبت تریلی', 'trailer', id, String(plate));
    });
    res.status(201).json({ id, plate: String(plate) });
  });

  // ------------------------------------------------------------------
  // Cars
  // ------------------------------------------------------------------
  router.get('/transport/cars', requireAuth, requireRoles(...STAFF_ROLES), (req, res) => {
    const { status, shipId, declarationId, trailerId, q } = req.query;
    const conditions: string[] = [];
    const params: string[] = [];
    if (status) {
      conditions.push('c.status = ?');
      params.push(String(status));
    }
    if (declarationId) {
      conditions.push('c.declaration_id = ?');
      params.push(String(declarationId));
    }
    if (trailerId) {
      conditions.push('c.trailer_id = ?');
      params.push(String(trailerId));
    }
    if (shipId) {
      conditions.push('d.ship_id = ?');
      params.push(String(shipId));
    }
    if (q) {
      conditions.push('(c.vin LIKE ? OR c.model LIKE ? OR c.name LIKE ?)');
      const like = `%${String(q)}%`;
      params.push(like, like, like);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = db
      .prepare(
        `SELECT c.vin FROM cars c
         LEFT JOIN declarations d ON d.id = c.declaration_id
         ${where} ORDER BY c.rowid DESC LIMIT 500`
      )
      .all(...params) as unknown as Array<{ vin: string }>;
    const cars = rows.map((r) => getCarFull(r.vin)).filter((c): c is TransportCar => Boolean(c));
    res.json({ cars });
  });

  router.post('/transport/cars', requireAuth, requireRoles(...DUBAI_ROLES), (req: AuthedRequest, res) => {
    const { declarationId, vin, model, name, color, ownerName, customerEmail, imageUrl } = req.body ?? {};
    if (!declarationId || !vin || !model) {
      res.status(400).json({ error: 'کد اظهار، شماره شاسی و مدل خودرو الزامی است.' });
      return;
    }
    const declaration = db
      .prepare('SELECT * FROM declarations WHERE id = ?')
      .get(String(declarationId)) as { id: string; car_count: number } | undefined;
    if (!declaration) {
      res.status(404).json({ error: 'اظهار یافت نشد.' });
      return;
    }
    const existingVin = db.prepare('SELECT vin FROM cars WHERE vin = ?').get(String(vin));
    if (existingVin) {
      res.status(409).json({ error: 'خودرویی با این شماره شاسی قبلاً ثبت شده است.' });
      return;
    }
    const registeredCount = (
      db.prepare('SELECT COUNT(*) AS cnt FROM cars WHERE declaration_id = ?').get(String(declarationId)) as { cnt: number }
    ).cnt;
    if (registeredCount >= declaration.car_count) {
      res.status(400).json({
        error: `تعداد خودروهای ثبت‌شده (${registeredCount}) با تعداد خودروهای اظهار (${declaration.car_count}) مطابقت ندارد.`,
      });
      return;
    }
    const timestamp = now();
    withTransaction(() => {
      db.prepare(
        `INSERT INTO cars (vin, model, name, color, owner_name, customer_email, declaration_id, status, current_location, image_url, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'registered_dubai', 'دبی', ?, ?, ?, ?)`
      ).run(
        String(vin),
        String(model),
        String(name ?? model),
        String(color ?? ''),
        String(ownerName ?? ''),
        customerEmail ? String(customerEmail) : null,
        String(declarationId),
        imageUrl ? String(imageUrl) : null,
        req.authUser!.name,
        timestamp,
        timestamp
      );
      addStatusHistory(String(vin), 'registered_dubai', 'دبی', req.authUser!.name, 'ثبت خودرو در دبی');
      issueBillOfLading(String(vin), req.authUser!.name);
      writeAudit(req.authUser!.name, 'ثبت خودرو در دبی', 'car', String(vin), String(model));
    });
    res.status(201).json({ car: getCarFull(String(vin)) });
  });

  router.get('/transport/cars/:vin', requireAuth, requireRoles(...STAFF_ROLES), (req, res) => {
    const car = getCarFull(req.params.vin);
    if (!car) {
      res.status(404).json({ error: 'خودرو یافت نشد.' });
      return;
    }
    res.json({ car });
  });

  router.get('/transport/owner-forms', requireAuth, requireRoles(...STAFF_ROLES), (_req, res) => {
    const forms = db
      .prepare(
        `SELECT id, vin, first_name AS firstName, last_name AS lastName, national_id AS nationalId,
                vehicle_type AS vehicleType, mobile, created_at AS createdAt
         FROM owner_forms ORDER BY rowid DESC LIMIT 200`
      )
      .all();
    res.json({ forms });
  });

  router.post('/transport/cars/:vin/bol', requireAuth, requireRoles(...DUBAI_ROLES), (req: AuthedRequest, res) => {
    if (!getCarFull(req.params.vin)) {
      res.status(404).json({ error: 'خودرو یافت نشد.' });
      return;
    }
    const bol = issueBillOfLading(req.params.vin, req.authUser!.name);
    writeAudit(req.authUser!.name, 'صدور بارنامه جدید', 'car', req.params.vin, bol.token);
    res.status(201).json(bol);
  });

  // ------------------------------------------------------------------
  // Lenghe: customs clearance & loading, then departure to Anzali
  // ------------------------------------------------------------------
  router.post('/transport/cars/:vin/lenghe', requireAuth, requireRoles(...LENGHE_ROLES), (req: AuthedRequest, res) => {
    const car = getCarFull(req.params.vin);
    if (!car) {
      res.status(404).json({ error: 'خودرو یافت نشد.' });
      return;
    }
    const { trailerId, loadingDate, departureDate, etaAnzali } = req.body ?? {};
    if (!trailerId) {
      res.status(400).json({ error: 'تخصیص تریلی الزامی است.' });
      return;
    }
    const trailer = db.prepare('SELECT id FROM trailers WHERE id = ?').get(String(trailerId));
    if (!trailer) {
      res.status(404).json({ error: 'تریلی یافت نشد.' });
      return;
    }
    withTransaction(() => {
      db.prepare(
        `UPDATE cars SET trailer_id = ?, loading_date = ?, departure_date = ?, eta_anzali = ?,
                         status = 'loaded_lenghe', current_location = 'لنگه', updated_at = ?
         WHERE vin = ?`
      ).run(String(trailerId), String(loadingDate ?? ''), String(departureDate ?? ''), String(etaAnzali ?? ''), now(), car.vin);
      addStatusHistory(car.vin, 'loaded_lenghe', 'لنگه', req.authUser!.name, 'تأیید ترخیص گمرکی و بارگیری روی تریلی');
      writeAudit(req.authUser!.name, 'تأیید ترخیص و بارگیری لنگه', 'car', car.vin);
    });
    res.json({ car: getCarFull(car.vin) });
  });

  router.post('/transport/cars/:vin/transit', requireAuth, requireRoles(...LENGHE_ROLES), (req: AuthedRequest, res) => {
    const car = getCarFull(req.params.vin);
    if (!car) {
      res.status(404).json({ error: 'خودرو یافت نشد.' });
      return;
    }
    if (car.status !== 'loaded_lenghe') {
      res.status(400).json({ error: 'ابتدا باید ترخیص و بارگیری لنگه تأیید شود.' });
      return;
    }
    const location = String(req.body?.location ?? 'در مسیر به انزلی');
    withTransaction(() => {
      db.prepare("UPDATE cars SET status = 'in_transit', current_location = ?, updated_at = ? WHERE vin = ?").run(
        location,
        now(),
        car.vin
      );
      addStatusHistory(car.vin, 'in_transit', location, req.authUser!.name, 'حرکت به سمت بندر انزلی');
      writeAudit(req.authUser!.name, 'ثبت حرکت به انزلی', 'car', car.vin, location);
    });
    res.json({ car: getCarFull(car.vin) });
  });

  // ------------------------------------------------------------------
  // Anzali: unload, chassis control, switch & owner verification, delivery
  // ------------------------------------------------------------------
  router.post('/transport/cars/:vin/unload', requireAuth, requireRoles(...ANZALI_ROLES), (req: AuthedRequest, res) => {
    const car = getCarFull(req.params.vin);
    if (!car) {
      res.status(404).json({ error: 'خودرو یافت نشد.' });
      return;
    }
    if (car.status !== 'in_transit') {
      res.status(400).json({ error: 'فقط خودروهای در مسیر به انزلی قابل تخلیه هستند.' });
      return;
    }
    const chassisChecked = Boolean(req.body?.chassisChecked);
    const unloadDate = String(req.body?.unloadDate ?? now());
    withTransaction(() => {
      db.prepare(
        `UPDATE cars SET status = 'unloaded_anzali', current_location = 'انزلی', unload_date = ?,
                         chassis_checked = ?, chassis_checked_by = ?, updated_at = ?
         WHERE vin = ?`
      ).run(unloadDate, chassisChecked ? 1 : 0, req.authUser!.name, now(), car.vin);
      addStatusHistory(car.vin, 'unloaded_anzali', 'انزلی', req.authUser!.name, chassisChecked ? 'تخلیه و کنترل شاسی انجام شد' : 'تخلیه ثبت شد');
      writeAudit(req.authUser!.name, 'ثبت تخلیه انزلی', 'car', car.vin, unloadDate);
    });
    res.json({ car: getCarFull(car.vin) });
  });

  function verifyDeliveryCondition(vin: string, kind: 'switch' | 'owner', actorName: string, ownerPresentAt?: string): TransportCar | null {
    const car = getCarFull(vin);
    if (!car) return null;
    if (car.status !== 'unloaded_anzali' && car.status !== 'ready_for_delivery') {
      return null;
    }
    const timestamp = now();
    withTransaction(() => {
      if (kind === 'switch') {
        db.prepare('UPDATE cars SET switch_verified = 1, switch_verified_by = ?, updated_at = ? WHERE vin = ?').run(
          actorName,
          timestamp,
          vin
        );
        addStatusHistory(vin, car.status, car.currentLocation, actorName, 'تأیید همراهی سوئیچ خودرو با تریلی');
        writeAudit(actorName, 'تأیید سوئیچ خودرو', 'car', vin);
      } else {
        db.prepare(
          'UPDATE cars SET owner_present = 1, owner_present_at = ?, owner_present_by = ?, updated_at = ? WHERE vin = ?'
        ).run(ownerPresentAt ?? timestamp, actorName, timestamp, vin);
        addStatusHistory(vin, car.status, car.currentLocation, actorName, 'ثبت حضور مالک پای تریلی');
        writeAudit(actorName, 'ثبت حضور مالک', 'car', vin, ownerPresentAt);
      }
      const updated = getCarFull(vin);
      if (updated && updated.switchVerified && updated.ownerPresent && updated.status === 'unloaded_anzali') {
        db.prepare("UPDATE cars SET status = 'ready_for_delivery', updated_at = ? WHERE vin = ?").run(timestamp, vin);
        addStatusHistory(vin, 'ready_for_delivery', updated.currentLocation, actorName, 'هر دو شرط تحویل تأیید شد — آماده تحویل');
        writeAudit(actorName, 'آماده تحویل', 'car', vin);
      }
    });
    return getCarFull(vin);
  }

  router.post('/transport/cars/:vin/switch', requireAuth, requireRoles(...ANZALI_ROLES), (req: AuthedRequest, res) => {
    const car = getCarFull(req.params.vin);
    if (!car) {
      res.status(404).json({ error: 'خودرو یافت نشد.' });
      return;
    }
    const updated = verifyDeliveryCondition(car.vin, 'switch', req.authUser!.name);
    if (!updated) {
      res.status(400).json({ error: 'ابتدا باید تخلیه انزلی ثبت شود.' });
      return;
    }
    res.json({ car: updated });
  });

  router.post('/transport/cars/:vin/owner-present', requireAuth, requireRoles(...ANZALI_ROLES), (req: AuthedRequest, res) => {
    const car = getCarFull(req.params.vin);
    if (!car) {
      res.status(404).json({ error: 'خودرو یافت نشد.' });
      return;
    }
    const updated = verifyDeliveryCondition(car.vin, 'owner', req.authUser!.name, req.body?.ownerPresentAt);
    if (!updated) {
      res.status(400).json({ error: 'ابتدا باید تخلیه انزلی ثبت شود.' });
      return;
    }
    res.json({ car: updated });
  });

  router.post('/transport/cars/:vin/deliver', requireAuth, requireRoles(...ANZALI_ROLES), (req: AuthedRequest, res) => {
    const car = getCarFull(req.params.vin);
    if (!car) {
      res.status(404).json({ error: 'خودرو یافت نشد.' });
      return;
    }
    if (car.status !== 'ready_for_delivery') {
      const missing: string[] = [];
      if (!car.switchVerified) missing.push('تأیید همراهی سوئیچ با تریلی');
      if (!car.ownerPresent) missing.push('ثبت حضور مالک');
      res.status(400).json({
        error: missing.length
          ? `تحویل مجاز نیست. موارد ناقص: ${missing.join('، ')}`
          : 'وضعیت خودرو باید «آماده تحویل» باشد.',
      });
      return;
    }
    withTransaction(() => {
      db.prepare("UPDATE cars SET status = 'delivered', delivered_at = ?, current_location = 'تحویل به مالک', updated_at = ? WHERE vin = ?").run(
        now(),
        now(),
        car.vin
      );
      addStatusHistory(car.vin, 'delivered', 'تحویل به مالک', req.authUser!.name, 'تحویل نهایی خودرو به مالک');
      writeAudit(req.authUser!.name, 'تحویل نهایی خودرو', 'car', car.vin);
    });
    res.json({ car: getCarFull(car.vin) });
  });

  // ------------------------------------------------------------------
  // Verification (managers) & audit log
  // ------------------------------------------------------------------
  router.post('/transport/verify', requireAuth, requireRoles(...VERIFY_ROLES), (req: AuthedRequest, res) => {
    const { entityType, entityId, field } = req.body ?? {};
    if (!entityType || !entityId) {
      res.status(400).json({ error: 'نوع موجودیت و شناسه آن الزامی است.' });
      return;
    }
    const verifiedAt = now();
    const result = db
      .prepare('INSERT INTO verifications (entity_type, entity_id, field, verified_by, verified_at) VALUES (?, ?, ?, ?, ?)')
      .run(String(entityType), String(entityId), field ? String(field) : null, req.authUser!.name, verifiedAt);
    writeAudit(req.authUser!.name, 'تأیید (Verify)', String(entityType), String(entityId), field ? String(field) : undefined);
    res.status(201).json({ ok: true, id: Number(result.lastInsertRowid), verifiedBy: req.authUser!.name, verifiedAt });
  });

  router.get('/transport/audit-log', requireAuth, requireRoles('admin', 'manager'), (_req, res) => {
    const entries = db
      .prepare(
        `SELECT id, actor_name AS actorName, action, entity_type AS entityType,
                entity_id AS entityId, details, created_at AS createdAt
         FROM audit_log ORDER BY rowid DESC LIMIT 300`
      )
      .all();
    res.json({ entries });
  });

  // ------------------------------------------------------------------
  // Customer field visibility (main admin)
  // ------------------------------------------------------------------
  router.get('/transport/field-visibility', requireAuth, requireRoles(...STAFF_ROLES), (_req, res) => {
    res.json({ visibility: getVisibilityMap() });
  });

  router.put('/transport/field-visibility', requireAuth, requireRoles('admin'), (req: AuthedRequest, res) => {
    const visibility = req.body?.visibility as Record<string, boolean> | undefined;
    if (!visibility || typeof visibility !== 'object') {
      res.status(400).json({ error: 'نقشه نمایش فیلدها الزامی است.' });
      return;
    }
    withTransaction(() => {
      const upsert = db.prepare(
        `INSERT INTO field_visibility (field, visible) VALUES (?, ?)
         ON CONFLICT(field) DO UPDATE SET visible = excluded.visible`
      );
      for (const [field, visible] of Object.entries(visibility)) {
        upsert.run(field, visible ? 1 : 0);
      }
      writeAudit(req.authUser!.name, 'به‌روزرسانی نمایش فیلدهای مشتری', 'settings', 'field-visibility');
    });
    res.json({ visibility: getVisibilityMap() });
  });

  // ------------------------------------------------------------------
  // User codes management (main admin)
  // ------------------------------------------------------------------
  router.get('/transport/user-codes', requireAuth, requireRoles('admin'), (_req, res) => {
    const users = db
      .prepare(
        `SELECT id, name, email, role, role_label AS roleLabel, active, password_hash, created_at AS createdAt
         FROM users WHERE role != 'customer' OR email LIKE '%@transport.ir' ORDER BY rowid ASC`
      )
      .all() as unknown as Array<{
      id: string;
      name: string;
      email: string;
      role: UserRole;
      roleLabel: string;
      active: number;
      password_hash: string | null;
      createdAt: string;
    }>;
    res.json({
      codes: users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        roleLabel: u.roleLabel,
        active: Boolean(u.active),
        hasPassword: Boolean(u.password_hash),
        createdAt: u.createdAt,
      })),
    });
  });

  router.post('/transport/user-codes', requireAuth, requireRoles('admin'), (req: AuthedRequest, res) => {
    const { name, email, password, role } = req.body ?? {};
    if (!name || !email || !password || !role) {
      res.status(400).json({ error: 'نام، نام کاربری، رمز و نقش الزامی است.' });
      return;
    }
    if (String(password).length < 6) {
      res.status(400).json({ error: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' });
      return;
    }
    if (!EDITABLE_CODE_ROLES.includes(role as UserRole)) {
      res.status(400).json({ error: 'نقش انتخاب‌شده معتبر نیست.' });
      return;
    }
    const existing = db.prepare('SELECT id FROM users WHERE lower(email) = lower(?)').get(String(email));
    if (existing) {
      res.status(409).json({ error: 'نام کاربری قبلاً ثبت شده است.' });
      return;
    }
    const id = newId('usr');
    withTransaction(() => {
      db.prepare(
        `INSERT INTO users (id, name, subtitle, email, phone, role, role_label, password_hash, active, created_at)
         VALUES (?, ?, ?, ?, '', ?, ?, ?, 1, ?)`
      ).run(id, String(name), `${String(email)} · ${ROLE_LABELS[role as UserRole]}`, String(email), role, ROLE_LABELS[role as UserRole], hashPassword(String(password)), now());
      writeAudit(req.authUser!.name, 'ساخت کد کاربری', 'user', id, `${name} · ${ROLE_LABELS[role as UserRole]}`);
    });
    res.status(201).json({ id, email: String(email) });
  });

  router.patch('/transport/user-codes/:id', requireAuth, requireRoles('admin'), (req: AuthedRequest, res) => {
    const target = db
      .prepare('SELECT id, name, email, role, active FROM users WHERE id = ?')
      .get(req.params.id) as { id: string; name: string; email: string; role: UserRole; active: number } | undefined;
    if (!target) {
      res.status(404).json({ error: 'کد کاربری یافت نشد.' });
      return;
    }
    if (target.role === 'admin') {
      res.status(400).json({ error: 'حساب مدیر اصلی قابل ویرایش از این بخش نیست.' });
      return;
    }
    const { role, active, password } = req.body ?? {};
    if (target.id === req.authUser!.id && (active === false || (role && role !== target.role))) {
      res.status(400).json({ error: 'نمی‌توانید حساب خود را غیرفعال یا نقش آن را تغییر دهید.' });
      return;
    }
    if (role && !EDITABLE_CODE_ROLES.includes(role as UserRole)) {
      res.status(400).json({ error: 'نقش انتخاب‌شده معتبر نیست.' });
      return;
    }
    if (password && String(password).length < 6) {
      res.status(400).json({ error: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' });
      return;
    }
    withTransaction(() => {
      if (role) {
        db.prepare('UPDATE users SET role = ?, role_label = ? WHERE id = ?').run(role, ROLE_LABELS[role as UserRole], target.id);
        writeAudit(req.authUser!.name, 'تغییر نقش کد کاربری', 'user', target.id, `${target.name} → ${ROLE_LABELS[role as UserRole]}`);
      }
      if (typeof active === 'boolean') {
        db.prepare('UPDATE users SET active = ? WHERE id = ?').run(active ? 1 : 0, target.id);
        if (!active) {
          db.prepare('DELETE FROM sessions WHERE user_id = ?').run(target.id);
        }
        writeAudit(req.authUser!.name, active ? 'فعال‌سازی کد کاربری' : 'غیرفعال‌سازی کد کاربری', 'user', target.id, target.name);
      }
      if (password) {
        db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(String(password)), target.id);
        writeAudit(req.authUser!.name, 'ریست رمز کد کاربری', 'user', target.id, target.name);
      }
    });
    res.json({ ok: true });
  });

  return router;
}
