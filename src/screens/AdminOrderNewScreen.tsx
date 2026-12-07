import React, { useEffect, useState } from 'react';
import { MaterialIcon, SafeImage } from '../components/MaterialIcon';
import { PageHeader } from '../components/PageHeader';
import { LUXURY_CAR_PRESETS } from '../constants/assets';
import { useApp } from '../context/AppContext';
import { getCurrentPersianDate, toPersianDigits } from '../utils/persian';

export function AdminOrderNewScreen() {
  const { createOrder, updateOrderDetails, editingOrderId, orders, isMutating, goBack } = useApp();
  const [activeStep, setActiveStep] = useState<1 | 2 | 3>(1);

  const editingOrder = editingOrderId
    ? orders.find((o) => o.id === editingOrderId)
    : undefined;

  const generateNextOrderCode = () => `ORD-1403-${String(43 + orders.length).padStart(4, '0')}`;

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vin, setVin] = useState('');
  const [invoiceAmount, setInvoiceAmount] = useState('۳۲۰,۰۰۰ درهم');
  const [orderCode, setOrderCode] = useState(generateNextOrderCode);
  const [imageUrl, setImageUrl] = useState(LUXURY_CAR_PRESETS[0].url);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setFormError(null);
    setActiveStep(1);
    if (editingOrder) {
      setCustomerName(editingOrder.customerName);
      setCustomerEmail(editingOrder.customerEmail);
      setVehicleModel(`${editingOrder.vehicleModel} — رنگ ${editingOrder.vehicleColor}`);
      setVin(editingOrder.vin);
      setInvoiceAmount(editingOrder.invoiceAmount);
      setOrderCode(editingOrder.id);
      setImageUrl(editingOrder.imageUrl || LUXURY_CAR_PRESETS[0].url);
    } else {
      setCustomerName('');
      setCustomerEmail('');
      setVehicleModel('');
      setVin('');
      setInvoiceAmount('۳۲۰,۰۰۰ درهم');
      setOrderCode(`ORD-1403-${String(43 + orders.length).padStart(4, '0')}`);
      setImageUrl(LUXURY_CAR_PRESETS[0].url);
    }
  }, [editingOrder?.id, orders.length]);

  const validateStep = (step: 1 | 2 | 3): string | null => {
    if (step === 1) {
      if (!customerName.trim()) return 'نام مشتری الزامی است.';
      if (!customerEmail.trim() || !customerEmail.includes('@'))
        return 'ایمیل معتبر مشتری الزامی است.';
    }
    if (step === 2) {
      if (!vehicleModel.trim()) return 'مدل خودرو و سال ساخت الزامی است.';
      if (!vin.trim()) return 'شماره شاسی (VIN) الزامی است.';
    }
    if (step === 3) {
      if (!invoiceAmount.trim()) return 'مبلغ پیش‌فاکتور الزامی است.';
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
        title={editingOrder ? `ویرایش سفارش ${editingOrder.id}` : 'ثبت سفارش جدید'}
        kicker="تشکیل پرونده واردات خودرو"
        onBack={goBack}
        showThemeToggle
      />

      <main className="px-page-margin lg:px-0 grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg flex-1 items-start">
        <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
          {/* Interactive 3-Step Form Wizard Indicator */}
          <div className="grid grid-cols-3 gap-gutter-sm">
            {[
              { step: 1 as const, label: '۱. مشتری' },
              { step: 2 as const, label: '۲. خودرو' },
              { step: 3 as const, label: '۳. مالی' },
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
                  ? 'مرحله ۱: مشخصات مشتری'
                  : activeStep === 2
                    ? 'مرحله ۲: مشخصات فنی خودرو'
                    : 'مرحله ۳: اطلاعات مالی و کد پرونده'}
              </h2>
              <span className="font-label text-label-sm text-brand tabular-nums">
                گام {toPersianDigits(activeStep)} از ۳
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
                  <span className="font-label text-label-sm text-ink-muted">نام مشتری *</span>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="مثلاً: علی محمدی"
                    required
                    className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-ink-muted">ایمیل مشتری *</span>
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
                      مدل خودرو، سال و رنگ *
                    </span>
                    <input
                      type="text"
                      value={vehicleModel}
                      onChange={(e) => setVehicleModel(e.target.value)}
                      placeholder="تویوتا لندکروزر ۲۰۲۴ — رنگ سفید"
                      required
                      className="w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-ink-muted">
                      شماره شاسی (VIN) *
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
                    انتخاب تصویر خودرو لوکس
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-gutter-xs">
                    {LUXURY_CAR_PRESETS.map((preset) => {
                      const active = imageUrl === preset.url;
                      return (
                        <button
                          key={preset.url}
                          type="button"
                          onClick={() => setImageUrl(preset.url)}
                          aria-pressed={active}
                          className={`rounded-md border p-1.5 flex flex-col gap-1 text-right transition-colors ${
                            active
                              ? 'border-accent bg-surface-elevated'
                              : 'border-line bg-surface-subtle hover:border-accent/60'
                          }`}
                        >
                          <SafeImage
                            src={preset.url}
                            alt={preset.label}
                            className="w-full h-16 object-cover rounded-sm"
                          />
                          <span className="font-label text-[11px] text-ink truncate w-full">
                            {preset.label}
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
                  <span className="font-label text-label-sm text-ink-muted">مبلغ پیش‌فاکتور *</span>
                  <input
                    type="text"
                    value={invoiceAmount}
                    onChange={(e) => setInvoiceAmount(e.target.value)}
                    placeholder="۳۲۰,۰۰۰ درهم"
                    required
                    className="w-full rounded-md bg-surface-subtle border border-line px-gutter-md py-gutter-sm font-body text-body-md text-ink tabular-nums placeholder:text-ink-muted/70 focus:border-accent focus:outline-none"
                  />
                </label>

                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-ink-muted">
                    کد سفارش {editingOrder ? '(ثابت در حالت ویرایش)' : ''}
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
                  مرحله قبل
                </button>
              )}

              {activeStep < 3 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="flex-1 rounded-full bg-cta text-on-cta py-gutter-md px-gutter-xl font-label text-label-lg hover:opacity-90 transition-opacity whitespace-nowrap"
                >
                  ادامه به مرحله بعد
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={isMutating}
                  className="flex-1 rounded-full bg-cta text-on-cta py-gutter-md px-gutter-xl font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-60 whitespace-nowrap"
                >
                  <span>
                    {isMutating
                      ? 'در حال ذخیره...'
                      : editingOrder
                        ? 'ذخیره تغییرات سفارش'
                        : 'ذخیره و ارسال دعوت‌نامه به مشتری'}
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
            alt={vehicleModel || 'پیش‌نمایش خودرو'}
            className="w-full h-36 object-cover rounded-md border border-line"
          />

          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-ink-muted">پیش‌نمایش پرونده</span>
              <span className="bidi-ltr font-title text-title-md text-ink tabular-nums text-right">
                {orderCode || '—'}
              </span>
            </div>
            <span className="font-label text-label-sm text-brand tabular-nums">
              {getCurrentPersianDate()}
            </span>
          </div>

          <div className="flex flex-col gap-gutter-xs pt-gutter-sm border-t border-line font-label text-label-sm">
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">مشتری:</span>
              <span className="text-ink truncate">{customerName || 'وارد نشده'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">خودرو:</span>
              <span className="text-ink truncate">{vehicleModel || 'وارد نشده'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">شماره شاسی:</span>
              <span className="bidi-ltr text-ink tabular-nums truncate">{vin || '—'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">پیش‌فاکتور:</span>
              <span className="text-brand tabular-nums">{invoiceAmount || '—'}</span>
            </div>
          </div>

          <p className="font-body text-body-md text-ink-muted pt-gutter-sm border-t border-line">
            پس از ثبت نهایی، پرونده در مرحله «ثبت و تأیید سفارش» ایجاد شده و اعلان دعوت برای مشتری ارسال می‌شود.
          </p>
        </section>
      </main>
    </div>
  );
}
