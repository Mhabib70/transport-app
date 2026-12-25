import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';
import { baleApi, downloadFile } from './baleApi.js';
import { siteApi } from './siteApi.js';
import { getSession, saveSession, clearSession } from './sessionStore.js';

// Simple per-chat flood protection: max 20 user messages per minute.
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 20;
const messageTimestamps = new Map();

function isRateLimited(chatId) {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;
  const timestamps = (messageTimestamps.get(chatId) ?? []).filter((ts) => ts > windowStart);
  if (timestamps.length >= RATE_LIMIT_MAX) {
    messageTimestamps.set(chatId, timestamps);
    return true;
  }
  timestamps.push(now);
  messageTimestamps.set(chatId, timestamps);
  return false;
}

// Sensitive values must never be echoed back in full (bale-bot spec §6).
function maskNationalId(value) {
  const digits = String(value ?? '');
  if (digits.length < 4) return '****';
  return `******${digits.slice(-4)}`;
}

function maskMobile(value) {
  const digits = String(value ?? '');
  if (digits.length < 7) return '****';
  return `${digits.slice(0, 4)}***${digits.slice(-4)}`;
}

// VIN: 8-17 chars, Latin capitals/digits, without I/O/Q per the VIN standard.
const VIN_PATTERN = /^[A-HJ-NPR-Z0-9]{8,17}$/;
// Names: 2-50 letters (Persian or Latin), spaces, apostrophes and dashes.
const NAME_PATTERN = /^[\p{L}][\p{L}\s'’-]{1,49}$/u;

// ---------------------------------------------------------------------------
// Bale message formatting (Bale renders message text as Markdown natively:
// **bold**). User-supplied values are stripped of Markdown metacharacters
// before being embedded so they can never break the formatting.
// ---------------------------------------------------------------------------
const DIVIDER = '━━━━━━━━━━━━━━';

function bold(text) {
  return `**${text}**`;
}

function cleanMd(value) {
  return String(value ?? '').replace(/[*_`~[\]]/g, '').trim();
}

const cancelKeyboard = () => ({
  inline_keyboard: [[{ text: '❌ انصراف', callback_data: 'cancel' }]],
});

const MAIN_MENU = {
  inline_keyboard: [
    [{ text: '📋 فرم ترخیص مالک', callback_data: 'form_start' }],
    [{ text: '📷 ارسال رسانه (لنگه / انزلی)', callback_data: 'media_start' }],
    [{ text: '🔍 رهگیری خودرو', callback_data: 'track_start' }],
    [{ text: '❓ راهنما', callback_data: 'help' }],
  ],
};

const MEDIA_TYPES = {
  photo_loading: { kind: 'image', label: 'عکس بارگیری لنگه' },
  video_loading: { kind: 'video', label: 'ویدیو بارگیری لنگه' },
  photo_unload: { kind: 'image', label: 'عکس تخلیه انزلی' },
  video_unload: { kind: 'video', label: 'ویدیو تخلیه انزلی' },
};

// Accepts 09xxxxxxxxx, +989xxxxxxxxx, 0098... and 98...; returns 09xxxxxxxxx.
function normalizeMobile(value) {
  const raw = String(value ?? '').replace(/[\s-]/g, '');
  const match = raw.match(/^(?:\+98|0098|98|0)?(9\d{9})$/);
  return match ? `0${match[1]}` : null;
}

async function showMainMenu(chatId) {
  clearSession(chatId);
  await baleApi.sendMessage(
    chatId,
    [
      bold('👋 به ربات سامانه حمل خودرو خوش آمدید!'),
      DIVIDER,
      'ربات رسمی سامانه مدیریت حمل خودرو (دبی ← لنگه ← انزلی).',
      'یکی از گزینه‌های زیر را انتخاب کنید:',
    ].join('\n'),
    { reply_markup: MAIN_MENU }
  );
}

async function showHelp(chatId) {
  await baleApi.sendMessage(
    chatId,
    [
      bold('❓ راهنمای ربات'),
      DIVIDER,
      bold('دستورها:'),
      '• /start یا /menu — منوی اصلی',
      '• /help — همین راهنما',
      '• /cancel — انصراف از عملیات جاری',
      '',
      bold('امکانات:'),
      '• 📋 فرم ترخیص مالک — گام‌به‌گام با بازبینی و تأیید نهایی',
      '• 📷📹 ارسال عکس/ویدیو عملیات بارگیری لنگه و تخلیه انزلی',
      '• 🔍 رهگیری خودرو با لینک یکتای بارنامه',
      '',
      'در هر مرحله می‌توانید با دکمه «انصراف» یا دستور /cancel خارج شوید.',
    ].join('\n')
  );
}

async function cancelFlow(chatId) {
  clearSession(chatId);
  await baleApi.sendMessage(chatId, '✅ عملیات جاری لغو شد.');
  await showMainMenu(chatId);
}

async function ask(chatId, step, data, prompt) {
  saveSession(chatId, step, data);
  await baleApi.sendMessage(chatId, prompt, { reply_markup: cancelKeyboard() });
}

async function validateVinOrReply(chatId, vin) {
  const normalized = String(vin ?? '').trim().toUpperCase();
  if (!VIN_PATTERN.test(normalized)) {
    await baleApi.sendMessage(
      chatId,
      'فرمت شماره شاسی معتبر نیست. شاسی باید ۸ تا ۱۷ کاراکتر و شامل حروف و اعداد لاتین باشد. لطفاً دوباره ارسال کنید:'
    );
    return null;
  }
  try {
    const res = await siteApi.validateVin(normalized);
    if (!res.exists) {
      await baleApi.sendMessage(chatId, 'خودرویی با این شماره شاسی در سامانه یافت نشد. لطفاً عدد را بررسی و دوباره ارسال کنید.');
      return null;
    }
    return res;
  } catch (err) {
    await baleApi.sendMessage(chatId, `خطا در ارتباط با سامانه: ${err.message}. لطفاً دوباره تلاش کنید.`);
    return null;
  }
}

async function startOwnerForm(chatId) {
  await ask(chatId, 'form_vin', {}, 'لطفاً شماره شاسی (VIN) خودرو را ارسال کنید:');
}

async function handleFormVin(chatId, text) {
  const car = await validateVinOrReply(chatId, text.trim());
  if (!car) return;
  await ask(
    chatId,
    'form_first_name',
    { vin: car.vin, vehicleType: car.name || car.model },
    `✅ خودرو پیدا شد: ${bold(cleanMd(car.name || car.model))}\nلطفاً نام خود را ارسال کنید:`
  );
}

async function handleOwnerFormStep(chatId, state, text) {
  const { data } = state;
  const value = text.trim();
  if (state.step === 'form_first_name') {
    if (!NAME_PATTERN.test(value)) {
      await baleApi.sendMessage(chatId, 'نام معتبر نیست. لطفاً فقط از حروف (فارسی یا لاتین) استفاده کنید و دوباره ارسال کنید:', {
        reply_markup: cancelKeyboard(),
      });
      return;
    }
    await ask(chatId, 'form_last_name', { ...data, firstName: value }, 'لطفاً نام خانوادگی خود را ارسال کنید:');
  } else if (state.step === 'form_last_name') {
    if (!NAME_PATTERN.test(value)) {
      await baleApi.sendMessage(chatId, 'نام خانوادگی معتبر نیست. لطفاً فقط از حروف (فارسی یا لاتین) استفاده کنید و دوباره ارسال کنید:', {
        reply_markup: cancelKeyboard(),
      });
      return;
    }
    await ask(chatId, 'form_national_id', { ...data, lastName: value }, 'لطفاً کد ملی خود را ارسال کنید:');
  } else if (state.step === 'form_national_id') {
    if (!/^\d{10}$/.test(value)) {
      await baleApi.sendMessage(chatId, 'کد ملی باید ۱۰ رقم باشد. لطفاً دوباره ارسال کنید:', {
        reply_markup: cancelKeyboard(),
      });
      return;
    }
    await ask(chatId, 'form_mobile', { ...data, nationalId: value }, 'لطفاً شماره موبایل خود را ارسال کنید (نمونه: 09121234567):');
  } else if (state.step === 'form_mobile') {
    const mobile = normalizeMobile(value);
    if (!mobile) {
      await baleApi.sendMessage(chatId, 'شماره موبایل معتبر نیست. نمونه فرمت صحیح: 09121234567 — لطفاً دوباره ارسال کنید:', {
        reply_markup: cancelKeyboard(),
      });
      return;
    }
    const form = { ...data, mobile };
    saveSession(chatId, 'form_confirm', form);
    await baleApi.sendMessage(
      chatId,
      [
        bold('📋 لطفاً اطلاعات را تأیید کنید:'),
        DIVIDER,
        `👤 نام: ${cleanMd(form.firstName)} ${cleanMd(form.lastName)}`,
        `🆔 کد ملی: ${maskNationalId(form.nationalId)}`,
        `📱 موبایل: ${maskMobile(form.mobile)}`,
        `🚗 خودرو: ${cleanMd(form.vehicleType)}`,
      ].join('\n'),
      {
        reply_markup: {
          inline_keyboard: [[
            { text: '✅ تأیید و ارسال', callback_data: 'form_submit' },
            { text: '❌ انصراف', callback_data: 'cancel' },
          ]],
        },
      }
    );
  } else if (state.step === 'form_confirm') {
    await baleApi.sendMessage(chatId, 'برای ثبت نهایی دکمه «تأیید و ارسال» را بزنید، یا انصراف دهید:', {
      reply_markup: {
        inline_keyboard: [[
          { text: '✅ تأیید و ارسال', callback_data: 'form_submit' },
          { text: '❌ انصراف', callback_data: 'cancel' },
        ]],
      },
    });
  }
}

async function submitOwnerForm(chatId) {
  const state = getSession(chatId);
  const form = state?.data ?? {};
  if (state?.step !== 'form_confirm' || !form.vin) {
    await showMainMenu(chatId);
    return;
  }
  try {
    await siteApi.submitOwnerForm({
      vin: form.vin,
      firstName: form.firstName,
      lastName: form.lastName,
      nationalId: form.nationalId,
      vehicleType: form.vehicleType,
      mobile: form.mobile,
    });
    await baleApi.sendMessage(chatId, '✅ فرم ترخیص مالک با موفقیت ثبت شد و به پنل مدیریت ارسال شد.');
  } catch (err) {
    await baleApi.sendMessage(chatId, `خطا در ثبت فرم: ${err.message}. لطفاً دوباره تلاش کنید.`);
  }
  await showMainMenu(chatId);
}

async function startMedia(chatId) {
  await baleApi.sendMessage(
    chatId,
    bold('📷📹 ارسال رسانه عملیات') + '\nنوع رسانه را انتخاب کنید:',
    {
      reply_markup: {
        inline_keyboard: [
          [{ text: '📷 عکس بارگیری لنگه', callback_data: 'media_type:photo_loading' }],
          [{ text: '🎥 ویدیو بارگیری لنگه', callback_data: 'media_type:video_loading' }],
          [{ text: '📷 عکس تخلیه انزلی', callback_data: 'media_type:photo_unload' }],
          [{ text: '🎥 ویدیو تخلیه انزلی', callback_data: 'media_type:video_unload' }],
          [{ text: '❌ انصراف', callback_data: 'cancel' }],
        ],
      },
    }
  );
}

async function chooseMediaType(chatId, mediaKey) {
  const media = MEDIA_TYPES[mediaKey];
  if (!media) {
    await showMainMenu(chatId);
    return;
  }
  await ask(chatId, `media_vin:${mediaKey}`, {}, `لطفاً شماره شاسی (VIN) خودرو را برای «${media.label}» ارسال کنید:`);
}

async function handleMediaVin(chatId, state, text) {
  const mediaKey = state.step.split(':')[1];
  const media = MEDIA_TYPES[mediaKey];
  const car = await validateVinOrReply(chatId, text.trim());
  if (!car) return;
  saveSession(chatId, `media_file:${mediaKey}`, { vin: car.vin });
  await baleApi.sendMessage(
    chatId,
    media.kind === 'image'
      ? 'لطفاً عکس را به‌صورت فایل تصویر ارسال کنید:'
      : 'لطفاً ویدیو را به‌صورت فایل ویدیو ارسال کنید:',
    { reply_markup: cancelKeyboard() }
  );
}

async function handleMediaFile(chatId, state, message) {
  const mediaKey = state.step.split(':')[1];
  const media = MEDIA_TYPES[mediaKey];
  const { vin } = state.data;

  let fileId;
  let mimeType = 'image/jpeg';
  if (media.kind === 'image' && Array.isArray(message.photo) && message.photo.length > 0) {
    fileId = message.photo[message.photo.length - 1].file_id;
  } else if (media.kind === 'video' && message.video) {
    fileId = message.video.file_id;
    mimeType = 'video/mp4';
  } else {
    await baleApi.sendMessage(chatId, `لطفاً فایل ${media.kind === 'image' ? 'تصویر' : 'ویدیو'} معتبر ارسال کنید:`, {
      reply_markup: cancelKeyboard(),
    });
    return;
  }

  try {
    const file = await baleApi.getFile(fileId);
    const buffer = await downloadFile(file.file_path);

    if (media.kind === 'image') {
      const result = await siteApi.uploadImage(vin, buffer.toString('base64'), mimeType);
      await baleApi.sendMessage(chatId, `✅ عکس «${media.label}» با موفقیت به خودرو ${vin} متصل و در سایت نمایش داده شد.${result.url ? `\n${result.url}` : ''}`);
    } else {
      // Videos stay in the bot's private storage and are never published to the site;
      // only a metadata record is registered so the admin panel can see it exists.
      fs.mkdirSync(path.join(config.storageDir, 'videos'), { recursive: true });
      const fileName = `${Date.now()}-${vin}.mp4`;
      fs.writeFileSync(path.join(config.storageDir, 'videos', fileName), buffer);
      let registered = true;
      try {
        await siteApi.registerVideo(vin, `bot-storage://videos/${fileName}`);
      } catch (err) {
        registered = false;
        console.error('Video metadata registration failed:', err.message);
      }
      await baleApi.sendMessage(
        chatId,
        `✅ ویدیو «${media.label}» دریافت و به‌صورت خصوصی در ربات ذخیره شد. 🛡️` +
          (registered ? '' : '\n(ثبت اطلاعات ویدیو در سامانه با خطا مواجه شد؛ فایل در ربات محفوظ است.)')
      );
    }
  } catch (err) {
    await baleApi.sendMessage(chatId, `خطا در پردازش فایل: ${err.message}. لطفاً دوباره تلاش کنید.`);
  }
  await showMainMenu(chatId);
}

