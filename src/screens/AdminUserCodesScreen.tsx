import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { MaterialIcon } from '../components/MaterialIcon';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import type { UserCode, UserRole } from '../types';

const EDITABLE_ROLES: UserRole[] = [
  'manager',
  'dubai_agent',
  'lenghe_user',
  'anzali_user',
  'sales',
  'transport_operator',
  'customer',
];

const ROLE_LABELS_FA: Record<UserRole, string> = {
  customer: 'مشتری',
  admin: 'مدیر اصلی',
  sales: 'کارشناس فروش',
  dubai_agent: 'کاربر دبی',
  transport_operator: 'اپراتور حمل',
  manager: 'عضو مدیریتی (تأییدکننده)',
  lenghe_user: 'کاربر لنگه',
  anzali_user: 'کاربر انزلی',
};

export function AdminUserCodesScreen() {
  const { goBack, showToast } = useApp();
  const [codes, setCodes] = useState<UserCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('lenghe_user');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ codes: UserCode[] }>('/api/transport/user-codes');
      setCodes(res.codes);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در دریافت کدها', 'danger');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const patch = async (id: string, body: Record<string, unknown>, message: string) => {
    setBusy(true);
    try {
      await apiFetch(`/api/transport/user-codes/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
      showToast(message);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!name.trim() || !email.trim() || !password) {
      setFormError('نام، نام کاربری و رمز عبور الزامی است.');
      return;
    }
    if (password.length < 6) {
      setFormError('رمز عبور باید حداقل ۶ کاراکتر باشد.');
      return;
    }
    setBusy(true);
    try {
      await apiFetch('/api/transport/user-codes', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password, role }),
      });
      showToast('کد کاربری جدید ساخته شد');
      setName('');
      setEmail('');
      setPassword('');
      setShowModal(false);
      await load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'خطا در ساخت کد');
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full rounded-md bg-surface-subtle border border-line text-ink px-gutter-md py-2 font-label text-label-sm focus:outline-none focus:border-accent';

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col pb-24 lg:pb-10">
      <PageHeader
        title="کدهای کاربری"
        kicker="ساخت، غیرفعال‌سازی و تغییر نقش کدها"
        onBack={goBack}
        actions={
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex items-center justify-center h-10 px-gutter-md rounded-full bg-cta text-on-cta hover:opacity-90 transition-opacity whitespace-nowrap"
          >
            <MaterialIcon name="person_add" className="text-title-md" />
            <span className="font-label text-label-sm ms-1">کد جدید</span>
          </button>
        }
      />

      <div className="px-page-margin lg:px-0 flex flex-col gap-gutter-sm">
        {loading ? (
          <div className="py-gutter-xl text-center text-ink-muted font-label text-label-sm">در حال بارگذاری...</div>
        ) : (
          codes.map((code) => (
            <div
              key={code.id}
              className="rounded-md bg-surface-card border border-line p-gutter-md flex flex-col lg:flex-row lg:items-center gap-gutter-sm"
            >
              <div className="flex-1 min-w-0 flex flex-col">
                <span className="font-headline text-title-sm text-ink truncate">{code.name}</span>
                <span className="bidi-ltr font-label text-label-sm text-ink-muted truncate text-start">{code.email}</span>
              </div>
              <div className="flex items-center gap-gutter-sm flex-wrap">
                <span
                  className={`inline-flex items-center rounded-full border px-gutter-md py-1 font-label text-label-sm whitespace-nowrap ${
                    code.active
                      ? 'bg-emerald-500/12 text-emerald-500 border-emerald-500/30'
                      : 'bg-danger/10 text-danger border-danger/30'
                  }`}
                >
                  {code.active ? 'فعال' : 'غیرفعال'}
                </span>
                <select
                  value={code.role}
                  disabled={code.role === 'admin' || busy}
                  onChange={(e) =>
                    void patch(code.id, { role: e.target.value }, 'نقش کد کاربری تغییر کرد')
                  }
                  className="rounded-md bg-surface-subtle border border-line text-ink px-gutter-sm py-1 font-label text-label-sm focus:outline-none focus:border-accent disabled:opacity-50"
                >
                  {code.role === 'admin' && <option value="admin">مدیر اصلی</option>}
                  {EDITABLE_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS_FA[r]}
                    </option>
                  ))}
                </select>
                {code.role !== 'admin' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void patch(
                        code.id,
                        { active: !code.active },
                        code.active ? 'کد کاربری غیرفعال شد' : 'کد کاربری فعال شد'
                      )
                    }
                    className="inline-flex items-center gap-gutter-xs rounded-full bg-surface-subtle border border-line hover:border-accent px-gutter-md py-1 font-label text-label-sm text-ink transition-colors disabled:opacity-50"
                  >
                    <MaterialIcon name={code.active ? 'block' : 'check_circle'} className="text-title-md" />
                    {code.active ? 'غیرفعال‌سازی' : 'فعال‌سازی'}
                  </button>
                )}
                {code.role !== 'admin' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      const newPassword = window.prompt('رمز جدید (حداقل ۶ کاراکتر):');
                      if (!newPassword) return;
                      if (newPassword.length < 6) {
                        showToast('رمز باید حداقل ۶ کاراکتر باشد', 'warning');
                        return;
                      }
                      void patch(code.id, { password: newPassword }, 'رمز کد کاربری بازنشانی شد');
                    }}
                    className="inline-flex items-center gap-gutter-xs rounded-full bg-surface-subtle border border-line hover:border-accent px-gutter-md py-1 font-label text-label-sm text-ink transition-colors disabled:opacity-50"
                  >
                    <MaterialIcon name="password" className="text-title-md" />
                    ریست رمز
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title="ساخت کد کاربری جدید">
        <form onSubmit={create} className="flex flex-col gap-gutter-sm">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="نام نمایشی (مثلاً لنگه ۱)" className={inputCls} />
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="نام کاربری / ایمیل (مثلاً lenghe1@transport.ir)" className={`${inputCls} bidi-ltr`} />
          <input
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="رمز عبور (حداقل ۶ کاراکتر)"
            type="password"
            className={inputCls}
          />
          <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className={inputCls}>
            {EDITABLE_ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS_FA[r]}
              </option>
            ))}
          </select>
          {formError && <span className="font-label text-label-sm text-danger">{formError}</span>}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-gutter-xs rounded-full bg-cta text-on-cta px-gutter-lg py-2 font-label text-label-sm hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            <MaterialIcon name="person_add" className="text-title-md" />
            ساخت کد
          </button>
        </form>
      </Modal>
    </div>
  );
}
