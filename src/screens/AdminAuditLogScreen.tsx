import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { EmptyState } from '../components/EmptyState';
import { MaterialIcon } from '../components/MaterialIcon';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import type { AuditLogEntry } from '../types';

export function AdminAuditLogScreen() {
  const { goBack, showToast } = useApp();
  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<{ entries: AuditLogEntry[] }>('/api/transport/audit-log')
      .then((res) => setEntries(res.entries))
      .catch((err) => showToast(err instanceof Error ? err.message : 'خطا در دریافت لاگ', 'danger'))
      .finally(() => setLoading(false));
  }, [showToast]);

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col pb-24 lg:pb-10">
      <PageHeader title="لاگ تغییرات (Audit Log)" kicker="ثبت تمام ویرایش‌ها، تأییدها و عملیات" onBack={goBack} />

      <div className="px-page-margin lg:px-0 flex flex-col gap-gutter-sm">
        {loading ? (
          <div className="py-gutter-xl text-center text-ink-muted font-label text-label-sm">در حال بارگذاری...</div>
        ) : entries.length === 0 ? (
          <EmptyState icon="history" title="لاگی ثبت نشده است" description="عملیات انجام‌شده در سامانه اینجا ثبت می‌شود." />
        ) : (
          entries.map((entry) => (
            <div key={entry.id} className="rounded-md bg-surface-card border border-line p-gutter-md flex items-start gap-gutter-sm">
              <span className="mt-1 w-9 h-9 rounded-full bg-surface-subtle border border-line inline-flex items-center justify-center text-brand shrink-0">
                <MaterialIcon name="history" className="text-title-md" />
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-label text-label-sm text-ink">
                  {entry.actorName} — {entry.action}
                </span>
                <span className="font-label text-label-sm text-ink-muted truncate">
                  {entry.entityType} · <span className="bidi-ltr">{entry.entityId}</span>
                  {entry.details ? ` · ${entry.details}` : ''}
                </span>
                <span className="font-label text-label-sm text-ink-muted">{entry.createdAt}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
