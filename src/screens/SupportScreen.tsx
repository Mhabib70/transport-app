import React, { useEffect, useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';

export function SupportScreen() {
  const {
    tickets,
    createTicket,
    replyToTicket,
    userRole,
    isMutating,
    goBack,
    supportPrefillOrder,
  } = useApp();
  const [subject, setSubject] = useState(
    supportPrefillOrder || 'پیگیری ترخیص گمرکی ORD-1403-0042'
  );
  const [category, setCategory] = useState('امور گمرکی و ترخیص');
  const [description, setDescription] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (supportPrefillOrder) {
      setSubject(supportPrefillOrder);
    }
  }, [supportPrefillOrder]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!subject.trim() || !description.trim()) {
      setFormError('لطفاً موضوع و توضیحات تیکت را وارد کنید.');
      return;
    }
    createTicket({ subject: subject.trim(), category, description: description.trim() });
    setSubject('');
    setDescription('');
  };

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col justify-between pb-24 lg:pb-10">
      <PageHeader
        title="پشتیبانی مشتریان"
        kicker="ثبت و پیگیری تیکت‌های تخصصی"
        onBack={goBack}
        showThemeToggle
      />

      <main className="px-page-margin lg:px-0 grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl flex-1 items-start">
        {/* New Ticket Form */}
        <section className="lg:col-span-5 rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-md text-ink">ثبت تیکت جدید</h2>
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-gutter-md">
            {formError && (
              <div
                role="alert"
                className="rounded-md bg-danger/12 border border-danger/40 px-gutter-md py-gutter-xs font-label text-label-sm text-danger"
              >
                {formError}
              </div>
            )}
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-ink-muted">موضوع *</span>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="پیگیری ترخیص گمرکی ORD-1403-0042"
                required
                className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-ink-muted">دسته‌بندی</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink focus:border-accent focus:outline-none"
              >
                <option>امور گمرکی و ترخیص</option>
                <option>حمل‌ونقل بین‌المللی و داخلی</option>
                <option>مدارک و پیش‌فاکتور</option>
              </select>
            </label>
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-ink-muted">توضیحات *</span>
              <textarea
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="توضیحات یا سوال خود را بنویسید..."
                required
                className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
              />
            </label>
            <button
              type="submit"
              disabled={isMutating}
              className="w-full inline-flex items-center justify-center rounded-full bg-cta text-on-cta py-gutter-md px-gutter-xl font-label text-label-lg transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              <span>{isMutating ? 'در حال ارسال...' : 'ارسال تیکت پشتیبانی'}</span>
            </button>
          </form>
        </section>

        {/* Previous Tickets */}
        <section className="lg:col-span-7 flex flex-col gap-gutter-md">
          <h2 className="font-title text-title-md text-ink">تیکت‌های ثبت‌شده</h2>
          {tickets.length === 0 ? (
            <EmptyState
              icon="support_agent"
              title="هنوز تیکتی ثبت نشده است"
              description="سوالات گمرکی، حمل‌ونقل یا مدارک خود را از طریق فرم کنار صفحه برای کارشناسان ارسال کنید."
            />
          ) : (
            tickets.map((tkt) => (
              <article
                key={tkt.id}
                className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex flex-col gap-gutter-sm"
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-title text-label-lg text-ink">{tkt.subject}</span>
                  <span
                    className={`font-label text-label-sm shrink-0 whitespace-nowrap ${
                      tkt.status === 'answered' ? 'text-success' : 'text-warning'
                    }`}
                  >
                    {tkt.status === 'answered' ? 'پاسخ داده‌شده' : 'در حال بررسی'}
                  </span>
                </div>

                {/* Original Customer Question */}
                <p className="font-body text-body-md text-ink-muted">{tkt.description}</p>

                {/* Specialist Reply Shown Alongside Original Question */}
                {tkt.response && (
                  <div className="rounded-md bg-surface-subtle border border-line p-gutter-md flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-brand">پاسخ کارشناس پشتیبانی</span>
                    <p className="font-body text-body-md text-ink">{tkt.response}</p>
                  </div>
                )}

                <div className="flex items-center justify-between pt-gutter-xs border-t border-line">
                  <span className="font-label text-label-sm text-ink-muted tabular-nums">
                    {tkt.createdAt}
                  </span>
                  <span className="font-label text-label-sm text-ink-muted">{tkt.category}</span>
                </div>

                {userRole === 'admin' && (
                  <div className="flex items-center gap-gutter-xs pt-gutter-xs border-t border-line">
                    <input
                      type="text"
                      value={replyDrafts[tkt.id] ?? ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [tkt.id]: e.target.value }))
                      }
                      placeholder="نوشتن پاسخ کارشناس..."
                      className="flex-1 rounded-md bg-surface-subtle border border-line px-gutter-md py-gutter-xs font-body text-body-md text-ink focus:border-accent focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => {
                        replyToTicket(tkt.id, replyDrafts[tkt.id] ?? '');
                        setReplyDrafts((prev) => ({ ...prev, [tkt.id]: '' }));
                      }}
                      className="rounded-full bg-cta text-on-cta px-gutter-md py-gutter-xs font-label text-label-sm shrink-0 whitespace-nowrap disabled:opacity-60"
                    >
                      ارسال پاسخ
                    </button>
                  </div>
                )}
              </article>
            ))
          )}
        </section>
      </main>
    </div>
  );
}
