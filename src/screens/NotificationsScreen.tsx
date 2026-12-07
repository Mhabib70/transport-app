import React, { useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { MaterialIcon } from '../components/MaterialIcon';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { toPersianDigits } from '../utils/persian';

export function NotificationsScreen() {
  const { notifications, markNotificationRead, markAllNotificationsRead, navigate, goBack } =
    useApp();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const unreadCount = notifications.filter((n) => !n.read).length;
  const smsCount = notifications.filter((n) => n.channel === 'sms').length;
  const baleCount = notifications.filter((n) => n.channel === 'bale').length;
  const emailCount = notifications.filter((n) => n.channel === 'email').length;

  const visibleList =
    filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  const channelLabel: Record<string, string> = {
    sms: 'پیامک',
    bale: 'ربات بله',
    email: 'ایمیل',
  };

  const channelIcon: Record<string, string> = {
    sms: 'sms',
    bale: 'chat',
    email: 'mail',
  };

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col justify-between pb-24 lg:pb-10">
      <PageHeader
        title="اعلان‌ها"
        kicker="گزارش رویدادهای سامانه"
        onBack={goBack}
        showThemeToggle
        actions={
          unreadCount > 0 ? (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded-full bg-warning text-on-warning font-label text-label-sm tabular-nums whitespace-nowrap hover:opacity-90 transition-opacity"
            >
              خواندن همه ({toPersianDigits(unreadCount)})
            </button>
          ) : undefined
        }
      />

      <main className="px-page-margin lg:px-0 flex flex-col gap-gutter-lg flex-1">
        {/* Channel Stats Row */}
        <section className="grid grid-cols-3 gap-gutter-sm lg:gap-gutter-md text-center">
          <div className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-sm lg:p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-headline text-title-lg lg:text-headline-md text-warning tabular-nums">
              {toPersianDigits(smsCount)}
            </span>
            <span className="font-label text-label-sm text-ink-muted">پیامک</span>
          </div>
          <div className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-sm lg:p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-headline text-title-lg lg:text-headline-md text-brand tabular-nums">
              {toPersianDigits(baleCount)}
            </span>
            <span className="font-label text-label-sm text-ink-muted">ربات بله</span>
          </div>
          <div className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-sm lg:p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-headline text-title-lg lg:text-headline-md text-success tabular-nums">
              {toPersianDigits(emailCount)}
            </span>
            <span className="font-label text-label-sm text-ink-muted">ایمیل</span>
          </div>
        </section>

        {/* Filter Pills */}
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`rounded-full px-gutter-lg py-gutter-sm font-label text-label-sm transition-colors whitespace-nowrap ${
                filter === 'all'
                  ? 'bg-cta text-on-cta'
                  : 'bg-surface-card border border-line text-ink-muted hover:border-accent'
              }`}
            >
              همه ({toPersianDigits(notifications.length)})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`rounded-full px-gutter-lg py-gutter-sm font-label text-label-sm transition-colors whitespace-nowrap ${
                filter === 'unread'
                  ? 'bg-cta text-on-cta'
                  : 'bg-surface-card border border-line text-ink-muted hover:border-accent'
              }`}
            >
              خوانده‌نشده ({toPersianDigits(unreadCount)})
            </button>
          </div>
        </div>

        {/* Notifications List */}
        <section>
          {visibleList.length === 0 ? (
            <EmptyState
              icon="notifications_off"
              title={
                filter === 'unread'
                  ? 'اعلان خوانده‌نشده‌ای وجود ندارد'
                  : 'هنوز اعلانی ثبت نشده است'
              }
              description={
                filter === 'unread'
                  ? 'همه اعلان‌های مربوط به سفارش‌های شما مطالعه شده‌اند.'
                  : 'با پیشرفت مراحل واردات و ترخیص گمرکی، اعلان‌های پیامکی و بله اینجا نمایش داده می‌شوند.'
              }
              actionLabel={filter === 'unread' ? 'نمایش همه اعلان‌ها' : undefined}
              onAction={filter === 'unread' ? () => setFilter('all') : undefined}
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-md">
              {visibleList.map((notif) => (
                <button
                  key={notif.id}
                  type="button"
                  onClick={() => {
                    markNotificationRead(notif.id);
                    if (notif.orderId) {
                      navigate('order-tracking', { orderId: notif.orderId });
                    }
                  }}
                  className={`text-right rounded-lg bg-surface-card card-elevated p-gutter-lg flex items-start gap-gutter-md transition-colors ${
                    !notif.read
                      ? 'border border-accent'
                      : 'border border-line hover:border-line-strong'
                  }`}
                >
                  <span
                    className={`w-10 h-10 rounded-full bg-surface-subtle border border-line inline-flex items-center justify-center shrink-0 ${
                      !notif.read
                        ? notif.channel === 'sms'
                          ? 'text-warning'
                          : 'text-brand'
                        : 'text-ink-muted'
                    }`}
                  >
                    <MaterialIcon
                      name={channelIcon[notif.channel] ?? 'notifications'}
                      className="text-title-md"
                    />
                  </span>
                  <div className="flex-1 flex flex-col gap-gutter-xs min-w-0">
                    <div className="flex items-center justify-between gap-gutter-sm">
                      <h2 className="font-title text-label-lg text-ink truncate">{notif.title}</h2>
                      {!notif.read && (
                        <span className="font-label text-label-sm text-warning shrink-0 whitespace-nowrap">
                          جدید
                        </span>
                      )}
                    </div>
                    <p className="font-body text-body-md text-ink-muted">{notif.message}</p>
                    <div className="flex items-center gap-1.5 font-label text-label-sm text-ink-muted tabular-nums">
                      <span>{channelLabel[notif.channel]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{notif.timestamp}</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
