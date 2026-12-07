import React, { useEffect, useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { MaterialIcon, SafeImage } from '../components/MaterialIcon';
import { UserAvatar } from '../components/UserAvatar';
import { HERO_CAR_IMAGE } from '../constants/assets';
import { useApp } from '../context/AppContext';
import {
  getCurrentPersianDate,
  getStagePercentage,
  STAGE_SHORT_LABELS,
  toPersianDigits,
} from '../utils/persian';

export function CustomerDashboardScreen() {
  const {
    authUser,
    orders,
    notifications,
    navigate,
    trackOrderByQuery,
    currentUserName,
    switchPortalRole,
    theme,
    toggleTheme,
  } = useApp();

  const [quickQuery, setQuickQuery] = useState(orders[0]?.id ?? '');
  useEffect(() => {
    if (orders.length > 0 && !quickQuery) {
      setQuickQuery(orders[0].id);
    }
  }, [orders, quickQuery]);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeOrders = orders.filter((o) => o.currentStage < 6);
  const inCustomsCount = orders.filter((o) => o.currentStage === 4).length;
  const inTransitCount = orders.filter((o) => o.currentStage === 5).length;
  const deliveredCount = orders.filter((o) => o.currentStage === 6).length;

  const avgProgress = orders.length
    ? Math.round(
        orders.reduce((acc, o) => acc + getStagePercentage(o.currentStage), 0) / orders.length
      )
    : 0;

  const latestNotif = notifications[0];

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col justify-between pb-24 lg:pb-10 relative overflow-x-hidden">
      {/* Top Hero & Header */}
      <div className="relative">
        <div className="absolute inset-x-0 top-0 h-56 lg:h-64 overflow-hidden pointer-events-none">
          <SafeImage
            src={HERO_CAR_IMAGE}
            alt="نمای خودرو وارداتی"
            className="w-full h-full object-cover opacity-20 dark:opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-canvas/45 via-canvas/85 to-canvas" />
        </div>

        <header className="relative z-10 flex items-center justify-between gap-gutter-sm px-page-margin lg:px-0 pt-gutter-xl pb-gutter-md">
          <span className="font-headline text-title-lg lg:text-headline-md text-ink truncate">
            رهگیری واردات خودرو
          </span>
          <div className="flex items-center gap-gutter-xs sm:gap-gutter-sm shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'حالت روشن' : 'حالت تیره'}
              title={theme === 'dark' ? 'حالت روشن' : 'حالت تیره'}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-card border border-line card-elevated text-brand transition-colors duration-state-change hover:border-accent shrink-0"
            >
              <MaterialIcon name={theme === 'dark' ? 'light_mode' : 'dark_mode'} className="text-title-md" />
            </button>
            <button
              type="button"
              onClick={() => switchPortalRole('admin')}
              aria-label="پنل مدیریت"
              title="ورود به پنل مدیریت"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-card border border-line card-elevated text-brand transition-colors duration-state-change hover:border-accent shrink-0"
            >
              <MaterialIcon name="admin_panel_settings" className="text-title-md" />
            </button>
            <button
              type="button"
              onClick={() => navigate('orders')}
              aria-label="جستجوی سفارش"
              className="inline-flex items-center justify-center w-10 h-10 lg:w-auto lg:px-gutter-lg lg:gap-gutter-xs rounded-full bg-surface-card border border-line card-elevated text-ink transition-colors duration-state-change hover:border-accent whitespace-nowrap shrink-0"
            >
              <MaterialIcon name="search" className="text-title-md" />
              <span className="hidden lg:inline font-label text-label-sm">جستجوی سفارش‌ها</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('notifications')}
              aria-label="اعلان‌ها"
              className="relative inline-flex items-center justify-center w-10 h-10 lg:w-auto lg:px-gutter-lg lg:gap-gutter-xs rounded-full bg-surface-card border border-line card-elevated text-ink transition-colors duration-state-change hover:border-accent whitespace-nowrap shrink-0"
            >
              <MaterialIcon name="notifications" className="text-title-md" />
              <span className="hidden lg:inline font-label text-label-sm">اعلان‌ها</span>
              {unreadCount > 0 && (
                <span className="font-label text-label-sm text-warning tabular-nums">
                  {toPersianDigits(unreadCount)}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Greeting Banner */}
        <section className="relative z-10 px-page-margin lg:px-0 pt-gutter-sm pb-gutter-lg flex items-center gap-gutter-md">
          <UserAvatar src={authUser?.avatarUrl} name={currentUserName} size="lg" />
          <div className="flex flex-col min-w-0">
            <h1 className="font-headline text-display-lg-mobile lg:text-display-lg text-ink mb-gutter-xs text-balance">
              سلام، {currentUserName}
            </h1>
            <p className="font-body text-body-md lg:text-body-lg text-ink-muted tabular-nums">
              {orders.length > 0
                ? `${toPersianDigits(orders.length)} سفارش ثبت‌شده در مسیر واردات از دبی به ایران`
                : 'هنوز سفارشی برای حساب شما ثبت نشده است'}
            </p>
          </div>
        </section>
      </div>

      {/* Main Content */}
      <main className="relative z-10 px-page-margin lg:px-0 flex flex-col gap-gutter-xl flex-1">
        {/* Desktop Split: Quick Tracking Card + Fleet Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-stretch">
          {/* Dominant High-Contrast Quick Tracking Card */}
          <section className="lg:col-span-5 rounded-xl bg-cta text-on-cta p-gutter-lg lg:p-gutter-xl flex flex-col justify-between gap-gutter-md shadow-xl">
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex items-center justify-between gap-gutter-md pb-gutter-sm border-b border-on-cta-border">
                <div className="flex items-center gap-gutter-md">
                  <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-on-cta/12 text-on-cta-accent shrink-0">
                    <MaterialIcon name="directions_boat" className="text-title-md" />
                  </span>
                  <div className="flex flex-col">
                    <span className="font-label text-label-sm text-on-cta-muted">مبدأ ارسال</span>
                    <span className="font-title text-title-md text-on-cta">
                      دبی، امارات متحده عربی
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-gutter-md pt-gutter-xs">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-on-cta/12 text-on-cta shrink-0">
                  <MaterialIcon name="pin" className="text-title-md" />
                </span>
                <div className="flex flex-col flex-1 min-w-0">
                  <label
                    htmlFor="quick-vin-input"
                    className="font-label text-label-sm text-on-cta-muted"
                  >
                    شماره شاسی (VIN) یا کد سفارش
                  </label>
                  <div className="flex items-center gap-gutter-xs">
                    <input
                      id="quick-vin-input"
                      type="text"
                      dir="ltr"
                      value={quickQuery}
                      onChange={(e) => setQuickQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') trackOrderByQuery(quickQuery);
                      }}
                      placeholder="ORD-1403-0042"
                      className="w-full bg-transparent border-0 p-0 font-title text-title-md text-on-cta text-left tabular-nums placeholder:text-on-cta-muted focus:ring-0 focus:outline-none"
                    />
                    {quickQuery && (
                      <button
                        type="button"
                        onClick={() => setQuickQuery('')}
                        aria-label="پاک کردن عبارت"
                        className="text-on-cta-muted hover:text-on-cta transition-colors shrink-0"
                      >
                        <MaterialIcon name="close" className="text-body-md" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-gutter-md pt-gutter-xs border-t border-on-cta-border">
              <div className="flex items-center gap-gutter-xs">
                <MaterialIcon name="calendar_today" className="text-title-md text-on-cta-muted" />
                <span className="font-label text-label-sm text-on-cta tabular-nums">
                  {getCurrentPersianDate()}
                </span>
              </div>
              <div className="flex items-center gap-gutter-xs">
                <MaterialIcon name="directions_car" className="text-title-md text-on-cta-muted" />
                <span className="font-label text-label-sm text-on-cta tabular-nums">
                  {toPersianDigits(orders.length)} خودروی ثبت‌شده
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => trackOrderByQuery(quickQuery)}
              className="w-full inline-flex items-center justify-center rounded-full bg-on-cta text-cta py-gutter-md px-gutter-xl font-label text-label-lg transition-opacity duration-state-change hover:opacity-90"
            >
              <span>پیگیری سفارش</span>
            </button>
          </section>

          {/* Fleet Summary & Quick Shortcuts */}
          <section className="lg:col-span-7 rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg lg:p-gutter-xl flex flex-col justify-between gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-title text-title-md lg:text-title-lg text-ink">
                خلاصه وضعیت ناوگان شما
              </h2>
              <span className="font-label text-label-sm text-success tabular-nums">
                {toPersianDigits(avgProgress)}٪ پیشرفت کل
              </span>
            </div>

            <div className="grid grid-cols-3 gap-gutter-sm lg:gap-gutter-md text-center">
              <div className="rounded-md bg-surface-subtle border border-line p-gutter-sm lg:p-gutter-lg flex flex-col gap-gutter-xs">
                <span className="font-headline text-title-lg lg:text-headline-md text-warning tabular-nums">
                  {toPersianDigits(inCustomsCount)}
                </span>
                <span className="font-label text-label-sm text-ink-muted">در گمرک</span>
              </div>
              <div className="rounded-md bg-surface-subtle border border-line p-gutter-sm lg:p-gutter-lg flex flex-col gap-gutter-xs">
                <span className="font-headline text-title-lg lg:text-headline-md text-brand tabular-nums">
                  {toPersianDigits(inTransitCount)}
                </span>
                <span className="font-label text-label-sm text-ink-muted">حمل داخلی</span>
              </div>
              <div className="rounded-md bg-surface-subtle border border-line p-gutter-sm lg:p-gutter-lg flex flex-col gap-gutter-xs">
                <span className="font-headline text-title-lg lg:text-headline-md text-success tabular-nums">
                  {toPersianDigits(deliveredCount)}
                </span>
                <span className="font-label text-label-sm text-ink-muted">تحویل‌شده</span>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-line">
              {latestNotif && (
                <button
                  type="button"
                  onClick={() => navigate('notifications')}
                  className="flex items-center justify-between gap-gutter-sm text-right hover:opacity-85 transition-opacity"
                >
                  <span className="font-label text-label-sm text-ink truncate">
                    آخرین اعلان: {latestNotif.title}
                  </span>
                  <span className="font-label text-label-sm text-warning tabular-nums shrink-0">
                    {latestNotif.timestamp}
                  </span>
                </button>
              )}
              <div className="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs">
                <button
                  type="button"
                  onClick={() => navigate('support')}
                  className="rounded-full bg-surface-subtle border border-line px-gutter-lg py-gutter-xs font-label text-label-sm text-ink hover:border-accent transition-colors whitespace-nowrap"
                >
                  ارسال تیکت پشتیبانی
                </button>
                <button
                  type="button"
                  onClick={() => navigate('profile')}
                  className="rounded-full bg-surface-subtle border border-line px-gutter-lg py-gutter-xs font-label text-label-sm text-brand hover:border-accent transition-colors whitespace-nowrap"
                >
                  تنظیمات ربات بله
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Active Orders Section */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-title-lg text-ink">سفارش‌های فعال</h2>
            {orders.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('orders')}
                className="font-label text-label-sm text-ink-muted hover:text-brand transition-colors duration-state-change"
              >
                مشاهده همه
              </button>
            )}
          </div>

          {orders.length === 0 ? (
            <EmptyState
              icon="directions_car"
              title="سفارش فعالی برای نمایش وجود ندارد"
              description="پس از ثبت سفارش توسط کارشناس فروش، پرونده واردات و خط زمانی ۶ مرحله‌ای خودرو در این بخش نمایش داده می‌شود."
              actionLabel="ارتباط با پشتیبانی"
              onAction={() => navigate('support')}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
              {(activeOrders.length > 0 ? activeOrders : orders).slice(0, 6).map((order) => {
                const pct = getStagePercentage(order.currentStage);
                const stageLabel = STAGE_SHORT_LABELS[order.currentStage] ?? 'در جریان';
                const statusColor =
                  order.currentStage === 6
                    ? 'text-success'
                    : order.currentStage === 4
                      ? 'text-warning'
                      : 'text-brand';

                return (
                  <button
                    key={order.id}
                    type="button"
                    onClick={() => navigate('order-tracking', { orderId: order.id })}
                    className="text-right rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex flex-col justify-between gap-gutter-md transition-colors duration-state-change hover:border-accent"
                  >
                    <SafeImage
                      src={order.imageUrl}
                      alt={order.vehicleModel}
                      className="w-full h-36 object-cover rounded-md border border-line"
                    />
                    <div className="flex items-start justify-between gap-gutter-sm w-full">
                      <div className="flex flex-col gap-gutter-xs min-w-0">
                        <h3 className="font-title text-title-md text-ink truncate">
                          {order.vehicleModel}
                        </h3>
                        <div className="flex items-center gap-1.5 font-label text-label-sm text-ink-muted tabular-nums truncate">
                          <span>{order.vehicleColor}</span>
                          <span aria-hidden="true">·</span>
                          <span className="bidi-ltr">{order.id}</span>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 font-label text-label-sm shrink-0 whitespace-nowrap ${statusColor}`}
                      >
                        <MaterialIcon
                          name={
                            order.currentStage === 6
                              ? 'verified'
                              : order.currentStage === 4
                                ? 'gavel'
                                : 'local_shipping'
                          }
                          className="text-body-md"
                        />
                        <span>{stageLabel}</span>
                      </span>
                    </div>

                    {/* 6-Point Progress Bar */}
                    <div className="flex flex-col gap-gutter-xs w-full">
                      <div className="flex items-center justify-between text-label-sm font-label">
                        <span className="text-ink-muted tabular-nums">
                          مرحله {toPersianDigits(order.currentStage)} از ۶
                        </span>
                        <span className="text-brand tabular-nums">{toPersianDigits(pct)}٪</span>
                      </div>
                      <div className="grid grid-cols-6 gap-gutter-xs items-center">
                        {[1, 2, 3, 4, 5, 6].map((step) => {
                          const isDone = step < order.currentStage;
                          const isCurrent = step === order.currentStage;
                          return (
                            <span
                              key={step}
                              className={`h-1.5 rounded-full ${
                                isDone
                                  ? 'bg-accent'
                                  : isCurrent
                                    ? order.currentStage === 6
                                      ? 'bg-success'
                                      : 'bg-warning'
                                    : 'bg-surface-elevated'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-gutter-xs border-t border-line w-full">
                      <span className="font-label text-label-sm text-ink-muted tabular-nums">
                        به‌روزرسانی: {order.updatedAt}
                      </span>
                      <span className="font-label text-label-sm text-ink flex items-center gap-gutter-xs whitespace-nowrap">
                        مشاهده جزئیات
                        <MaterialIcon name="arrow_back" className="text-body-md" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
