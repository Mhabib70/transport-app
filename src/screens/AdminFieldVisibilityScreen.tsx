import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { MaterialIcon } from '../components/MaterialIcon';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { CUSTOMER_FIELD_LABELS } from '../shared/persian';
import type { CustomerFieldKey } from '../types';

export function AdminFieldVisibilityScreen() {
  const { goBack, showToast, staffRole } = useApp();
  const [visibility, setVisibility] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const isAdmin = staffRole === 'admin';

  useEffect(() => {
    apiFetch<{ visibility: Record<string, boolean> }>('/api/transport/field-visibility')
      .then((res) => setVisibility(res.visibility))
      .catch((err) => showToast(err instanceof Error ? err.message : 'خطا', 'danger'))
      .finally(() => setLoading(false));
  }, [showToast]);

  const toggle = (field: string) => {
    if (!isAdmin) return;
    setVisibility((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  const save = async () => {
    setBusy(true);
    try {
      const res = await apiFetch<{ visibility: Record<string, boolean> }>('/api/transport/field-visibility', {
        method: 'PUT',
        body: JSON.stringify({ visibility }),
      });
      setVisibility(res.visibility);
      showToast('تنظیمات نمایش فیلدهای مشتری ذخیره شد');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در ذخیره', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const fields = Object.keys(CUSTOMER_FIELD_LABELS) as CustomerFieldKey[];

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col pb-24 lg:pb-10">
      <PageHeader
        title="نمایش فیلدها برای مشتری"
        kicker="کنترل فیلدهای قابل‌نمایش در صفحه رهگیری مشتری"
        onBack={goBack}
        actions={
          isAdmin ? (
            <button
              type="button"
              onClick={() => void save()}
              disabled={busy}
              className="inline-flex items-center justify-center h-10 px-gutter-md rounded-full bg-cta text-on-cta hover:opacity-90 transition-opacity whitespace-nowrap disabled:opacity-50"
            >
              <MaterialIcon name="save" className="text-title-md" />
              <span className="font-label text-label-sm ms-1">ذخیره</span>
            </button>
          ) : undefined
        }
      />

      <div className="px-page-margin lg:px-0 flex flex-col gap-gutter-sm max-w-2xl">
        {!isAdmin && (
          <div className="rounded-md border border-warning/40 bg-warning/10 px-gutter-md py-gutter-sm font-label text-label-sm text-warning">
            فقط مدیر اصلی می‌تواند این تنظیمات را تغییر دهد.
          </div>
        )}
        {loading ? (
          <div className="py-gutter-xl text-center text-ink-muted font-label text-label-sm">در حال بارگذاری...</div>
        ) : (
          fields.map((field) => {
            const visible = Boolean(visibility[field]);
            return (
              <button
                key={field}
                type="button"
                onClick={() => toggle(field)}
                disabled={!isAdmin}
                className="w-full text-start rounded-md bg-surface-card border border-line p-gutter-md flex items-center justify-between gap-gutter-sm disabled:cursor-default"
              >
                <span className="flex items-center gap-gutter-sm min-w-0">
                  <MaterialIcon
                    name={visible ? 'visibility' : 'visibility_off'}
                    className={`text-title-md shrink-0 ${visible ? 'text-brand' : 'text-ink-muted'}`}
                  />
                  <span className="font-label text-label-sm text-ink truncate">{CUSTOMER_FIELD_LABELS[field]}</span>
                </span>
                <span
                  className={`inline-flex items-center rounded-full border px-gutter-md py-1 font-label text-label-sm whitespace-nowrap ${
                    visible
                      ? 'bg-emerald-500/12 text-emerald-500 border-emerald-500/30'
                      : 'bg-surface-subtle text-ink-muted border-line'
                  }`}
                >
                  {visible ? 'قابل‌نمایش' : 'مخفی'}
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
