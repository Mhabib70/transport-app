import React, { useState } from 'react';
import { MaterialIcon, SafeImage } from '../components/MaterialIcon';
import { Modal } from '../components/Modal';
import { UserAvatar } from '../components/UserAvatar';
import { PORSCHE_CAYENNE_IMAGE } from '../constants/assets';
import { useApp } from '../context/AppContext';
import { toPersianDigits } from '../utils/persian';

export function LoginScreen() {
  const {
    demoAccounts,
    loginWithCredentials,
    loginDemoCustomer,
    registerCustomer,
    acceptInvite,
    requestPasswordReset,
    navigate,
    theme,
    toggleTheme,
  } = useApp();

  const [mode, setMode] = useState<'login' | 'register' | 'invite'>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [showForgotModal, setShowForgotModal] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryError, setRecoveryError] = useState<string | null>(null);
  const [sendingReset, setSendingReset] = useState(false);

  const switchMode = (nextMode: 'login' | 'register' | 'invite') => {
    setMode(nextMode);
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!email.trim() || !email.includes('@')) {
      setFormError('لطفاً یک نشانی ایمیل معتبر وارد کنید.');
      return;
    }
    if (password.length < 6) {
      setFormError('رمز عبور باید حداقل ۶ کاراکتر باشد.');
      return;
    }
    if (mode === 'register' && !name.trim()) {
      setFormError('وارد کردن نام و نام خانوادگی برای ثبت‌نام الزامی است.');
      return;
    }
    if (mode === 'invite' && !inviteCode.trim()) {
      setFormError('لطفاً کد دعوت دریافت‌شده از مدیر را وارد کنید.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await loginWithCredentials(email, password);
      } else if (mode === 'invite') {
        await acceptInvite({
          email: email.trim(),
          inviteCode: inviteCode.trim(),
          newPassword: password,
        });
      } else {
        await registerCustomer({
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);
    if (!recoveryEmail.trim() || !recoveryEmail.includes('@')) {
      setRecoveryError('لطفاً ایمیل معتبر حساب خود را وارد کنید.');
      return;
    }
    setSendingReset(true);
    try {
      const ok = await requestPasswordReset(recoveryEmail.trim());
      if (ok) {
        setShowForgotModal(false);
        setRecoveryEmail('');
      }
    } finally {
      setSendingReset(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col justify-center px-page-margin md:px-gutter-xl py-gutter-xl relative overflow-hidden">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'تغییر به حالت روشن' : 'تغییر به حالت تیره'}
        className="fixed top-4 left-4 z-30 inline-flex items-center gap-gutter-xs rounded-full bg-surface-card border border-line card-elevated px-gutter-md py-gutter-xs font-label text-label-sm text-brand hover:border-accent transition-colors whitespace-nowrap"
      >
        <MaterialIcon name={theme === 'dark' ? 'light_mode' : 'dark_mode'} className="text-title-md" />
        <span>{theme === 'dark' ? 'حالت روشن' : 'حالت تیره'}</span>
      </button>

      <div className="relative z-10 w-full max-w-md lg:max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl lg:gap-12 items-center pt-10 lg:pt-0">
        {/* Desktop Brand Showcase Column / Mobile Compact Brand Header */}
        <header className="lg:col-span-6 flex flex-col items-center lg:items-start text-center lg:text-right gap-gutter-md lg:gap-gutter-lg">
          <div className="flex items-center gap-gutter-md">
            <span className="w-12 h-12 lg:w-14 lg:h-14 rounded-full bg-surface-card border border-accent card-elevated inline-flex items-center justify-center text-brand shrink-0">
              <MaterialIcon name="directions_car" className="text-headline-md" />
            </span>
            <span className="font-headline text-title-lg lg:text-headline-md text-brand">
              سامانه هوشمند رهگیری واردات خودرو
            </span>
          </div>

          <h2 className="hidden lg:block font-headline text-display-lg text-ink leading-tight text-balance">
            نظارت دقیق بر واردات خودرو از دبی تا ترخیص و تحویل نهایی
          </h2>
          <p className="hidden lg:block font-body text-body-lg text-ink-muted max-w-xl">
            مشاهده لحظه‌ای موقعیت محموله، وضعیت مسیر سبز و زرد گمرک، مدارک بارنامه بین‌المللی و اطلاع‌رسانی خودکار در یک پورتال یکپارچه وب و موبایل.
          </p>

          {/* Studio Automotive Preview & Corridor Visual (Desktop) */}
          <div className="hidden lg:block w-full rounded-lg overflow-hidden border border-line bg-surface-card card-elevated relative h-48">
            <SafeImage
              src={PORSCHE_CAYENNE_IMAGE}
              alt="نمای خودرو وارداتی در شوروم دبی"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent flex flex-col justify-end p-gutter-lg text-white">
              <div className="flex items-center justify-between gap-gutter-md">
                <div className="flex flex-col">
                  <span className="font-label text-label-sm text-white/75">مسیر لجستیک فعال</span>
                  <span className="font-title text-title-md">دبی (جبل‌علی) ← بندر شهید رجایی ← تهران</span>
                </div>
                <span className="font-label text-label-sm text-[#EAC169] tabular-nums shrink-0">
                  ۶ ایستگاه کنترلی
                </span>
              </div>
            </div>
          </div>

          <div className="hidden lg:grid grid-cols-3 gap-gutter-md w-full">
            <div className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-headline text-title-lg text-brand tabular-nums">۶ مرحله</span>
              <span className="font-label text-label-sm text-ink-muted">رهگیری گام‌به‌گام</span>
            </div>
            <div className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-headline text-title-lg text-success tabular-nums">گمرک EPL</span>
              <span className="font-label text-label-sm text-ink-muted">استعلام وضعیت کوتاژ</span>
            </div>
            <div className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-headline text-title-lg text-warning tabular-nums">آنی</span>
              <span className="font-label text-label-sm text-ink-muted">اعلان بله و پیامک</span>
            </div>
          </div>
        </header>

        {/* Login / Register / Invite Card */}
        <main className="lg:col-span-6 w-full max-w-md mx-auto lg:max-w-none">
          <section className="rounded-xl bg-surface-card border border-line card-elevated p-gutter-xl flex flex-col gap-gutter-lg">
            <div className="flex flex-col gap-gutter-xs text-center">
              <h1 className="font-headline text-headline-md text-ink text-balance">
                {mode === 'login'
                  ? 'ورود به سامانه'
                  : mode === 'invite'
                    ? 'فعال‌سازی حساب با کد دعوت'
                    : 'ثبت‌نام مشتری جدید'}
              </h1>
              <p className="font-body text-body-md text-ink-muted">
                پیگیری لحظه‌ای واردات خودرو از دبی به ایران
              </p>
            </div>

            <div className="grid grid-cols-3 gap-gutter-xs p-1 rounded-full bg-surface-subtle border border-line">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`rounded-full py-gutter-xs px-gutter-sm font-label text-label-sm transition-colors whitespace-nowrap ${
                  mode === 'login'
                    ? 'bg-cta text-on-cta'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                ورود به حساب
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`rounded-full py-gutter-xs px-gutter-sm font-label text-label-sm transition-colors whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-cta text-on-cta'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                ثبت‌نام جدید
              </button>
              <button
                type="button"
                onClick={() => switchMode('invite')}
                className={`rounded-full py-gutter-xs px-gutter-sm font-label text-label-sm transition-colors whitespace-nowrap ${
                  mode === 'invite'
                    ? 'bg-cta text-on-cta'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                کد دعوت
              </button>
            </div>

            <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-gutter-md">
              {formError && (
                <div
                  role="alert"
                  className="rounded-md bg-danger/12 border border-danger/40 px-gutter-md py-gutter-xs font-label text-label-sm text-danger flex items-center gap-gutter-xs"
                >
                  <MaterialIcon name="error_outline" className="text-title-md shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {mode === 'invite' && (
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-ink-muted">
                    کد دعوت یک‌بارمصرف *
                  </span>
                  <div className="relative flex items-center">
                    <MaterialIcon
                      name="vpn_key"
                      className="absolute right-3 text-ink-muted text-title-md"
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                      placeholder="A1B2C3D4E5F6"
                      required
                      className="w-full rounded-md bg-surface-subtle border border-line pr-10 pl-gutter-lg py-gutter-md font-body text-body-md text-ink text-left tabular-nums placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                    />
                  </div>
                </label>
              )}

              {mode === 'register' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-ink-muted">
                      نام و نام خانوادگی *
                    </span>
                    <div className="relative flex items-center">
                      <MaterialIcon
                        name="person"
                        className="absolute right-3 text-ink-muted text-title-md"
                      />
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="مثلاً: رضا کریمی"
                        required
                        className="w-full rounded-md bg-surface-subtle border border-line pr-10 pl-gutter-lg py-gutter-md font-body text-body-md text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                      />
                    </div>
                  </label>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-ink-muted">شماره موبایل</span>
                    <div className="relative flex items-center">
                      <MaterialIcon
                        name="call"
                        className="absolute right-3 text-ink-muted text-title-md"
                      />
                      <input
                        type="tel"
                        dir="ltr"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="09120000000"
                        className="w-full rounded-md bg-surface-subtle border border-line pr-10 pl-gutter-lg py-gutter-md font-body text-body-md text-ink text-left tabular-nums placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                      />
                    </div>
                  </label>
                </div>
              )}

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-ink-muted">ایمیل *</span>
                <div className="relative flex items-center">
                  <MaterialIcon
                    name="mail"
                    className="absolute right-3 text-ink-muted text-title-md"
                  />
                  <input
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    required
                    className="w-full rounded-md bg-surface-subtle border border-line pr-10 pl-gutter-lg py-gutter-md font-body text-body-md text-ink text-left placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                  />
                </div>
              </label>

              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-ink-muted">
                  {mode === 'invite' ? 'رمز عبور جدید (حداقل ۶ کاراکتر) *' : 'رمز عبور *'}
                </span>
                <div className="relative flex items-center">
                  <MaterialIcon
                    name="lock"
                    className="absolute right-3 text-ink-muted text-title-md"
                  />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    minLength={6}
                    className="w-full rounded-md bg-surface-subtle border border-line pr-10 pl-10 py-gutter-md font-body text-body-md text-ink text-left placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'مخفی کردن رمز عبور' : 'نمایش رمز عبور'}
                    className="absolute left-3 text-ink-muted hover:text-ink transition-colors"
                  >
                    <MaterialIcon
                      name={showPassword ? 'visibility_off' : 'visibility'}
                      className="text-title-md"
                    />
                  </button>
                </div>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full mt-gutter-xs inline-flex items-center justify-center rounded-full bg-cta text-on-cta py-gutter-md px-gutter-xl font-label text-label-lg transition-opacity duration-state-change hover:opacity-90 disabled:opacity-60"
              >
                <span>
                  {submitting
                    ? 'در حال پردازش...'
                    : mode === 'login'
                      ? 'ورود به حساب'
                      : mode === 'invite'
                        ? 'تنظیم رمز و فعال‌سازی حساب'
                        : 'تکمیل ثبت‌نام و ورود'}
                </span>
              </button>
            </form>

            {/* Divider */}
            <div className="flex items-center gap-gutter-md">
              <span className="flex-1 h-px bg-line" />
              <span className="font-label text-label-sm text-ink-muted">دسترسی سریع</span>
              <span className="flex-1 h-px bg-line" />
            </div>

            {/* Test Customer Cards + Admin Shortcut */}
            <div className="flex flex-col gap-gutter-sm">
              {demoAccounts.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-xs">
                  {demoAccounts.slice(0, 4).map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => void loginDemoCustomer(acc.email)}
                      className="flex items-center gap-gutter-sm rounded-lg bg-surface-subtle border border-line px-gutter-md py-gutter-sm text-right hover:border-accent transition-colors"
                    >
                      <UserAvatar src={acc.avatarUrl} name={acc.name} size="sm" />
                      <div className="flex flex-col min-w-0">
                        <span className="font-label text-label-sm text-ink truncate">
                          {acc.name}
                        </span>
                        <span className="font-label text-label-sm text-brand tabular-nums">
                          {toPersianDigits(acc.ordersCount)} سفارش · ورود تستی
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void loginDemoCustomer()}
                  className="inline-flex items-center justify-center gap-gutter-xs rounded-full bg-surface-subtle border border-line text-ink py-gutter-sm px-gutter-md font-label text-label-sm transition-colors hover:border-accent whitespace-nowrap"
                >
                  <MaterialIcon name="account_circle" className="text-title-md text-brand shrink-0" />
                  <span>ورود نمونه مشتری</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => navigate('admin-dashboard')}
                className="w-full inline-flex items-center justify-center gap-gutter-xs rounded-full bg-surface-subtle border border-line text-brand py-gutter-sm px-gutter-md font-label text-label-sm transition-colors hover:border-accent whitespace-nowrap"
              >
                <MaterialIcon name="admin_panel_settings" className="text-title-md shrink-0" />
                <span>ورود مدیر سامانه</span>
              </button>
            </div>

            <div className="flex flex-col items-center gap-gutter-xs text-center pt-gutter-xs">
              <button
                type="button"
                onClick={() => {
                  setRecoveryEmail(email);
                  setRecoveryError(null);
                  setShowForgotModal(true);
                }}
                className="font-label text-label-sm text-brand hover:underline"
              >
                رمز عبور را فراموش کرده‌اید؟
              </button>
              <p className="font-label text-label-sm text-ink-muted">
                در صورت دعوت توسط کارشناس، از تب «کد دعوت» حساب خود را فعال کنید.
              </p>
            </div>
          </section>
        </main>
      </div>

      <Modal
        open={showForgotModal}
        onClose={() => setShowForgotModal(false)}
        title="بازیابی رمز عبور"
        subtitle="ثبت درخواست در پشتیبانی"
        icon="lock_reset"
        disableClose={sendingReset}
      >
        <form onSubmit={handleForgotSubmit} noValidate className="flex flex-col gap-gutter-md">
          <p className="font-body text-body-md text-ink-muted">
            نشانی ایمیل ثبت‌شده خود را وارد کنید تا درخواست بازیابی رمز برای پشتیبانی ارسال شود.
          </p>
          {recoveryError && (
            <div
              role="alert"
              className="rounded-md bg-danger/12 border border-danger/40 px-gutter-md py-gutter-xs font-label text-label-sm text-danger"
            >
              {recoveryError}
            </div>
          )}
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">ایمیل حساب کاربری *</span>
            <input
              type="email"
              dir="ltr"
              value={recoveryEmail}
              onChange={(e) => setRecoveryEmail(e.target.value)}
              placeholder="name@example.com"
              required
              autoFocus
              className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink text-left focus:border-accent focus:outline-none"
            />
          </label>
          <div className="flex items-center gap-gutter-sm pt-gutter-xs">
            <button
              type="submit"
              disabled={sendingReset}
              className="flex-1 rounded-full bg-cta text-on-cta py-gutter-sm px-gutter-lg font-label text-label-sm hover:opacity-90 transition-opacity disabled:opacity-60 whitespace-nowrap"
            >
              {sendingReset ? 'در حال ثبت...' : 'ثبت درخواست'}
            </button>
            <button
              type="button"
              disabled={sendingReset}
              onClick={() => setShowForgotModal(false)}
              className="rounded-full bg-surface-elevated border border-line text-ink py-gutter-sm px-gutter-lg font-label text-label-sm hover:border-accent transition-colors whitespace-nowrap"
            >
              انصراف
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
