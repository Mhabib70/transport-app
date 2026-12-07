import React from 'react';
import { MaterialIcon } from '../components/MaterialIcon';
import { useApp } from '../context/AppContext';
import { toPersianDigits } from '../utils/persian';

export function NotFoundScreen() {
  const { orders, navigate } = useApp();

  return (
    <div className="min-h-screen w-full max-w-2xl mx-auto bg-canvas flex flex-col justify-between px-page-margin py-gutter-xl">
      <header className="flex items-center justify-center pt-gutter-md">
        <span className="font-headline text-title-md text-brand">رهگیری واردات خودرو</span>
      </header>

      <main className="my-auto flex flex-col items-center text-center gap-gutter-lg py-section">
        <span className="w-16 h-16 rounded-full bg-surface-card border border-line card-elevated inline-flex items-center justify-center text-brand">
          <MaterialIcon name="error_outline" className="text-headline-lg" />
        </span>
        <div className="flex flex-col gap-gutter-sm">
          <h1 className="font-headline text-display-lg-mobile lg:text-display-lg text-ink tabular-nums">
            ۴۰۴
          </h1>
          <h2 className="font-headline text-title-lg lg:text-headline-md text-ink text-balance">
            صفحه مورد نظر یافت نشد
          </h2>
          <p className="font-body text-body-md text-ink-muted max-w-md">
            نشانی واردشده معتبر نیست یا این بخش به مسیر دیگری منتقل شده است.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('dashboard')}
          className="inline-flex items-center justify-center rounded-full bg-cta text-on-cta py-gutter-md px-gutter-xl font-label text-label-lg transition-opacity duration-state-change hover:opacity-90"
        >
          <span>بازگشت به داشبورد</span>
        </button>

        {orders.length > 0 && (
          <section className="w-full rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex flex-col gap-gutter-sm text-right mt-gutter-md">
            <span className="font-title text-title-md text-ink">
              دسترسی سریع به سفارش‌های فعال
            </span>
            {orders.slice(0, 2).map((order, idx) => (
              <button
                key={order.id}
                type="button"
                onClick={() => navigate('order-tracking', { orderId: order.id })}
                className={`flex items-center justify-between py-gutter-xs text-right ${
                  idx === 0 ? 'border-b border-line' : ''
                }`}
              >
                <span className="font-body text-body-md text-ink">
                  {order.vehicleModel} (<span className="bidi-ltr">{order.id}</span>)
                </span>
                <span className="font-label text-label-sm text-brand tabular-nums">
                  مرحله {toPersianDigits(order.currentStage)} از ۶
                </span>
              </button>
            ))}
          </section>
        )}
      </main>

      <div className="h-4" />
    </div>
  );
}
