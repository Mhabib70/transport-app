import React from 'react';
import { EmptyState } from '../components/EmptyState';
import { MaterialIcon } from '../components/MaterialIcon';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';

export function AdminDashboardScreen() {
  const {
    orders,
    activities,
    adminStats,
    navigate,
    t,
    formatNumber,
    localizeText,
    isRtl,
  } = useApp();

  // Ordered right-to-left (x descending) in RTL and left-to-right (x ascending) in LTR
  const xCoords = isRtl ? [266, 218, 170, 122, 74, 26] : [26, 74, 122, 170, 218, 266];
  const stageMeta = [
    { stage: 1, label: t.stageChart[1], fill: '#3B82F6', textFill: 'var(--theme-on-surface-variant)', x: xCoords[0] },
    { stage: 2, label: t.stageChart[2], fill: '#0EA5E9', textFill: 'var(--theme-on-surface-variant)', x: xCoords[1] },
    { stage: 3, label: t.stageChart[3], fill: 'var(--theme-accent)', textFill: 'var(--theme-primary)', x: xCoords[2] },
    { stage: 4, label: t.stageChart[4], fill: 'var(--theme-warning)', textFill: 'var(--theme-warning)', x: xCoords[3] },
    { stage: 5, label: t.stageChart[5], fill: '#8B5CF6', textFill: 'var(--theme-on-surface-variant)', x: xCoords[4] },
    { stage: 6, label: t.stageChart[6], fill: 'var(--theme-success)', textFill: 'var(--theme-success)', x: xCoords[5] },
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
        title={t.adminDashboard.title}
        kicker={t.adminDashboard.kicker}
        actions={
          <button
            type="button"
            onClick={() => navigate('admin-order-new', { editOrderId: null })}
            aria-label={t.adminDashboard.newOrder}
            className="inline-flex items-center justify-center w-10 h-10 lg:w-auto lg:px-gutter-lg lg:gap-gutter-xs rounded-full bg-cta text-on-cta font-label text-label-sm hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            <MaterialIcon name="add" className="text-title-md" />
            <span className="hidden lg:inline">{t.adminDashboard.newOrder}</span>
          </button>
        }
      />

      <main className="px-page-margin lg:px-0 flex flex-col gap-gutter-lg flex-1">
        {/* 4 Real SQL KPI Cards */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          <button
            type="button"
            onClick={() => navigate('admin-orders', { stageFilter: 'all' })}
            className="text-start rounded-lg bg-cta text-on-cta p-gutter-lg flex flex-col gap-gutter-xs hover:opacity-95 transition-opacity shadow-lg"
          >
            <div className="flex items-center justify-between w-full">
              <span className="font-label text-label-sm text-on-cta-muted">
                {t.adminDashboard.totalOrders}
              </span>
              <MaterialIcon name="directions_car" className="text-title-md text-on-cta-accent" />
            </div>
            <div className="flex items-baseline justify-between w-full gap-gutter-xs">
              <span className="font-headline text-headline-md tabular-nums">
                {formatNumber(totalOrdersCount)}
              </span>
              <span className="font-label text-label-sm text-on-cta-accent truncate">
                {t.adminDashboard.registeredInSystem}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('admin-orders', { stageFilter: 'all' })}
            className="text-start rounded-lg bg-surface-card border border-accent card-elevated p-gutter-lg flex flex-col gap-gutter-xs hover:bg-surface-subtle transition-colors"
          >
            <div className="flex items-center justify-between w-full">
              <span className="font-label text-label-sm text-ink-muted">
                {t.adminDashboard.activeOrders}
              </span>
              <MaterialIcon name="local_shipping" className="text-title-md text-brand" />
            </div>
            <div className="flex items-baseline justify-between w-full gap-gutter-xs">
              <span className="font-headline text-headline-md text-brand tabular-nums">
                {formatNumber(activeOrdersCount)}
              </span>
              <span className="font-label text-label-sm text-brand truncate">
                {t.adminDashboard.inImportRoute}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('admin-orders', { stageFilter: 4 })}
            className="text-start rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex flex-col gap-gutter-xs hover:border-warning transition-colors"
          >
            <div className="flex items-center justify-between w-full">
              <span className="font-label text-label-sm text-ink-muted">
                {t.adminDashboard.awaitingCustoms}
              </span>
              <MaterialIcon name="gavel" className="text-title-md text-warning" />
            </div>
            <div className="flex items-baseline justify-between w-full gap-gutter-xs">
              <span className="font-headline text-headline-md text-warning tabular-nums">
                {formatNumber(customsPendingCount)}
              </span>
              <span className="font-label text-label-sm text-warning tabular-nums truncate">
                {t.adminDashboard.needsFollowup(formatNumber(delayedAlertsCount))}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('admin-orders', { stageFilter: 6 })}
            className="text-start rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex flex-col gap-gutter-xs hover:border-success transition-colors"
          >
            <div className="flex items-center justify-between w-full">
              <span className="font-label text-label-sm text-ink-muted">
                {t.adminDashboard.finalDelivery}
              </span>
              <MaterialIcon name="verified" className="text-title-md text-success" />
            </div>
            <div className="flex items-baseline justify-between w-full gap-gutter-xs">
              <span className="font-headline text-headline-md text-success tabular-nums">
                {formatNumber(deliveredOrdersCount)}
              </span>
              <span className="font-label text-label-sm text-success tabular-nums truncate">
                {t.adminDashboard.customsHealth(formatNumber(onTimeRatePct))}
              </span>
            </div>
          </button>
        </section>

        {/* Desktop 2-Column Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-stretch">
          {/* Interactive Keyboard-Accessible Stage Distribution Bar Chart */}
          <section className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg lg:p-gutter-xl flex flex-col justify-between gap-gutter-md">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md text-ink">
                {t.adminDashboard.ordersPerStage}
              </h2>
              <span className="font-label text-label-sm text-brand tabular-nums">
                {t.adminDashboard.vehiclesCount(formatNumber(totalOrdersCount))}
              </span>
            </div>
            <svg
              viewBox="0 0 320 132"
              className="w-full h-40 lg:h-48"
              role="img"
              aria-label={t.adminDashboard.barChartAria}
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
                    aria-label={t.adminDashboard.stageTooltip(bar.label, formatNumber(bar.count))}
                    className="cursor-pointer hover:opacity-85 transition-opacity focus:outline-none"
                    onClick={() => navigate('admin-orders', { stageFilter: bar.stage })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate('admin-orders', { stageFilter: bar.stage });
                      }
                    }}
                  >
                    <title>{t.adminDashboard.stageTooltip(bar.label, formatNumber(bar.count))}</title>
                    <rect x={bar.x} y={y} width="30" height={barHeight} rx="6" fill={bar.fill} />
                    <text x={bar.x + 15} y={y - 6} fill={bar.textFill} fontSize="10" fontWeight="600" textAnchor="middle">
                      {formatNumber(bar.count)}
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
              <h2 className="font-title text-title-md text-ink">
                {t.adminDashboard.customsDistributionTitle}
              </h2>
              <span className="font-label text-label-sm text-success tabular-nums">
                {t.adminDashboard.greenYellowRate(formatNumber(onTimeRatePct))}
              </span>
            </div>
            <svg
              viewBox="0 0 320 95"
              className="w-full h-24 lg:h-32"
              role="img"
              aria-label={t.adminDashboard.trendChartAria}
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
                  <title>{t.adminDashboard.stageTooltip(pt.label, formatNumber(pt.count))}</title>
                </circle>
              ))}
            </svg>
            <div className="grid grid-cols-3 gap-gutter-sm pt-gutter-xs border-t border-line text-center">
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-success tabular-nums">
                  {t.adminDashboard.greenPct(formatNumber(greenPct))}
                </span>
                <span className="font-label text-label-sm text-ink-muted tabular-nums">
                  {t.adminDashboard.clearedCount(formatNumber(adminStats.customsCounts.green))}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-warning tabular-nums">
                  {t.adminDashboard.yellowPct(formatNumber(yellowPct))}
                </span>
                <span className="font-label text-label-sm text-ink-muted tabular-nums">
                  {t.adminDashboard.evaluatingCount(formatNumber(adminStats.customsCounts.yellow))}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="font-label text-label-sm text-danger tabular-nums">
                  {t.adminDashboard.redPct(formatNumber(redPct))}
                </span>
                <span className="font-label text-label-sm text-ink-muted tabular-nums">
                  {t.adminDashboard.needsDocCount(formatNumber(adminStats.customsCounts.red))}
                </span>
              </div>
            </div>
          </section>
        </div>

        {/* Delay Alerts & Audit Log */}
        <section className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-title-md text-ink">
              {t.adminDashboard.recentActivitiesTitle}
            </h2>
            <span className="font-label text-label-sm text-warning tabular-nums">
              {t.adminDashboard.customsAlertsCount(formatNumber(delayedAlertsCount))}
            </span>
          </div>
          {activities.length === 0 ? (
            <EmptyState
              icon="history"
              title={t.adminDashboard.emptyActivitiesTitle}
              description={t.adminDashboard.emptyActivitiesDesc}
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
              {activities.slice(0, 6).map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => navigate('admin-order-detail', { orderId: act.orderId })}
                  className="text-start rounded-md bg-surface-subtle border border-line p-gutter-md flex items-center justify-between gap-gutter-sm hover:border-accent transition-colors"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-label-lg text-ink truncate">
                      {localizeText(act.title)}
                    </span>
                    <span className="font-label text-label-sm text-ink-muted truncate">
                      {localizeText(act.subtitle)}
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
                    {formatNumber(act.date)}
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
