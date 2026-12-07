import React, { useEffect, useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { MaterialIcon } from '../components/MaterialIcon';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { getCurrentPersianDate, toPersianDigits } from '../utils/persian';

export function AdminReportsScreen() {
  const { orders, reportSummary, loadReportSummary, goBack, exportReportCsv } = useApp();
  const [fromDate, setFromDate] = useState('1403/07/01');
  const [toDate, setToDate] = useState(() => getCurrentPersianDate());
  const [filtering, setFiltering] = useState(false);

  useEffect(() => {
    void loadReportSummary(fromDate, toDate);
  }, [loadReportSummary, orders.length]);

  const handleApplyFilter = async () => {
    setFiltering(true);
    try {
      await loadReportSummary(fromDate, toDate);
    } finally {
      setFiltering(false);
    }
  };

  const handleResetRange = async () => {
    const start = '1403/07/01';
    const end = getCurrentPersianDate();
    setFromDate(start);
    setToDate(end);
    setFiltering(true);
    try {
      await loadReportSummary(start, end);
    } finally {
      setFiltering(false);
    }
  };

  const handleExportCsv = () => {
    void exportReportCsv(fromDate, toDate);
  };

  const totalCount = reportSummary?.totalOrders ?? orders.length;
  const customsDelayCount = reportSummary?.customsDelayCount ?? 0;
  const avgCustomsDays = reportSummary?.avgCustomsDays ?? 0;
  const onTimeRatePct = reportSummary?.onTimeRatePct ?? 100;
  const dubaiPct = reportSummary?.dubaiStageCompletionPct ?? 0;
  const customsPct = reportSummary?.customsClearancePct ?? 0;
  const domesticPct = reportSummary?.domesticTransitPct ?? 0;

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col justify-between pb-24 lg:pb-10">
      <PageHeader
        title="گزارش‌های سامانه"
        kicker="تحلیل عملکرد و خروجی اکسل"
        onBack={goBack}
        showThemeToggle
      />

      <main className="px-page-margin lg:px-0 flex flex-col gap-gutter-lg flex-1">
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-sm lg:gap-gutter-md">
          <div className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">سفارشات این دوره</span>
            <span className="font-headline text-title-lg lg:text-headline-md text-ink tabular-nums">
              {toPersianDigits(totalCount)} خودرو
            </span>
          </div>
          <div className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">نیازمند ترخیص/مدرک</span>
            <span className="font-headline text-title-lg lg:text-headline-md text-warning tabular-nums">
              {toPersianDigits(customsDelayCount)} مورد
            </span>
          </div>
          <div className="hidden lg:flex rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">میانگین زمان ترخیص</span>
            <span className="font-headline text-headline-md text-brand tabular-nums">
              {toPersianDigits(avgCustomsDays)} روز
            </span>
          </div>
          <div className="hidden lg:flex rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">سلامت مسیر گمرکی</span>
            <span className="font-headline text-headline-md text-success tabular-nums">
              {toPersianDigits(onTimeRatePct)}٪
            </span>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch">
          <section className="lg:col-span-6 rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg lg:p-gutter-xl flex flex-col justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-title-md text-ink">
                  فیلتر بازه زمانی و خروجی گزارش
                </h2>
                <MaterialIcon name="date_range" className="text-title-md text-brand" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <label className="rounded-md bg-surface-subtle border border-line p-gutter-md flex flex-col gap-gutter-xs focus-within:border-accent transition-colors">
                  <span className="font-label text-label-sm text-ink-muted">از تاریخ</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="bidi-ltr w-full bg-transparent border-0 p-0 font-title text-label-lg text-ink text-left tabular-nums focus:ring-0 focus:outline-none"
                  />
                </label>
                <label className="rounded-md bg-surface-subtle border border-line p-gutter-md flex flex-col gap-gutter-xs focus-within:border-accent transition-colors">
                  <span className="font-label text-label-sm text-ink-muted">تا تاریخ</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="bidi-ltr w-full bg-transparent border-0 p-0 font-title text-label-lg text-ink text-left tabular-nums focus:ring-0 focus:outline-none"
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                disabled={filtering}
                onClick={() => void handleApplyFilter()}
                className="w-full rounded-full bg-surface-elevated border border-line text-ink py-gutter-md px-gutter-lg font-label text-label-sm hover:border-accent transition-colors disabled:opacity-60"
              >
                {filtering ? 'در حال محاسبه...' : 'اعمال فیلتر بازه زمانی'}
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="w-full inline-flex items-center justify-center gap-gutter-xs rounded-full bg-cta text-on-cta py-gutter-md px-gutter-lg font-label text-label-sm hover:opacity-90 transition-opacity"
              >
                <MaterialIcon name="download" className="text-body-md" />
                <span>دریافت خروجی CSV</span>
              </button>
            </div>
          </section>

          <section className="lg:col-span-6 rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-title text-title-md text-ink">پیشرفت واقعی مراحل</h2>
              <span className="font-label text-label-sm text-success tabular-nums">
                {toPersianDigits(onTimeRatePct)}٪ بدون مسیر قرمز
              </span>
            </div>

            {totalCount === 0 ? (
              <EmptyState
                icon="bar_chart"
                title="سفارشی در این بازه زمانی یافت نشد"
                description="برای مشاهده شاخص‌های پیشرفت، بازه تاریخ را گسترده‌تر کنید یا به دوره پیش‌فرض برگردانید."
                actionLabel="بازنشانی بازه زمانی"
                onAction={() => void handleResetRange()}
              />
            ) : (
              <div className="flex flex-col gap-gutter-md pt-gutter-xs">
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between font-label text-label-sm">
                    <span className="text-ink">تکمیل خرید و ارسال دبی</span>
                    <span className="text-success tabular-nums">{toPersianDigits(dubaiPct)}٪</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-elevated overflow-hidden">
                    <div
                      className="h-full rounded-full bg-success transition-all"
                      style={{ width: `${dubaiPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between font-label text-label-sm">
                    <span className="text-ink">ترخیص گمرک شهید رجایی</span>
                    <span className="text-warning tabular-nums">{toPersianDigits(customsPct)}٪</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-elevated overflow-hidden">
                    <div
                      className="h-full rounded-full bg-warning transition-all"
                      style={{ width: `${customsPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex items-center justify-between font-label text-label-sm">
                    <span className="text-ink">حمل داخلی به تهران</span>
                    <span className="text-brand tabular-nums">{toPersianDigits(domesticPct)}٪</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-elevated overflow-hidden">
                    <div
                      className="h-full rounded-full bg-accent transition-all"
                      style={{ width: `${domesticPct}%` }}
                    />
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
