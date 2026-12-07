import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Modal } from './Modal';

export function AdminAuthModal() {
  const { showAdminAuthModal, closeAdminAuthModal, authStatus, claimOrLoginAdmin } = useApp();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isFirstRunSetup = !authStatus.hasEnvAdminCode && !authStatus.adminClaimed;

  const handleClose = () => {
    setError(null);
    setPassword('');
    setConfirmPassword('');
    closeAdminAuthModal();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 6) {
      setError('رمز عبور باید حداقل ۶ کاراکتر باشد.');
      return;
    }
    if (isFirstRunSetup && password !== confirmPassword) {
      setError('رمز عبور و تکرار آن یکسان نیستند.');
      return;
    }
    setSubmitting(true);
    try {
      await claimOrLoginAdmin(password);
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'احراز هویت ناموفق بود.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={showAdminAuthModal}
      onClose={handleClose}
      title={isFirstRunSetup ? 'تنظیم اولیه رمز مدیر' : 'ورود به پنل مدیریت'}
      subtitle={isFirstRunSetup ? 'پیکربندی امنیتی اولیه' : 'احراز هویت مدیر سیستم'}
      icon="admin_panel_settings"
      accentBorder
      disableClose={submitting}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
        <p className="font-body text-body-md text-ink-muted">
          {authStatus.hasEnvAdminCode
            ? 'کد دسترسی مدیر تنظیم‌شده در سرور را وارد کنید.'
            : isFirstRunSetup
              ? 'برای اولین ورود، یک رمز عبور مدیریتی (حداقل ۶ کاراکتر) انتخاب کنید تا روی سرور ذخیره شود.'
              : 'برای دسترسی به پنل مدیریت، رمز عبور مدیر سامانه را وارد کنید.'}
        </p>

        {error && (
          <div
            role="alert"
            className="rounded-md bg-danger/12 border border-danger/40 px-gutter-md py-gutter-xs font-label text-label-sm text-danger"
          >
            {error}
          </div>
        )}

        <label className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-ink-muted">
            {isFirstRunSetup ? 'رمز عبور جدید مدیر *' : 'رمز عبور یا کد دسترسی *'}
          </span>
          <input
            type="password"
            dir="ltr"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
            autoFocus
            className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink text-left focus:border-accent focus:outline-none"
          />
        </label>

        {isFirstRunSetup && (
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">تکرار رمز عبور مدیر *</span>
            <input
              type="password"
              dir="ltr"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              required
              className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink text-left focus:border-accent focus:outline-none"
            />
          </label>
        )}

        <div className="flex items-center gap-gutter-sm pt-gutter-xs">
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 rounded-full bg-cta text-on-cta py-gutter-sm px-gutter-lg font-label text-label-sm hover:opacity-90 transition-opacity disabled:opacity-60 whitespace-nowrap"
          >
            {submitting
              ? 'در حال بررسی...'
              : isFirstRunSetup
                ? 'ثبت رمز و ورود'
                : 'ورود به مدیریت'}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleClose}
            className="rounded-full bg-surface-elevated border border-line text-ink py-gutter-sm px-gutter-lg font-label text-label-sm hover:border-accent transition-colors whitespace-nowrap"
          >
            انصراف
          </button>
        </div>
      </form>
    </Modal>
  );
}
