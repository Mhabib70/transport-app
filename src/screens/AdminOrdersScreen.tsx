import React, { useMemo, useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { MaterialIcon, SafeImage } from '../components/MaterialIcon';
import { PageHeader } from '../components/PageHeader';
import { UserAvatar } from '../components/UserAvatar';
import { useApp } from '../context/AppContext';
import { CUSTOMS_LABELS, STAGE_SHORT_LABELS, toPersianDigits } from '../utils/persian';

export function AdminOrdersScreen() {
  const {
    orders,
    staffRole,
    deleteOrder,
    navigate,
    adminOrderStageFilter,
    setAdminOrderStageFilter,
  } = useApp();
  const [searchQuery, setSearchQuery] = useState('');
  const canDeleteOrder = staffRole === 'admin';

  const stageTabs: { key: number | 'all'; label: string }[] = [
    { key: 'all', label: 'همه' },
    { key: 1, label: 'ثبت' },
    { key: 2, label: 'دبی' },
    { key: 3, label: 'دریایی' },
    { key: 4, label: 'گمرک' },
    { key: 5, label: 'داخلی' },
    { key: 6, label: 'تحویل' },
  ];

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      if (adminOrderStageFilter !== 'all' && o.currentStage !== adminOrderStageFilter) {
        return false;
      }
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      return (
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.vehicleModel.toLowerCase().includes(q) ||
        o.vin.toLowerCase().includes(q)
      );
    });
  }, [orders, searchQuery, adminOrderStageFilter]);

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col justify-between pb-24 lg:pb-10">
      <PageHeader
        title="مدیریت سفارشات"
        kicker="پنل مدیریت عملیات"
        showThemeToggle
        actions={
          <button
            type="button"
            onClick={() => navigate('admin-order-new', { editOrderId: null })}
            className="inline-flex items-center gap-gutter-xs rounded-full bg-cta text-on-cta px-gutter-lg py-gutter-sm font-label text-label-sm hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            <MaterialIcon name="add" className="text-title-md" />
            <span>سفارش جدید</span>
          </button>
        }
      />

      <main className="px-page-margin lg:px-0 flex flex-col gap-gutter-lg flex-1">
        {/* Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-md">
          <div className="relative flex items-center lg:w-96">
            <MaterialIcon
              name="search"
              className="absolute right-3.5 text-ink-muted text-title-md"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجو بر اساس کد سفارش، مشتری یا VIN..."
              className="w-full rounded-full bg-surface-card border border-line card-elevated pr-10 pl-10 py-gutter-sm font-body text-body-md text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="پاک کردن جستجو"
                className="absolute left-3.5 text-ink-muted hover:text-ink transition-colors"
              >
                <MaterialIcon name="close" className="text-body-md" />
              </button>
            )}
          </div>

          {/* Stage Filter Tabs */}
          <div className="flex items-center gap-gutter-xs overflow-x-auto pb-gutter-xs lg:pb-0">
            {stageTabs.map((tab) => (
              <button
                key={String(tab.key)}
                type="button"
                onClick={() => setAdminOrderStageFilter(tab.key)}
                className={`rounded-full px-gutter-md py-gutter-xs font-label text-label-sm shrink-0 whitespace-nowrap transition-colors ${
                  adminOrderStageFilter === tab.key
                    ? 'bg-cta text-on-cta'
                    : 'bg-surface-card border border-line text-ink-muted hover:border-accent'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <section>
          {filtered.length === 0 ? (
            <EmptyState
              icon="list_alt"
              title="سفارشی در این مرحله یا جستجو یافت نشد"
              description="فیلتر مرحله یا عبارت جستجو را پاک کنید تا تمامی پرونده‌های واردات نمایش داده شوند."
              actionLabel="نمایش همه سفارشات"
              onAction={() => {
                setAdminOrderStageFilter('all');
                setSearchQuery('');
              }}
            />
          ) : (
            <>
              {/* Mobile Card View with Delete Affordance */}
              <div className="flex flex-col gap-gutter-md md:hidden">
                {filtered.map((order) => {
                  const isDelivered = order.currentStage === 6;
                  return (
                    <div
                      key={order.id}
                      className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex flex-col gap-gutter-sm hover:border-accent transition-colors"
                    >
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <button
                          type="button"
                          onClick={() => navigate('admin-order-detail', { orderId: order.id })}
                          className="bidi-ltr font-title text-title-md text-ink tabular-nums text-right hover:text-brand transition-colors"
                        >
                          {order.id}
                        </button>
                        <div className="flex items-center gap-gutter-xs shrink-0">
                          <span
                            className={`font-label text-label-sm tabular-nums whitespace-nowrap ${
                              isDelivered ? 'text-success' : 'text-brand'
                            }`}
                          >
                            {isDelivered
                              ? 'تحویل‌شده'
                              : `مرحله ${toPersianDigits(order.currentStage)} از ۶`}
                          </span>
                          {canDeleteOrder && (
                            <button
                              type="button"
                              aria-label={`حذف سفارش ${order.id}`}
                              onClick={() => void deleteOrder(order.id)}
                              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-danger/12 text-danger hover:bg-danger hover:text-on-danger transition-colors"
                            >
                              <MaterialIcon name="delete" className="text-body-md" />
                            </button>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('admin-order-detail', { orderId: order.id })}
                        className="text-right flex items-center gap-gutter-sm"
                      >
                        <SafeImage
                          src={order.imageUrl}
                          alt={order.vehicleModel}
                          className="w-16 h-12 rounded-md object-cover border border-line shrink-0"
                        />
                        <div className="flex flex-col gap-gutter-xs min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <UserAvatar
                              src={order.customerAvatarUrl}
                              name={order.customerName}
                              size="xs"
                            />
                            <span className="font-body text-body-md text-ink truncate">
                              {order.customerName} · {order.vehicleModel} ({order.vehicleColor})
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-label-sm font-label text-ink-muted tabular-nums w-full">
                            <span>
                              {order.currentStage === 4
                                ? `${CUSTOMS_LABELS[order.customsStatus]} · ${order.vin}`
                                : STAGE_SHORT_LABELS[order.currentStage]}
                            </span>
                            <span>{order.updatedAt}</span>
                          </div>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Desktop & Tablet Full-Width Table View */}
              <div className="hidden md:block rounded-lg bg-surface-card border border-line card-elevated overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse">
                    <thead>
                      <tr className="border-b border-line bg-surface-subtle text-ink-muted font-label text-label-sm">
                        <th className="py-gutter-md px-gutter-lg font-medium">کد سفارش</th>
                        <th className="py-gutter-md px-gutter-lg font-medium">مشتری</th>
                        <th className="py-gutter-md px-gutter-lg font-medium">خودرو و شماره شاسی</th>
                        <th className="py-gutter-md px-gutter-lg font-medium">مرحله فعلی</th>
                        <th className="py-gutter-md px-gutter-lg font-medium">وضعیت گمرکی</th>
                        <th className="py-gutter-md px-gutter-lg font-medium">به‌روزرسانی</th>
                        <th className="py-gutter-md px-gutter-lg font-medium text-left">عملیات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {filtered.map((order) => {
                        const isDelivered = order.currentStage === 6;
                        return (
                          <tr
                            key={order.id}
                            onClick={() => navigate('admin-order-detail', { orderId: order.id })}
                            className="cursor-pointer hover:bg-surface-subtle transition-colors"
                          >
                            <td className="py-gutter-md px-gutter-lg font-title text-label-lg text-ink tabular-nums whitespace-nowrap">
                              <span className="bidi-ltr">{order.id}</span>
                            </td>
                            <td className="py-gutter-md px-gutter-lg">
                              <div className="flex items-center gap-gutter-sm">
                                <UserAvatar
                                  src={order.customerAvatarUrl}
                                  name={order.customerName}
                                  size="sm"
                                />
                                <div className="flex flex-col min-w-0">
                                  <span className="font-body text-body-md text-ink truncate">
                                    {order.customerName}
                                  </span>
                                  <span className="bidi-ltr font-label text-label-sm text-ink-muted text-right truncate">
                                    {order.customerEmail}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="py-gutter-md px-gutter-lg">
                              <div className="flex items-center gap-gutter-sm">
                                <SafeImage
                                  src={order.imageUrl}
                                  alt={order.vehicleModel}
                                  className="w-16 h-12 rounded-md object-cover border border-line shrink-0"
                                />
                                <div className="flex flex-col min-w-0">
                                  <span className="font-body text-body-md text-ink truncate">
                                    {order.vehicleModel} ({order.vehicleColor})
                                  </span>
                                  <span className="bidi-ltr font-label text-label-sm text-ink-muted tabular-nums text-right truncate">
                                    {order.vin}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="py-gutter-md px-gutter-lg whitespace-nowrap">
                              <span
                                className={`font-label text-label-sm tabular-nums ${
                                  isDelivered ? 'text-success' : 'text-brand'
                                }`}
                              >
                                {isDelivered
                                  ? 'تحویل‌شده'
                                  : `مرحله ${toPersianDigits(order.currentStage)} از ۶ · ${STAGE_SHORT_LABELS[order.currentStage]}`}
                              </span>
                            </td>
                            <td className="py-gutter-md px-gutter-lg font-label text-label-sm whitespace-nowrap">
                              <span
                                className={
                                  order.customsStatus === 'green'
                                    ? 'text-success'
                                    : order.customsStatus === 'red'
                                      ? 'text-danger'
                                      : 'text-warning'
                                }
                              >
                                {CUSTOMS_LABELS[order.customsStatus]}
                              </span>
                            </td>
                            <td className="py-gutter-md px-gutter-lg font-label text-label-sm text-ink-muted tabular-nums whitespace-nowrap">
                              {order.updatedAt}
                            </td>
                            <td className="py-gutter-md px-gutter-lg text-left whitespace-nowrap">
                              <div className="inline-flex items-center gap-gutter-sm">
                                <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-brand">
                                  مدیریت
                                  <MaterialIcon name="arrow_back" className="text-body-md" />
                                </span>
                                {canDeleteOrder && (
                                  <button
                                    type="button"
                                    aria-label={`حذف سفارش ${order.id}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      void deleteOrder(order.id);
                                    }}
                                    className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-danger/12 text-danger hover:bg-danger hover:text-on-danger transition-colors"
                                  >
                                    <MaterialIcon name="delete" className="text-body-md" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