async function startTracking(chatId) {
  await ask(chatId, 'track_vin', {}, 'لطفاً شماره شاسی (VIN) خودرو را برای رهگیری ارسال کنید:');
}

async function handleTrackingVin(chatId, text) {
  const car = await validateVinOrReply(chatId, text.trim());
  if (!car) return;
  if (car.bolUrl) {
    await baleApi.sendMessage(
      chatId,
      [`${bold('🔍 لینک رهگیری خودرو')} ${cleanMd(car.vin)}:`, `${config.appUrl}${car.bolUrl}`].join('\n')
    );
  } else {
    await baleApi.sendMessage(chatId, `خودرو ${cleanMd(car.vin)} (${cleanMd(car.name || car.model)}) یافت شد، اما هنوز بارنامه‌ای برای آن صادر نشده است.`);
  }
  await showMainMenu(chatId);
}

async function handleCallback(chatId, callbackData) {
  const state = getSession(chatId);
  if (callbackData === 'menu') {
    await showMainMenu(chatId);
  } else if (callbackData === 'cancel') {
    await cancelFlow(chatId);
  } else if (callbackData === 'help') {
    await showHelp(chatId);
  } else if (callbackData === 'form_start') {
    await startOwnerForm(chatId);
  } else if (callbackData === 'form_submit') {
    await submitOwnerForm(chatId);
  } else if (callbackData === 'media_start') {
    await startMedia(chatId);
  } else if (callbackData.startsWith('media_type:')) {
    await chooseMediaType(chatId, callbackData.slice('media_type:'.length));
  } else if (callbackData === 'track_start') {
    await startTracking(chatId);
  } else if (!state || state.step === 'menu') {
    await showMainMenu(chatId);
  }
}

