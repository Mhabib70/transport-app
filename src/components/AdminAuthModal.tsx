import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Modal } from './Modal';

export function AdminAuthModal() {
  const { showAdminAuthModal, closeAdminAuthModal, authStatus, claimOrLoginAdmin, t } = useApp();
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
      setError(t.adminAuth.errPasswordLength);
      return;
    }
    if (isFirstRunSetup && password !== confirmPassword) {
      setError(t.adminAuth.errPasswordMismatch);
      return;
    }
    setSubmitting(true);
    try {
      await claimOrLoginAdmin(password);
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : t.adminAuth.errAuthFailed);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={showAdminAuthModal}
      onClose={handleClose}
      title={isFirstRunSetup ? t.adminAuth.setupTitle : t.adminAuth.loginTitle}
      subtitle={isFirstRunSetup ? t.adminAuth.setupSubtitle : t.adminAuth.loginSubtitle}
      icon="admin_panel_settings"
      accentBorder
      disableClose={submitting}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
        <p className="font-body text-body-md text-ink-muted">
          {authStatus.hasEnvAdminCode
            ? t.adminAuth.envCodePrompt
            : isFirstRunSetup
              ? t.adminAuth.firstRunPrompt
              : t.adminAuth.loginPrompt}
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
            {isFirstRunSetup ? t.adminAuth.newPassLabel : t.adminAuth.passOrCodeLabel}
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
            <span className="font-label text-label-sm text-ink-muted">
              {t.adminAuth.confirmPassLabel}
            </span>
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
              ? t.common.checking
              : isFirstRunSetup
                ? t.adminAuth.submitSetup
                : t.adminAuth.submitLogin}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={handleClose}
            className="rounded-full bg-surface-elevated border border-line text-ink py-gutter-sm px-gutter-lg font-label text-label-sm hover:border-accent transition-colors whitespace-nowrap"
          >
            {t.common.cancel}
          </button>
        </div>
      </form>
    </Modal>
  );
}

