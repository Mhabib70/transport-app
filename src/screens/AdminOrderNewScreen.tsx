import React, { useEffect, useState } from 'react';
import { MaterialIcon, SafeImage } from '../components/MaterialIcon';
import { PageHeader } from '../components/PageHeader';
import { LUXURY_CAR_PRESETS } from '../constants/assets';
import { useApp } from '../context/AppContext';
import { getCurrentPersianDate } from '../utils/persian';

export function AdminOrderNewScreen() {
  const {
    createOrder,
    updateOrderDetails,
    editingOrderId,
    orders,
    isMutating,
    goBack,
    t,
    formatNumber,
    localizeText,
  } = useApp();
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(1);

  const editingOrder = editingOrderId
    ? orders.find((o) => o.id === editingOrderId)
    : undefined;

  const generateNextOrderCode = () => `ORD-1403-${String(43 + orders.length).padStart(4, '0')}`;

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vin, setVin] = useState('');
  const [invoiceAmount, setInvoiceAmount] = useState(t.adminOrderNew.defaultInvoiceAmount);
  const [orderCode, setOrderCode] = useState(generateNextOrderCode);
  const [imageUrl, setImageUrl] = useState(LUXURY_CAR_PRESETS[0].url);
  const [formError, setFormError] = useState<string | null>(null);

  const carPresetLabels = [
    t.cars.landCruiser,
    t.cars.lexusLx600,
    t.cars.mercedesGle,
    t.cars.porscheCayenne,
    t.cars.rangeRover,
  ];

  useEffect(() => {
    setFormError(null);
    setActiveStep(1);
    if (editingOrder) {
      setCustomerName(localizeText(editingOrder.customerName));
      setCustomerEmail(editingOrder.customerEmail);
      setVehicleModel(
        `${localizeText(editingOrder.vehicleModel)} — ${localizeText(editingOrder.vehicleColor)}`
      );
      setVin(editingOrder.vin);
      setInvoiceAmount(localizeText(editingOrder.invoiceAmount));
      setOrderCode(editingOrder.id);
      setImageUrl(editingOrder.imageUrl || LUXURY_CAR_PRESETS[0].url);
    } else {
      setCustomerName('');
      setCustomerEmail('');
      setVehicleModel('');
      setVin('');
      setInvoiceAmount(t.adminOrderNew.defaultInvoiceAmount);
      setOrderCode(`ORD-1403-${String(43 + orders.length).padStart(4, '0')}`);
      setImageUrl(LUXURY_CAR_PRESETS[0].url);
    }
  }, [editingOrder?.id, orders.length, t.adminOrderNew.defaultInvoiceAmount]);

  const validateStep = (step: 1 | 2 | 3): string | null => {
    if (step === 1) {
      if (!customerName.trim()) return t.adminOrderNew.errCustomerName;
      if (!customerEmail.trim() || !customerEmail.includes('@'))
        return t.adminOrderNew.errCustomerEmail;
    }
    if (step === 2) {
      if (!vehicleModel.trim()) return t.adminOrderNew.errVehicleModel;
      if (!vin.trim()) return t.adminOrderNew.errVin;
    }
    if (step === 3) {
      if (!invoiceAmount.trim()) return t.adminOrderNew.errInvoice;
    }
    return null;
  };

  const handleNextStep = () => {
    const err = validateStep(activeStep);
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    if (activeStep === 1) setActiveStep(2);
    else if (activeStep === 2) setActiveStep(3);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    for (const st of [1, 2, 3] as const) {
      const err = validateStep(st);
      if (err) {
        setActiveStep(st);
        setFormError(err);
        return;
      }
    }
    setFormError(null);

    if (editingOrder) {
      updateOrderDetails(editingOrder.id, {
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        vehicleModel: vehicleModel.trim(),
        vin: vin.trim().toUpperCase(),
        invoiceAmount: invoiceAmount.trim(),
        imageUrl,
      });
    } else {
      createOrder({
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        vehicleModel: vehicleModel.trim(),
        vin: vin.trim().toUpperCase(),
        invoiceAmount: invoiceAmount.trim(),
        orderCode: orderCode.trim() || generateNextOrderCode(),
        imageUrl,
      });
    }
  };

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col justify-between pb-24 lg:pb-10">
      <PageHeader
        title={
          editingOrder
            ? t.adminOrderNew.editTitle(editingOrder.id)
            : t.adminOrderNew.createTitle
        }
        kicker={t.adminOrderNew.kicker}
        onBack={goBack}
      />

      <main className="px-page-margin lg:px-0 grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg flex-1 items-start">
        <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
          {/* Interactive 3-Step Form Wizard Indicator */}
          <div className="grid grid-cols-3 gap-gutter-sm">
            {[
              { step: 1 as const, label: t.adminOrderNew.step1Tab },
              { step: 2 as const, label: t.adminOrderNew.step2Tab },
              { step: 3 as const, label: t.adminOrderNew.step3Tab },
            ].map((item) => (
              <button
                key={item.step}
                type="button"
                onClick={() => {
                  setFormError(null);
                  setActiveStep(item.step);
                }}
                className={`rounded-full py-gutter-xs px-gutter-sm text-center font-label text-label-sm transition-colors whitespace-nowrap ${
                  activeStep === item.step
                    ? 'bg-cta text-on-cta'
                    : 'bg-surface-card border border-line text-ink-muted hover:border-accent'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-title text-title-md text-ink">
                {activeStep === 1
                  ? t.adminOrderNew.step1Title
                  : activeStep === 2
                    ? t.adminOrderNew.step2Title
                    : t.adminOrderNew.step3Title}
              </h2>
              <span className="font-label text-label-sm text-brand tabular-nums">
                {t.adminOrderNew.stepCounter(formatNumber(activeStep))}
              </span>
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-md bg-danger/12 border border-danger/40 px-gutter-md py-gutter-xs font-label text-label-sm text-danger flex items-center gap-gutter-xs"
              >
                <MaterialIcon name="error_outline" className="text-title-md shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {activeStep === 1 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-ink-muted">
                    {t.adminOrderNew.customerNameLabel}
                  </span>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder={t.adminOrderNew.customerNamePlaceholder}
                    required
                    className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-ink-muted">
                    {t.adminOrderNew.customerEmailLabel}
                  </span>
                  <input
                    type="email"
                    dir="ltr"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="customer@example.com"
                    required
                    className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink text-left placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                  />
                </label>
              </div>
            )}

            {activeStep === 2 && (
              <div className="flex flex-col gap-gutter-md">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-ink-muted">
                      {t.adminOrderNew.vehicleModelLabel}
                    </span>
                    <input
                      type="text"
                      value={vehicleModel}
                      onChange={(e) => setVehicleModel(e.target.value)}
                      placeholder={t.adminOrderNew.vehicleModelPlaceholder}
                      required
                      className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-ink-muted">
                      {t.adminOrderNew.vinLabel}
                    </span>
                    <input
                      type="text"
                      dir="ltr"
                      value={vin}
                      onChange={(e) => setVin(e.target.value.toUpperCase())}
                      placeholder="JTMHV05J123456789"
                      required
                      className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink text-left tabular-nums placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                    />
                  </label>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-ink-muted">
                    {t.adminOrderNew.selectCarImage}
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-gutter-xs">
                    {LUXURY_CAR_PRESETS.map((preset, idx) => {
                      const active = imageUrl === preset.url;
                      const label = carPresetLabels[idx] ?? preset.label;
                      return (
                        <button
                          key={preset.url}
                          type="button"
                          onClick={() => setImageUrl(preset.url)}
                          aria-pressed={active}
                          className={`rounded-md border p-1.5 flex flex-col gap-1 text-start transition-colors ${
                            active
                              ? 'border-accent bg-surface-elevated'
                              : 'border-line bg-surface-subtle hover:border-accent/60'
                          }`}
                        >
                          <SafeImage
                            src={preset.url}
                            alt={label}
                            className="w-full h-16 object-cover rounded-sm"
                          />
                          <span className="font-label text-[11px] text-ink truncate w-full">
                            {label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activeStep === 3 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-ink-muted">
                    {t.adminOrderNew.invoiceAmountLabel}
                  </span>
                  <input
                    type="text"
                    value={invoiceAmount}
                    onChange={(e) => setInvoiceAmount(e.target.value)}
                    placeholder={t.adminOrderNew.invoiceAmountPlaceholder}
                    required
                    className="w-full rounded-md bg-surface-subtle border border-line px-gutter-md py-gutter-sm font-body text-body-md text-ink tabular-nums placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-ink-muted">
                    {t.adminOrderNew.orderCodeLabel}{' '}
                    {editingOrder ? t.adminOrderNew.orderCodeFixedNote : ''}
                  </span>
                  <input
                    type="text"
                    dir="ltr"
                    value={orderCode}
                    readOnly={Boolean(editingOrder)}
                    onChange={(e) => setOrderCode(e.target.value.toUpperCase())}
                    className="w-full rounded-md bg-surface-subtle border border-line px-gutter-md py-gutter-sm font-body text-body-md text-ink text-left tabular-nums focus:border-accent focus:outline-none read-only:opacity-65 read-only:cursor-not-allowed"
                  />
                </label>
              </div>
            )}

            <div className="flex items-center gap-gutter-sm pt-gutter-sm">
              {activeStep > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setActiveStep((s) => (s === 3 ? 2 : 1));
                  }}
                  className="rounded-full bg-surface-subtle border border-line text-ink py-gutter-md px-gutter-xl font-label text-label-sm hover:border-accent transition-colors whitespace-nowrap"
                >
                  {t.adminOrderNew.prevStep}
                </button>
              )}

              {activeStep < 3 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="flex-1 rounded-full bg-cta text-on-cta py-gutter-md px-gutter-xl font-label text-label-lg hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  {t.adminOrderNew.nextStep}
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={isMutating}
                  className="flex-1 rounded-full bg-cta text-on-cta py-gutter-md px-gutter-xl font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-60 whitespace-nowrap"
                >
                  <span>
                    {isMutating
                      ? t.common.saving
                      : editingOrder
                        ? t.adminOrderNew.saveChanges
                        : t.adminOrderNew.saveAndInvite}
                  </span>
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Live Draft Preview Card */}
        <section className="lg:col-span-4 rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex flex-col gap-gutter-md">
          <SafeImage
            src={imageUrl}
            alt={vehicleModel || t.adminOrderNew.previewAlt}
            className="w-full h-36 object-cover rounded-md border border-line"
          />

          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-ink-muted">
                {t.adminOrderNew.previewTitle}
              </span>
              <span className="bidi-ltr font-title text-title-md text-ink tabular-nums text-start">
                {orderCode || '—'}
              </span>
            </div>
            <span className="font-label text-label-sm text-brand tabular-nums">
              {formatNumber(getCurrentPersianDate())}
            </span>
          </div>

          <div className="flex flex-col gap-gutter-xs pt-gutter-sm border-t border-line font-label text-label-sm">
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">{t.adminOrderNew.previewCustomer}</span>
              <span className="text-ink truncate">{customerName || t.common.notEntered}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">{t.adminOrderNew.previewVehicle}</span>
              <span className="text-ink truncate">{vehicleModel || t.common.notEntered}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">{t.adminOrderNew.previewVin}</span>
              <span className="bidi-ltr text-ink tabular-nums truncate">{vin || '—'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">{t.adminOrderNew.previewInvoice}</span>
              <span className="text-brand tabular-nums">{invoiceAmount || '—'}</span>
            </div>
          </div>

          <p className="font-body text-body-md text-ink-muted pt-gutter-sm border-t border-line">
            {t.adminOrderNew.previewHint}
          </p>
        </section>
      </main>
    </div>
  );
}
