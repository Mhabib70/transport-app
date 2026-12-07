import React from 'react';
import { EmptyState } from '../components/EmptyState';
import { MaterialIcon } from '../components/MaterialIcon';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { toPersianDigits } from '../utils/persian';

export function AdminDashboardScreen() {
  const { orders, activities, adminStats, navigate, switchPortalRole } = useApp();

  // Ordered right-to-left (x descending) to match natural Persian RTL progression (1 -> 6)
  const stageMeta = [
    { stage: 1, label: '۱. ثبت', fill: '#3B82F6', textFill: 'var(--theme-on-surface-variant)', x: 266 },
    { stage: 2, label: '۲. دبی', fill: '#0EA5E9', textFill: 'var(--theme-on-surface-variant)', x: 218 },
    { stage: 3, label: '۳. دریایی', fill: 'var(--theme-accent)', textFill: 'var(--theme-primary)', x: 170 },
    { stage: 4, label: '۴. گمرک', fill: 'var(--theme-warning)', textFill: 'var(--theme-warning)', x: 122 },
    { stage: 5, label: '۵. داخلی', fill: '#8B5CF6', textFill: 'var(--theme-on-surface-variant)', x: 74 },
    { stage: 6, label: '۶. تحویل', fill: 'var(--theme-success)', textFill: 'var(--theme-success)', x: 26 },
  ];

  const computedStages = stageMeta.map((s) => ({
    ...s,
    count: adminStats.stageCounts[s.stage] ?? orders.filter((o) => o.currentStage === s.stage).length,
  }));

  const maxCount = Math.max(1, ...computedStages.map((s) => s.count));

  const totalOrdersCount = adminStats.totalOrders || orders.length;
  const activeOrdersCount = adminStats.activeOrders;
  const customsPendingCount = adminStats.customsPending;
  const deliveredOrdersCount = adminStats.deliveredOrders;
  const delayedAlertsCount = adminStats.delayedAlerts;
  const onTimeRatePct = adminStats.onTimeRatePct;

  const { greenPct, yellowPct, redPct } = adminStats.customsCounts;

  // Dynamic SVG trend points plotted left-to-right matching RTL bar positions (x: 281 -> 41)
  const trendPoints = computedStages.map((s) => {
    const x = s.x + 15;
    const y = 82 - Math.round((s.count / maxCount) * 62);
    return { x, y, stage: s.stage, count: s.count, label: s.label };
  });
  const polylinePoints = trendPoints.map((p) => `${p.x},${p.y}`).join(' ');
  const areaPoints = `${trendPoints[0].x},86 ${polylinePoints} ${trendPoints[trendPoints.length - 1].x},86`;

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col justify-between pb-24 lg:pb-10">
      <PageHeader
        title="داشبورد مدیر"
        kicker="پنل مدیریت عملیات"
        showThemeToggle
        actions={
          <>
            <button
              type="button"
              onClick={() => switchPortalRole('customer')}
              aria-label="نمای مشتری"
              title="بازگشت به پنل مشتری"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-card border border-line text-brand hover:border-accent transition-colors shrink-0"
            >
              <MaterialIcon name="person" className="text-title-md" />
            </button>
            <button
              type="button"
              onClick={() => navigate('admin-order-new', { editOrderId: null })}
              className="hidden lg:inline-flex items-center gap-gutter-xs rounded-full bg-cta text-on-cta px-gutter-lg py-gutter-sm font-label text-label-sm hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
            >
              <MaterialIcon name="add" className="text-title-md" />
              <span>ثبت سفارش جدید</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('admin-users')}
              aria-label="مدیریت کاربران"
              title="مدیریت کاربران"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-card border border-line text-ink hover:border-accent transition-colors shrink-0"
            >
              <MaterialIcon name="group" className="text-title-md" />
            </button>
            <button
              type="button"
              onClick={() => navigate('admin-reports')}
              aria-label="گزارش‌های سامانه"
              title="گزارش‌های سامانه"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-card border border-line text-ink hover:border-accent transition-colors shrink-0"
            >
              <MaterialIcon name="bar_chart" className="text-title-md" />
            </button>
          </>
        }
      />

      <main className="px-page-margin lg:px-0 flex flex-col gap-gutter-lg flex-1">
        {/* 4 Real SQL KPI Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          <button
            type="button"
            onClick={() => navigate('admin-orders', { stageFilter: 'all' })}
            className="text-right rounded-lg bg-cta text-on-cta p-gutter-lg flex flex-col gap-gutter-xs hover:opacity-95 transition-opacity shadow-lg"
          >
            <div className="flex items-center justify-between w-full">
              <span className="font-label text-label-sm text-on-cta-muted">کل سفارشات</span>
              <MaterialIcon name="directions_car" className="text-title-md text-on-cta-accent" />
            </div>
            <div className="flex items-baseline justify-between w-full gap-gutter-xs">
              <span className="font-headline text-headline-md tabular-nums">
                {toPersianDigits(totalOrdersCount)}
              </span>
              <span className="font-label text-label-sm text-on-cta-accent truncate">
                ثبت‌شده در سیستم
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('admin-orders', { stageFilter: 'all' })}
            className="text-right rounded-lg bg-surface-card border border-accent card-elevated p-gutter-lg flex flex-col gap-gutter-xs hover:bg-surface-subtle transition-colors"
          >
            <div className="flex items-center justify-between w-full">
              <span className="font-label text-label-sm text-ink-muted">سفارشات فعال</span>
              <MaterialIcon name="local_shipping" className="text-title-md text-brand" />
            </div>
            <div className="flex items-baseline justify-between w-full gap-gutter-xs">
              <span className="font-headline text-headline-md text-brand tabular-nums">
                {toPersianDigits(activeOrdersCount)}
              </span>
              <span className="font-label text-label-sm text-brand truncate">در مسیر واردات</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('admin-orders', { stageFilter: 4 })}
            className="text-right rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex flex-col gap-gutter-xs hover:border-warning transition-colors"
          >
            <div className="flex items-center justify-between w-full">
              <span className="font-label text-label-sm text-ink-muted">در انتظار ترخیص</span>
              <MaterialIcon name="gavel" className="text-title-md text-warning" />
            </div>
            <div className="flex items-baseline justify-between w-full gap-gutter-xs">
              <span className="font-headline text-headline-md text-warning tabular-nums">
                {toPersianDigits(customsPendingCount)}
              </span>
              <span className="font-label text-label-sm text-warning tabular-nums truncate">
                {toPersianDigits(delayedAlertsCount)} نیازمند پیگیری
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('admin-orders', { stageFilter: 6 })}
            className="text-right rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex flex-col gap-gutter-xs hover:border-success transition-colors"
          >
            <div className="flex items-center justify-between w-full">
              <span className="font-label text-label-sm text-ink-muted">تحویل نهایی</span>
              <MaterialIcon name="verified" className="text-title-md text-success" />
            </div>
            <div className="flex items-baseline justify-between w-full gap-gutter-xs">
              <span className="font-headline text-headline-md text-success tabular-nums">
                {toPersianDigits(deliveredOrdersCount)}
              </span>
              <span className="font-label text-label-sm text-success tabular-nums truncate">
                {toPersianDigits(onTimeRatePct)}٪ سلامت گمرکی
              </span>
            </div>
          </button>
        </section>

        {/* Desktop 2-Column Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch">
          {/* Interactive Keyboard-Accessible Stage Distribution Bar Chart */}
          <section className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg lg:p-gutter-xl flex flex-col justify-between gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md text-ink">سفارشات در هر مرحله</h2>
              <span className="font-label text-label-sm text-brand tabular-nums">
                {toPersianDigits(totalOrdersCount)} خودرو
              </span>
            </div>
            <svg
              viewBox="0 0 320 132"
              className="w-full h-40 lg:h-48"
              role="img"
              aria-label="نمودار میله‌ای مراحل سفارش از ثبت تا تحویل"
            >
              <line x1="10" y1="20" x2="310" y2="20" stroke="var(--theme-outline-variant)" strokeDasharray="3 3" />
              <line x1="10" y1="60" x2="310" y2="60" stroke="var(--theme-outline-variant)" strokeDasharray="3 3" />
              <line x1="10" y1="100" x2="310" y2="100" stroke="var(--theme-outline-variant)" />
              {computedStages.map((bar) => {
                const barHeight = bar.count === 0 ? 4 : Math.max(14, Math.round((bar.count / maxCount) * 74));
                const y = 100 - barHeight;
                return (
                  <g
                    key={bar.stage}
                    role="button"
                    tabIndex={0}
                    aria-label={`${bar.label}: ${toPersianDigits(bar.count)} سفارش`}
                    className="cursor-pointer hover:opacity-85 transition-opacity focus:outline-none"
                    onClick={() => navigate('admin-orders', { stageFilter: bar.stage })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate('admin-orders', { stageFilter: bar.stage });
                      }
                    }}
                  >
                    <title>{`${bar.label}: ${toPersianDigits(bar.count)} سفارش`}</title>
                    <rect x={bar.x} y={y} width="30" height={barHeight} rx="6" fill={bar.fill} />
                    <text x={bar.x + 15} y={y - 6} fill={bar.textFill} fontSize="10" fontWeight="600" textAnchor="middle">
                      {toPersianDigits(bar.count)}
                    </text>
                    <text x={bar.x + 15} y="118" fill={bar.textFill} fontSize="10" textAnchor="middle">
                      {bar.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </section>

          {/* Customs Distribution + Live Progression Curve */}
          <section className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg lg:p-gutter-xl flex flex-col justify-between gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md text-ink">توزیع مراحل و وضعیت گمرکی</h2>
              <span className="font-label text-label-sm text-success tabular-nums">
                {toPersianDigits(onTimeRatePct)}٪ مسیر سبز و زرد
              </span>
            </div>
            <svg
              viewBox="0 0 320 95"
              className="w-full h-24 lg:h-32"
              role="img"
              aria-label="نمودار روند توزیع مراحل سفارش"
            >
              <defs>
                <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--theme-success)" stopOpacity="0.32" />
                  <stop offset="100%" stopColor="var(--theme-success)" stopOpacity="0" />
                </linearGradient>
              </defs>
              <polygon points={areaPoints} fill="url(#trendGrad)" />
              <polyline
                points={polylinePoints}
                fill="none"
                stroke="var(--theme-success)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {trendPoints.map((pt) => (
                <circle
                  key={pt.stage}
                  cx={pt.x}
                  cy={pt.y}
                  r="4"
                  fill={pt.stage === 4 ? 'var(--theme-warning)' : 'var(--theme-success)'}
                >
                  <title>{`${pt.label}: ${toPersianDigits(pt.count)} سفارش`}</title>
                </circle>
              ))}
            </svg>
            <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-xs border-t border-line text-center">
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-success tabular-nums">
                  {toPersianDigits(greenPct)}٪ سبز
                </span>
                <span className="font-label text-label-sm text-ink-muted tabular-nums">
                  ترخیص‌شده ({toPersianDigits(adminStats.customsCounts.green)})
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-warning tabular-nums">
                  {toPersianDigits(yellowPct)}٪ زرد
                </span>
                <span className="font-label text-label-sm text-ink-muted tabular-nums">
                  در ارزیابی ({toPersianDigits(adminStats.customsCounts.yellow)})
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-danger tabular-nums">
                  {toPersianDigits(redPct)}٪ قرمز
                </span>
                <span className="font-label text-label-sm text-ink-muted tabular-nums">
                  نیازمند مدرک ({toPersianDigits(adminStats.customsCounts.red)})
                </span>
              </div>
            </div>
          </section>
        </div>

        {/* Delay Alerts & Audit Log */}
        <section className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-md text-ink">آخرین فعالیت‌ها و هشدارها</h2>
            <span className="font-label text-label-sm text-warning tabular-nums">
              {toPersianDigits(delayedAlertsCount)} هشدار گمرکی
            </span>
          </div>
          {activities.length === 0 ? (
            <EmptyState
              icon="history"
              title="هنوز فعالیتی ثبت نشده است"
              description="با ثبت یا تغییر وضعیت سفارش‌ها، گزارش فعالیت‌های سیستم اینجا نمایش داده می‌شود."
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
              {activities.slice(0, 6).map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => navigate('admin-order-detail', { orderId: act.orderId })}
                  className="text-right rounded-md bg-surface-subtle border border-line p-gutter-md flex items-center justify-between gap-gutter-sm hover:border-accent transition-colors"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-label-lg text-ink truncate">{act.title}</span>
                    <span className="font-label text-label-sm text-ink-muted truncate">
                      {act.subtitle}
                    </span>
                  </div>
                  <span
                    className={`font-label text-label-sm tabular-nums shrink-0 ${
                      act.tone === 'warning'
                        ? 'text-warning'
                        : act.tone === 'success'
                          ? 'text-success'
                          : 'text-brand'
                    }`}
                  >
                    {act.date}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