export async function handleUpdate(update) {
  try {
    if (update.callback_query) {
      const { id, message, data } = update.callback_query;
      await baleApi.answerCallbackQuery(id);
      if (message?.chat?.id !== undefined) {
        await handleCallback(message.chat.id, data || '');
      }
      return;
    }

    const message = update.message;
    if (!message?.chat?.id) return;
    const chatId = message.chat.id;

    if (isRateLimited(chatId)) {
      await baleApi.sendMessage(chatId, 'تعداد پیام‌های شما بیش از حد مجاز است. لطفاً یک دقیقه دیگر دوباره تلاش کنید.');
      return;
    }

    const text = (message.text || '').trim();
    if (text === '/start' || text === '/menu') {
      await showMainMenu(chatId);
      return;
    }
    if (text === '/help') {
      await showHelp(chatId);
      return;
    }
    if (text === '/cancel') {
      await cancelFlow(chatId);
      return;
    }

    const state = getSession(chatId);
    if (!state || state.step === 'menu') {
      await showMainMenu(chatId);
      return;
    }

    if (state.step === 'form_vin' && text) {
      await handleFormVin(chatId, text);
    } else if (state.step.startsWith('form_') && text) {
      await handleOwnerFormStep(chatId, state, text);
    } else if (state.step.startsWith('media_vin:') && text) {
      await handleMediaVin(chatId, state, text);
    } else if (state.step.startsWith('media_file:')) {
      await handleMediaFile(chatId, state, message);
    } else if (state.step === 'track_vin' && text) {
      await handleTrackingVin(chatId, text);
    } else {
      await baleApi.sendMessage(chatId, 'برای بازگشت به منوی اصلی /start و برای انصراف /cancel را ارسال کنید.', {
        reply_markup: cancelKeyboard(),
      });
    }
  } catch (err) {
    console.error('Error handling update:', err);
  }
}
