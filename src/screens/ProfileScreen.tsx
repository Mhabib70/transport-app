import React, { useState } from 'react';
import { MaterialIcon } from '../components/MaterialIcon';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { UserAvatar } from '../components/UserAvatar';
import { AVATAR_PRESETS } from '../constants/assets';
import { useApp } from '../context/AppContext';
import { toPersianDigits } from '../utils/persian';

export function ProfileScreen() {
  const {
    authUser,
    currentUserName,
    currentUserEmail,
    currentUserPhone,
    orders,
    baleConnected,
    isMutating,
    demoAccounts,
    loginDemoCustomer,
    toggleBaleConnection,
    updateProfileAvatar,
    changePassword,
    logout,
    goBack,
    navigate,
    switchPortalRole,
    theme,
    toggleTheme,
  } = useApp();

  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passError, setPassError] = useState<string | null>(null);
  const [savingPass, setSavingPass] = useState(false);

  const activeCount = orders.filter((o) => o.currentStage < 6).length;
  const totalDocs = orders.reduce((acc, o) => acc + o.documents.length, 0);
  const expectedDocs = Math.max(1, orders.length * 2);
  const docsPct = orders.length > 0 ? Math.min(100, Math.round((totalDocs / expectedDocs) * 100)) : 0;

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    if (newPass.length < 6 || newPass !== confirmPass) {
      setPassError('رمز عبور باید حداقل ۶ کاراکتر و با تکرار آن یکسان باشد.');
      return;
    }
    setSavingPass(true);
    try {
      const ok = await changePassword(newPass);
      if (ok) {
        setShowPasswordModal(false);
        setNewPass('');
        setConfirmPass('');
      }
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col justify-between pb-24 lg:pb-10">
      <PageHeader
        title="پروفایل کاربری"
        kicker="تنظیمات حساب و ارتباطات"
        onBack={goBack}
        showThemeToggle
        actions={
          <button
            type="button"
            onClick={() => navigate('support')}
            aria-label="پشتیبانی"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-card border border-line text-ink hover:border-accent transition-colors"
          >
            <MaterialIcon name="support_agent" className="text-title-md" />
          </button>
        }
      />

      <main className="px-page-margin lg:px-0 grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg flex-1 items-start">
        <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
          {/* User Info & Portrait Picker Card */}
          <section className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center gap-gutter-md">
              <UserAvatar src={authUser?.avatarUrl} name={currentUserName} size="xl" />
              <div className="flex flex-col gap-gutter-xs min-w-0">
                <div className="flex items-center gap-gutter-xs flex-wrap">
                  <h2 className="font-title text-title-md text-ink">{currentUserName}</h2>
                  {authUser?.roleLabel && (
                    <span className="font-label text-label-sm text-brand">
                      · {authUser.roleLabel}
                    </span>
                  )}
                </div>
                <span className="bidi-ltr font-label text-label-sm text-ink-muted text-right truncate">
                  {currentUserEmail}
                </span>
                <span className="bidi-ltr font-label text-label-sm text-ink-muted tabular-nums text-right">
                  {currentUserPhone || 'شماره تماس ثبت نشده'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-line flex-wrap">
              <span className="font-label text-label-sm text-ink-muted">انتخاب تصویر پروفایل:</span>
              <div className="flex items-center gap-gutter-xs">
                {AVATAR_PRESETS.map((preset) => {
                  const selected = authUser?.avatarUrl === preset.url;
                  return (
                    <button
                      key={preset.url}
                      type="button"
                      disabled={isMutating}
                      onClick={() => void updateProfileAvatar(preset.url)}
                      aria-label={preset.label}
                      className={`rounded-full p-0.5 border-2 transition-colors ${
                        selected ? 'border-accent' : 'border-transparent hover:border-line-strong'
                      }`}
                    >
                      <UserAvatar src={preset.url} name={preset.label} size="sm" />
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Account Activity Stats */}
          <section className="grid grid-cols-3 gap-gutter-sm text-center">
            <div className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-headline text-title-lg text-brand tabular-nums">
                {toPersianDigits(orders.length)}
              </span>
              <span className="font-label text-label-sm text-ink-muted">کل سفارش‌ها</span>
            </div>
            <div className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-headline text-title-lg text-warning tabular-nums">
                {toPersianDigits(activeCount)}
              </span>
              <span className="font-label text-label-sm text-ink-muted">در جریان</span>
            </div>
            <div className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-headline text-title-lg text-success tabular-nums">
                {toPersianDigits(docsPct)}٪
              </span>
              <span className="font-label text-label-sm text-ink-muted">تکمیل مدارک</span>
            </div>
          </section>

          {/* Change Password & Logout */}
          <section className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-md text-ink">امنیت حساب</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  setPassError(null);
                  setShowPasswordModal(true);
                }}
                className="w-full rounded-full bg-cta text-on-cta py-gutter-md px-gutter-xl font-label text-label-lg transition-opacity hover:opacity-90 whitespace-nowrap"
              >
                <span>تغییر رمز عبور</span>
              </button>
              <button
                type="button"
                onClick={() => void logout()}
                className="w-full inline-flex items-center justify-center rounded-full bg-danger text-on-danger py-gutter-md px-gutter-xl font-label text-label-lg transition-opacity hover:opacity-90 whitespace-nowrap"
              >
                <span>خروج از حساب</span>
              </button>
            </div>
          </section>
        </div>

        <div className="lg:col-span-6 flex flex-col gap-gutter-lg">
          {/* Bale Bot Integration */}
          <section className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-title text-title-md text-ink">اتصال به ربات بله</h2>
                <span className="font-label text-label-sm text-ink-muted">
                  دریافت آنی وضعیت ترخیص و حمل در پیام‌رسان بله
                </span>
              </div>
              <span
                className={`font-label text-label-sm shrink-0 whitespace-nowrap ${
                  baleConnected ? 'text-success' : 'text-warning'
                }`}
              >
                {baleConnected ? 'متصل' : 'غیرفعال'}
              </span>
            </div>
            <button
              type="button"
              disabled={isMutating}
              onClick={() => void toggleBaleConnection()}
              className="w-full rounded-full bg-surface-subtle border border-line text-ink py-gutter-sm px-gutter-lg font-label text-label-lg hover:border-accent transition-colors duration-state-change disabled:opacity-60"
            >
              <span>
                {isMutating
                  ? 'در حال به‌روزرسانی...'
                  : baleConnected
                    ? 'قطع اتصال ربات بله'
                    : 'فعال‌سازی اتصال ربات بله'}
              </span>
            </button>
          </section>

          {/* Quick Test Customer Switcher */}
          {demoAccounts.length > 1 && (
            <section className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex flex-col gap-gutter-sm">
              <h2 className="font-title text-title-md text-ink">تغییر سریع مشتری آزمایشی</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-xs">
                {demoAccounts.map((acc) => {
                  const isCurrent = acc.email.toLowerCase() === currentUserEmail.toLowerCase();
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      disabled={isMutating || isCurrent}
                      onClick={() => void loginDemoCustomer(acc.email)}
                      className={`flex items-center gap-gutter-sm p-gutter-sm rounded-md border text-right transition-colors ${
                        isCurrent
                          ? 'bg-surface-subtle border-accent'
                          : 'bg-surface-subtle/50 border-line hover:border-accent'
                      }`}
                    >
                      <UserAvatar src={acc.avatarUrl} name={acc.name} size="sm" />
                      <div className="flex flex-col min-w-0">
                        <span className="font-label text-label-sm text-ink truncate">
                          {acc.name}
                        </span>
                        <span className="font-label text-label-sm text-ink-muted tabular-nums">
                          {toPersianDigits(acc.ordersCount)} سفارش
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Quick Links */}
          <section className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex flex-col gap-gutter-sm">
            <button
              type="button"
              onClick={() => navigate('support')}
              className="w-full flex items-center justify-between py-gutter-xs border-b border-line text-right"
            >
              <span className="font-body text-body-md text-ink">
                پشتیبانی مشتریان و ارسال تیکت
              </span>
              <MaterialIcon name="arrow_back" className="text-body-md text-ink-muted" />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="w-full flex items-center justify-between py-gutter-xs border-b border-line text-right"
            >
              <span className="font-body text-body-md text-ink">
                تم ظاهری سامانه ({theme === 'dark' ? 'حالت تیره' : 'حالت روشن'})
              </span>
              <MaterialIcon
                name={theme === 'dark' ? 'light_mode' : 'dark_mode'}
                className="text-title-md text-brand"
              />
            </button>
            <button
              type="button"
              onClick={() => switchPortalRole('admin')}
              className="w-full flex items-center justify-between py-gutter-xs text-right"
            >
              <span className="font-body text-body-md text-brand">ورود به پنل مدیریت عملیات</span>
              <MaterialIcon name="admin_panel_settings" className="text-title-md text-brand" />
            </button>
          </section>
        </div>
      </main>

      <Modal
        open={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
        title="تغییر رمز عبور"
        subtitle="حداقل ۶ کاراکتر"
        icon="key"
        disableClose={savingPass}
      >
        <form onSubmit={handlePasswordChange} noValidate className="flex flex-col gap-gutter-md">
          {passError && (
            <div
              role="alert"
              className="rounded-md bg-danger/12 border border-danger/40 px-gutter-md py-gutter-xs font-label text-label-sm text-danger"
            >
              {passError}
            </div>
          )}
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">رمز عبور جدید *</span>
            <input
              type="password"
              dir="ltr"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              placeholder="••••••••"
              required
              autoFocus
              className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink text-left focus:border-accent focus:outline-none"
            />
          </label>
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">تکرار رمز عبور جدید *</span>
            <input
              type="password"
              dir="ltr"
              value={confirmPass}
              onChange={(e) => setConfirmPass(e.target.value)}
              placeholder="••••••••"
              required
              className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink text-left focus:border-accent focus:outline-none"
            />
          </label>
          <div className="flex items-center gap-gutter-sm pt-gutter-xs">
            <button
              type="submit"
              disabled={savingPass}
              className="flex-1 rounded-full bg-cta text-on-cta py-gutter-sm px-gutter-lg font-label text-label-sm hover:opacity-90 transition-opacity disabled:opacity-60 whitespace-nowrap"
            >
              {savingPass ? 'در حال ذخیره...' : 'ذخیره رمز جدید'}
            </button>
            <button
              type="button"
              disabled={savingPass}
              onClick={() => setShowPasswordModal(false)}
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
