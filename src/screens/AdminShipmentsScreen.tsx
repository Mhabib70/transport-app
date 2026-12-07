import React, { useState } from 'react';
import { EmptyState } from '../components/EmptyState';
import { MaterialIcon } from '../components/MaterialIcon';
import { Modal } from '../components/Modal';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';

export function AdminShipmentsScreen() {
  const {
    shipments,
    createShipment,
    cycleShipmentStatus,
    deleteShipment,
    isMutating,
    staffRole,
    navigate,
    t,
    formatNumber,
    localizeText,
  } = useApp();
  const [showModal, setShowModal] = useState(false);
  const [filter, setFilter] = useState<'all' | 'customs' | 'in_transit' | 'delivered'>('all');

  const [trackingCode, setTrackingCode] = useState('MSCU1239800');
  const [type, setType] = useState<'sea' | 'domestic'>('sea');
  const [route, setRoute] = useState(t.adminShipments.defaultSeaRoute);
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
      label: t.adminShipments.inCustoms,
      cls: 'bg-warning/12 border border-warning/30 text-warning hover:bg-warning/20',
    },
    in_transit: {
      label: t.adminShipments.filterInTransit,
      cls: 'bg-surface-elevated border border-line text-brand hover:border-accent',
    },
    delivered: {
      label: t.adminShipments.delivered,
      cls: 'bg-success text-on-success border border-success',
    },
  };

  const openModal = () => {
    setFormError('');
    setRoute(
      type === 'sea' ? t.adminShipments.defaultSeaRoute : t.adminShipments.defaultDomesticRoute
    );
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
      setFormError(t.adminShipments.errRequired);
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
        title={t.adminShipments.title}
        kicker={t.adminShipments.kicker}
        actions={
          <button
            type="button"
            onClick={openModal}
            className="inline-flex items-center gap-gutter-xs rounded-full bg-cta text-on-cta px-gutter-lg py-gutter-sm font-label text-label-sm hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
          >
            <MaterialIcon name="add" className="text-title-md" />
            <span>{t.adminShipments.newShipmentBtn}</span>
          </button>
        }
      />

      <main className="px-page-margin lg:px-0 flex flex-col gap-gutter-lg flex-1">
        {/* Shipment KPI Row */}
        <section className="grid grid-cols-3 gap-gutter-sm lg:gap-gutter-md">
          <div className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">
              {t.adminShipments.totalShipments}
            </span>
            <span className="font-headline text-title-lg lg:text-headline-md text-ink tabular-nums">
              {formatNumber(totalCount)}
            </span>
          </div>
          <div className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">
              {t.adminShipments.inCustoms}
            </span>
            <span className="font-headline text-title-lg lg:text-headline-md text-warning tabular-nums">
              {formatNumber(customsCount)}
            </span>
          </div>
          <div className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">
              {t.adminShipments.delivered}
            </span>
            <span className="font-headline text-title-lg lg:text-headline-md text-success tabular-nums">
              {formatNumber(deliveredCount)}
            </span>
          </div>
        </section>

        {/* Status Filter Tabs */}
        <div className="flex items-center gap-gutter-xs overflow-x-auto pb-gutter-xs">
          {[
            { key: 'all' as const, label: t.adminShipments.filterAll },
            { key: 'customs' as const, label: t.adminShipments.filterCustoms },
            { key: 'in_transit' as const, label: t.adminShipments.filterInTransit },
            { key: 'delivered' as const, label: t.adminShipments.filterDelivered },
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
                ? t.adminShipments.emptyAllTitle
                : t.adminShipments.emptyFilteredTitle
            }
            description={
              filter === 'all'
                ? t.adminShipments.emptyAllDesc
                : t.adminShipments.emptyFilteredDesc
            }
            actionLabel={
              filter === 'all'
                ? t.adminShipments.emptyAllAction
                : t.adminShipments.emptyFilteredAction
            }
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
                        {shp.type === 'sea'
                          ? t.adminShipments.typeSea
                          : t.adminShipments.typeDomestic}
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate('admin-order-detail', { orderId: shp.orderId })}
                        className="bidi-ltr font-title text-title-md text-ink tabular-nums hover:text-brand transition-colors text-start truncate"
                      >
                        {shp.trackingCode}
                      </button>
                    </div>

                    <div className="flex items-center gap-gutter-xs shrink-0">
                      <button
                        type="button"
                        disabled={isMutating}
                        onClick={() => void cycleShipmentStatus(shp.id)}
                        title={t.adminShipments.cycleTooltip}
                        className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm transition-colors disabled:opacity-60 whitespace-nowrap ${badge.cls}`}
                      >
                        {badge.label}
                      </button>
                      {(staffRole === 'admin' || staffRole === 'transport_operator') && (
                        <button
                          type="button"
                          disabled={isMutating}
                          aria-label={t.adminShipments.deleteAria(shp.trackingCode)}
                          onClick={() => void deleteShipment(shp.id)}
                          className="w-9 h-9 rounded-full bg-danger/12 text-danger hover:bg-danger hover:text-on-danger inline-flex items-center justify-center transition-colors disabled:opacity-50"
                        >
                          <MaterialIcon name="delete" className="text-body-md" />
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="font-body text-body-md text-ink-muted leading-relaxed">
                    {localizeText(shp.route)}
                  </p>

                  <div className="flex items-center justify-between gap-gutter-sm pt-gutter-sm border-t border-line font-label text-label-sm text-ink-muted tabular-nums">
                    <button
                      type="button"
                      onClick={() => navigate('admin-order-detail', { orderId: shp.orderId })}
                      className="inline-flex items-center gap-gutter-xs hover:text-brand transition-colors min-w-0 truncate"
                    >
                      <span>{t.adminShipments.linkedOrder}</span>
                      <span className="bidi-ltr text-ink">{shp.orderId}</span>
                    </button>
                    <span className="shrink-0">{formatNumber(shp.date)}</span>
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
        title={t.adminShipments.modalTitle}
        subtitle={t.adminShipments.modalSubtitle}
        icon="local_shipping"
      >
        <form onSubmit={handleAdd} className="flex flex-col gap-gutter-md">
          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">
              {t.adminShipments.trackingCodeLabel} <span className="text-danger">*</span>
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
            <span className="font-label text-label-sm text-ink-muted">
              {t.adminShipments.typeLabel}
            </span>
            <select
              value={type}
              onChange={(e) => {
                const nextType = e.target.value as 'sea' | 'domestic';
                setType(nextType);
                setRoute(
                  nextType === 'sea'
                    ? t.adminShipments.defaultSeaRoute
                    : t.adminShipments.defaultDomesticRoute
                );
              }}
              className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink focus:border-accent focus:outline-none"
            >
              <option value="sea">{t.adminShipments.typeSea}</option>
              <option value="domestic">{t.adminShipments.typeDomestic}</option>
            </select>
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-ink-muted">
              {t.adminShipments.routeLabel} <span className="text-danger">*</span>
            </span>
            <input
              type="text"
              value={route}
              onChange={(e) => {
                setRoute(e.target.value);
                setFormError('');
              }}
              placeholder={t.adminShipments.routePlaceholder}
              className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink focus:border-accent focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-ink-muted">
                {t.adminShipments.linkedOrderLabel} <span className="text-danger">*</span>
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
              <span className="font-label text-label-sm text-ink-muted">
                {t.adminShipments.initialStatusLabel}
              </span>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as 'customs' | 'in_transit' | 'delivered')
                }
                className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink focus:border-accent focus:outline-none"
              >
                <option value="customs">{t.adminShipments.filterCustoms}</option>
                <option value="in_transit">{t.adminShipments.filterInTransit}</option>
                <option value="delivered">{t.adminShipments.filterDelivered}</option>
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
              {isMutating ? t.common.submitting : t.adminShipments.submitBtn}
            </button>
            <button
              type="button"
              onClick={closeModal}
              className="rounded-full bg-surface-elevated border border-line text-ink py-gutter-sm px-gutter-lg font-label text-label-sm hover:border-accent transition-colors"
            >
              {t.common.cancel}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
