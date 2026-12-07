import React, { useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { MaterialIcon } from '../components/MaterialIcon';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { toPersianDigits } from '../utils/persian';

export function AdminShipmentsScreen() {
  const {
    shipments,
    createShipment,
    cycleShipmentStatus,
    deleteShipment,
    isMutating,
    staffRole,
    navigate,
  } = useApp();
  const [showModal, setShowModal] = useState(false);
  const [filter, setFilter] = useState<'all' | 'customs' | 'in_transit' | 'delivered'>('all');

  const [trackingCode, setTrackingCode] = useState('MSCU1239800');
  const [type, setType] = useState<'sea' | 'domestic'>('sea');
  const [route, setRoute] = useState('مبدأ: دبی (جبل‌علی) ← مقصد: بندر شهید رجایی');
  const [orderId, setOrderId] = useState('ORD-1403-0042');
  const [status, setStatus] = useState<'customs' | 'in_transit' | 'delivered'>('customs');
  const [formError, setFormError] = useState('');

  const totalCount = shipments.length;
  const customsCount = shipments.filter((s) => s.status === 'customs').length;
  const deliveredCount = shipments.filter((s) => s.status === 'delivered').length;

  const visibleShipments =
    filter === 'all' ? shipments : shipments.filter((s) => s.status === filter);

  const statusConfig: Record<string, { label: string; cls: string }> = {
    customs: {
      label: 'در گمرک',
      cls: 'bg-warning/12 border border-warning/30 text-warning hover:bg-warning/20',
    },
    in_transit: {
      label: 'در حال ارسال',
      cls: 'bg-surface-elevated border border-line text-brand hover:border-accent',
    },
    delivered: {
      label: 'تحویل‌شده',
      cls: 'bg-success text-on-success border border-success',
    },
  };

  const openModal = () => {
    setFormError('');
    setShowModal(true);
  };

  const closeModal = () => {
    setFormError('');
    setShowModal(false);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!trackingCode.trim() || !orderId.trim() || !route.trim()) {
      setFormError('شماره بارنامه، مسیر حرکت و کد سفارش متصل الزامی است.');
      return;
    }
    await createShipment({
      trackingCode: trackingCode.trim(),
      type,
      route: route.trim(),
      orderId: orderId.trim(),
      status,
    });
    setShowModal(false);
  };

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col justify-between pb-24 lg:pb-10">
      <PageHeader
        title="مدیریت محموله‌ها"
        kicker="پنل مدیریت عملیات"
        showThemeToggle
        actions={
          <button
            type="button"
            onClick={openModal}
            className="inline-flex items-center gap-gutter-xs rounded-full bg-cta text-on-cta px-gutter-lg py-gutter-sm font-label text-label-sm hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            <MaterialIcon name="add" className="text-title-md" />
            <span>محموله جدید</span>
          </button>
        }
      />

      <main className="px-page-margin lg:px-0 flex flex-col gap-gutter-lg flex-1">
        {/* Shipment KPI Row */}
        <section className="grid grid-cols-3 gap-gutter-sm lg:gap-gutter-md">
          <div className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">کل محموله‌ها</span>
            <span className="font-headline text-title-lg lg:text-headline-md text-ink tabular-nums">
              {toPersianDigits(totalCount)}
            </span>
          </div>
          <div className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">در گمرک</span>
            <span className="font-headline text-title-lg lg:text-headline-md text-warning tabular-nums">
              {toPersianDigits(customsCount)}
            </span>
          </div>
          <div className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">تحویل‌شده</span>
            <span className="font-headline text-title-lg lg:text-headline-md text-success tabular-nums">
              {toPersianDigits(deliveredCount)}
            </span>
          </div>
        </section>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-gutter-xs overflow-x-auto pb-gutter-xs">
          {[
            { key: 'all' as const, label: 'همه محموله‌ها' },
            { key: 'customs' as const, label: 'در گمرک' },
            { key: 'in_transit' as const, label: 'در حال ارسال' },
            { key: 'delivered' as const, label: 'تحویل‌شده' },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`rounded-full px-gutter-md py-gutter-xs font-label text-label-sm shrink-0 whitespace-nowrap transition-colors ${
                filter === f.key
                  ? 'bg-cta text-on-cta'
                  : 'bg-surface-card border border-line text-ink-muted hover:border-accent'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {visibleShipments.length === 0 ? (
          <EmptyState
            icon="local_shipping"
            title={
              filter === 'all'
                ? 'هیچ محموله‌ای در سامانه ثبت نشده است'
                : 'محموله‌ای با این وضعیت یافت نشد'
            }
            description={
              filter === 'all'
                ? 'برای آغاز ردیابی بارنامه‌های دریایی یا حمل داخلی، اولین محموله را ثبت کنید.'
                : 'فیلتر وضعیت را تغییر دهید یا یک محموله جدید به شبکه حمل‌ونقل اضافه کنید.'
            }
            actionLabel={filter === 'all' ? 'ثبت محموله جدید' : 'نمایش همه محموله‌ها'}
            onAction={() => (filter === 'all' ? openModal() : setFilter('all'))}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
            {visibleShipments.map((shp) => {
              const badge = statusConfig[shp.status] ?? statusConfig.customs;
              return (
                <article
                  key={shp.id}
                  className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex flex-col justify-between gap-gutter-md hover:border-accent transition-colors"
                >
                  <div className="flex items-start justify-between gap-gutter-sm">
                    <div className="flex flex-col gap-gutter-xs min-w-0">
                      <span className="font-label text-label-sm text-ink-muted">
                        {shp.type === 'sea' ? 'حمل دریایی بین‌المللی' : 'حمل داخلی ایران'}
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate('admin-order-detail', { orderId: shp.orderId })}
                        className="bidi-ltr font-title text-title-md text-ink tabular-nums hover:text-brand transition-colors text-right truncate"
                      >
                        {shp.trackingCode}
                      </button>
                    </div>

                    <div className="flex items-center gap-gutter-xs shrink-0">
                      <button
                        type="button"
                        disabled={isMutating}
                        onClick={() => void cycleShipmentStatus(shp.id)}
                        title="تغییر مرحله وضعیت محموله"
                        className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm transition-colors disabled:opacity-60 whitespace-nowrap ${badge.cls}`}
                      >
                        {badge.label}
                      </button>
                      {(staffRole === 'admin' || staffRole === 'transport_operator') && (
                        <button
                          type="button"
                          disabled={isMutating}
                          aria-label={`حذف محموله ${shp.trackingCode}`}
                          onClick={() => void deleteShipment(shp.id)}
                          className="w-9 h-9 rounded-full bg-danger/12 text-danger hover:bg-danger hover:text-on-danger inline-flex items-center justify-center transition-colors disabled:opacity-50"
                        >
                          <MaterialIcon name="delete" className="text-body-md" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="font-body text-body-md text-ink-muted leading-relaxed">
                    {shp.route}
                  </p>

                  <div className="flex items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-line font-label text-label-sm text-ink-muted tabular-nums">
                    <button
                      type="button"
                      onClick={() => navigate('admin-order-detail', { orderId: shp.orderId })}
                      className="inline-flex items-center gap-gutter-xs hover:text-brand transition-colors min-w-0 truncate"
                    >
                      <span>سفارش متصل:</span>
                      <span className="bidi-ltr text-ink">{shp.orderId}</span>
                    </button>
                    <span className="shrink-0">{shp.date}</span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <Modal
        open={showModal}
        onClose={closeModal}
        title="ثبت محموله جدید"
        subtitle="اتصال بارنامه دریایی یا داخلی به پرونده سفارش"
        icon="local_shipping"
      >
        <form onSubmit={handleAdd} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">
              شماره بارنامه یا کد حمل <span className="text-danger">*</span>
            </span>
            <input
              type="text"
              dir="ltr"
              value={trackingCode}
              onChange={(e) => {
                setTrackingCode(e.target.value);
                setFormError('');
              }}
              placeholder="MSCU1239800"
              className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink text-left tabular-nums focus:border-accent focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">نوع حمل</span>
            <select
              value={type}
              onChange={(e) => {
                const nextType = e.target.value as 'sea' | 'domestic';
                setType(nextType);
                setRoute(
                  nextType === 'sea'
                    ? 'مبدأ: دبی (جبل‌علی) ← مقصد: بندر شهید رجایی'
                    : 'مبدأ: بندرعباس ← مقصد: تهران'
                );
              }}
              className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink focus:border-accent focus:outline-none"
            >
              <option value="sea">حمل دریایی بین‌المللی</option>
              <option value="domestic">حمل داخلی ایران</option>
            </select>
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">
              مسیر حرکت <span className="text-danger">*</span>
            </span>
            <input
              type="text"
              value={route}
              onChange={(e) => {
                setRoute(e.target.value);
                setFormError('');
              }}
              placeholder="مبدأ ← مقصد"
              className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink focus:border-accent focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-ink-muted">
                کد سفارش متصل <span className="text-danger">*</span>
              </span>
              <input
                type="text"
                dir="ltr"
                value={orderId}
                onChange={(e) => {
                  setOrderId(e.target.value);
                  setFormError('');
                }}
                placeholder="ORD-1403-0042"
                className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink text-left tabular-nums focus:border-accent focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-ink-muted">وضعیت اولیه</span>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as 'customs' | 'in_transit' | 'delivered')
                }
                className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink focus:border-accent focus:outline-none"
              >
                <option value="customs">در گمرک</option>
                <option value="in_transit">در حال ارسال</option>
                <option value="delivered">تحویل‌شده</option>
              </select>
            </label>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-md bg-danger/10 border border-danger/30 px-gutter-md py-gutter-xs font-label text-label-sm text-danger"
            >
              {formError}
            </div>
          )}

          <div className="flex items-center gap-gutter-sm pt-gutter-xs">
            <button
              type="submit"
              disabled={isMutating}
              className="flex-1 rounded-full bg-cta text-on-cta py-gutter-sm px-gutter-lg font-label text-label-sm hover:opacity-90 transition-opacity disabled:opacity-60"
            >
              {isMutating ? 'در حال ثبت...' : 'ثبت محموله'}
            </button>
            <button
              type="button"
              onClick={closeModal}
              className="rounded-full bg-surface-elevated border border-line text-ink py-gutter-sm px-gutter-lg font-label text-label-sm hover:border-accent transition-colors"
            >
              انصراف
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
