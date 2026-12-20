# ربات بله سامانه حمل خودرو

ربات بله برای سامانه مدیریت حمل خودرو (دبی ← لنگه ← انزلی). بدون هیچ dependency، فقط **Node.js ≥ 22**.

## قابلیت‌ها

- 📋 **فرم ترخیص مالک:** مالک با شماره شاسی وارد می‌شود، فرم را گام‌به‌گام پر می‌کند و اطلاعات به پنل ادمین سایت ارسال می‌شود.
- 📷📹 **رسانه عملیات:** کاربران لنگه/انزلی عکس بارگیری/تخلیه را ارسال می‌کنند ← عکس به سایت منتقل و در صفحه خودرو نمایش داده می‌شود. ویدیوها فقط به‌صورت خصوصی در ربات ذخیره می‌شوند.
- 🔍 **رهگیری:** ارسال لینک یکتای بارنامه خودرو به مالک.

## اجرای هم‌زمان با سایت (حالت embedded — پیش‌فرض فعال)

از نسخه فعلی، `server.ts` اگر متغیر محیطی `BALE_BOT_TOKEN` تنظیم شده باشد، ربات را به‌صورت
**فرآیند فرزند (child process) خودِ سرور سایت** اجرا می‌کند؛ یعنی سایت و ربات روی یک سرور و یک
`start` بالا می‌آیند و نیازی به هاست جداگانه نیست:

- اگر ربات به هر دلیلی خاموش شود، سرور سایت تا ۱۰ ثانیه بعد آن را دوباره اجرا می‌کند.
- با `BOT_EMBED=false` می‌توانید این حالت را خاموش کنید (مثلاً وقتی ربات جداگانه روی Render/VPS اجرا می‌شود).
- پورت سلامت ربات با `BOT_HEALTH_PORT` (پیش‌فرض `3001`) از پورت سایت جدا می‌ماند.
- وضعیت ربات روی سرور سایت از این مسیر با توکن ربات قابل بررسی است:

```bash
curl -H "x-bot-token: $BOT_API_TOKEN" https://<site-domain>/api/bot/status
# {"ok":true,"bot":{"ok":true,"mode":"polling"}}
```

## نصب یک‌کلیک از گیت‌هاب روی Render (پیشنهاد برای موبایل)

فایل `render.yaml` در همین پوشه آماده است:

1. در مرورگر موبایل وارد [render.com](https://render.com) شوید و حساب بسازید (با GitHub لاگین کنید).
2. **New → Blueprint** را بزنید و repository `Mhabib70/transport-app` را متصل کنید.
3. Render فایل `bale-bot/render.yaml` را می‌خواند و سرویس `bale-transport-bot` را می‌سازد.
4. در داشبورد همان سرویس، سه متغیر محیطی را پر کنید (مخفی، قابل مشاهده از موبایل):
   - `BALE_BOT_TOKEN` = توکن BotFather بله
   - `BOT_API_TOKEN` = همان مقدار `BOT_API_TOKEN` سایت
   - `APP_URL` = آدرس عمومی سایت
5. **Save** — ربات با وب‌هوک به‌صورت خودکار در Bale ثبت می‌شود.

> توکن‌ها فقط در داشبورد هاست ذخیره می‌شوند و هرگز در repo یا چت جابه‌جا نمی‌شوند.
> اگر ترجیح می‌دهید توکن‌ها روی خود گیت‌هاب بمانند: از موبایل به
> `Settings → Secrets and variables → Actions` بروید و secret بسازید
> (فقط در GitHub Actions قابل استفاده است، نه اجرای مستقیم ربات).

## اجرا روی سرور شخصی (VPS)

```bash
# 1) کد را از گیت‌هاب بگیرید
sudo mkdir -p /opt && cd /opt
sudo git clone https://github.com/Mhabib70/transport-app.git transport-app
cd /opt/transport-app/bale-bot

# 2) متغیرهای محیطی را روی سرور بسازید (توکن‌ها فقط روی همین سرور می‌مانند)
cp .env.example .env
nano .env   # BALE_BOT_TOKEN، BOT_API_TOKEN و APP_URL را پر کنید

# 3) اجرا
npm install
npm start
```

حالت پیش‌فرض `polling` است و برای سرور شخصی نیازی به وب‌هوک نیست.

### اجرا به‌صورت سرویس (استارت خودکار پس از ریست)

```bash
sudo cp bale-bot.service /etc/systemd/system/
# در فایل، WorkingDirectory و User را مطابق سرور خود اصلاح کنید
sudo systemctl daemon-reload
sudo systemctl enable --now bale-bot
sudo systemctl status bale-bot   # بررسی وضعیت
journalctl -u bale-bot -f        # مشاهده لاگ زنده
```

> `BOT_API_TOKEN` ربات باید **exact همان مقدار** `BOT_API_TOKEN` در `.env` سایت باشد،
> و `APP_URL` باید آدرس عمومی و در دسترس سایت باشد تا ربات بتواند با API سایت حرف بزند.

## اجرای محلی (توسعه‌دهنده)

```bash
cd bale-bot
cp .env.example .env   # مقادیر را پر کنید
node --env-file=.env index.js
```

## وب‌هوک (production)

```env
BOT_MODE=webhook
WEBHOOK_URL=https://bot-host.example.com
PORT=3001
```

## سلامت سرویس (Health)

در هر دو حالت `polling` و `webhook` یک endpoint سلامت روی پورت ربات فعال است:

```bash
curl http://127.0.0.1:3001/health
# {"ok":true,"mode":"polling"}
```

## تست

```bash
npm test
```

تست‌ها با سرورهای mock Bale و سایت اجرا می‌شوند و نیازی به توکن واقعی ندارند.
پوشش تست‌ها: فرم گام‌به‌گام مالک، ماسک‌شدن کد ملی/موبایل، اعتبارسنجی فرمت VIN،
rate limit پیام‌ها، آپلود عکس به سایت، و ماندن ویدیو فقط در فضای خصوصی ربات
(فقط متادیتای ویدیو با `kind: "video"` در سایت ثبت می‌شود و هیچ‌وقت نمایش داده نمی‌شود).

## endpointهای سایت مورد نیاز ربات

| Endpoint | توضیح |
| :--- | :--- |
| `GET /api/bot/status` | بررسی سلامت ربات embedded (توکن لازم است) |
| `POST /api/bot/validate-vin` | استعلام existence خودرو + لینک بارنامه |
| `POST /api/bot/owner-form` | ثبت فرم ترخیص مالک |
| `POST /api/bot/media` | دریافت عکس base64 و ذخیره در سایت |
| `GET /api/public/media/:file` | نمایش عمومی عکس‌های ربات |

همه endpointهای `/api/bot/*` با هدر `x-bot-token` احراز هویت می‌شوند
(در صورت خالی بودن `BOT_API_TOKEN` در سایت، احراز هویت غیرفعال است — برای تولید حتماً مقدار بدهید).
