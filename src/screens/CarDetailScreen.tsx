import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { EmptyState } from '../components/EmptyState';
import { MaterialIcon } from '../components/MaterialIcon';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { CAR_STATUS_LABELS } from '../shared/persian';
import type { CarStatus, TransportCar } from '../types';

interface Meta {
  trailers: Array<{ id: string; plate: string; driver_name: string }>;
}

function InfoRow({ label, value }: { label: string; value?: React.ReactNode }) {
  if (value === undefined || value === null || value === '') return null;
  return (
    <div className="flex items-start justify-between gap-gutter-sm py-2 border-b border-line last:border-0">
      <span className="font-label text-label-sm text-ink-muted shrink-0">{label}</span>
      <span className="font-body text-body-sm text-ink text-end">{value}</span>
    </div>
  );
}

export function CarDetailScreen() {
  const { selectedOrderId: vin, authUser, staffRole, navigate, goBack, showToast } = useApp();
  const [car, setCar] = useState<TransportCar | null>(null);
  const [meta, setMeta] = useState<Meta>({ trailers: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [trailerId, setTrailerId] = useState('');
  const [loadingDate, setLoadingDate] = useState('');
  const [departureDate, setDepartureDate] = useState('');
  const [etaAnzali, setEtaAnzali] = useState('');
  const [unloadDate, setUnloadDate] = useState('');
  const [chassisChecked, setChassisChecked] = useState(true);
  const [ownerPresentAt, setOwnerPresentAt] = useState('');

  const role = authUser?.role ?? staffRole;
  const canDubai = role === 'dubai_agent' || role === 'manager' || role === 'admin';
  const canLenghe = role === 'lenghe_user' || role === 'manager' || role === 'admin';
  const canAnzali = role === 'anzali_user' || role === 'manager' || role === 'admin';
  const canVerify = role === 'manager' || role === 'admin';

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [carRes, metaRes] = await Promise.all([
        apiFetch<{ car: TransportCar }>(`/api/transport/cars/${encodeURIComponent(vin)}`),
        apiFetch<Meta>('/api/transport/meta').catch(() => ({ trailers: [] })),
      ]);
      setCar(carRes.car);
      setMeta(metaRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'خطا در دریافت اطلاعات خودرو');
    } finally {
      setLoading(false);
    }
  }, [vin]);

  useEffect(() => {
    void load();
  }, [load]);

  const runAction = useCallback(
    async (path: string, body: Record<string, unknown> = {}, successMessage = 'عملیات با موفقیت انجام شد') => {
      setBusy(true);
      try {
        const res = await apiFetch<{ car: TransportCar }>(path, {
          method: 'POST',
          body: JSON.stringify(body),
        });
        setCar(res.car);
        showToast(successMessage);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'خطا در انجام عملیات', 'danger');
      } finally {
        setBusy(false);
      }
    },
    [showToast]
  );

  const copyBolLink = useCallback(() => {
    if (!car?.bolUrl) return;
    const url = `${window.location.origin}${car.bolUrl}`;
    navigator.clipboard.writeText(url).then(
      () => showToast('لینک بارنامه کپی شد'),
      () => showToast(url)
    );
  }, [car, showToast]);

  const inputCls =
    'w-full rounded-md bg-surface-subtle border border-line text-ink px-gutter-md py-2 font-label text-label-sm focus:outline-none focus:border-accent';

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas py-gutter-xl text-center text-ink-muted font-label text-label-sm">
        در حال بارگذاری...
      </div>
    );
  }

  if (error || !car) {
    return (
      <div className="min-h-screen bg-canvas flex flex-col">
        <PageHeader title="جزئیات خودرو" onBack={goBack} />
        <div className="px-page-margin lg:px-0">
          <EmptyState icon="error" title="خودرو یافت نشد" description={error} />
        </div>
      </div>
    );
  }

  const sectionCls = 'rounded-md bg-surface-card border border-line p-gutter-md flex flex-col gap-gutter-sm';
  const sectionTitleCls = 'font-headline text-title-sm text-ink flex items-center gap-gutter-xs';

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col pb-24 lg:pb-10">
      <PageHeader
        title={car.name || car.model}
        kicker={`شماره شاسی: ${car.vin}`}
        onBack={goBack}
        actions={
          <span className="inline-flex items-center rounded-full bg-surface-subtle border border-accent px-gutter-md py-1 font-label text-label-sm text-brand whitespace-nowrap">
            {CAR_STATUS_LABELS[car.status as CarStatus]}
          </span>
        }
      />

      <div className="px-page-margin lg:px-0 grid grid-cols-1 lg:grid-cols-2 gap-gutter-lg items-start">
        <div className="flex flex-col gap-gutter-lg">
          {car.images.length > 0 && (
            <div className="flex gap-gutter-sm overflow-x-auto pb-1">
              {car.images.map((url, idx) => (
                <img
                  key={`${url}-${idx}`}
                  src={url}
                  alt={`${car.name} ${idx + 1}`}
                  className="h-36 w-36 rounded-md object-cover border border-line shrink-0"
                />
              ))}
            </div>
          )}

          <section className={sectionCls}>
            <h2 className={sectionTitleCls}>
              <MaterialIcon name="directions_car" className="text-title-md text-brand" />
              مشخصات خودرو
            </h2>
            <InfoRow label="مدل" value={car.model} />
            <InfoRow label="نام خودرو" value={car.name} />
            <InfoRow label="رنگ" value={car.color} />
            <InfoRow label="مالک / تحویل‌دهنده" value={car.ownerName} />
            <InfoRow label="کد اظهار" value={car.declarationCode} />
            <InfoRow label="کشتی" value={car.shipName} />
            <InfoRow label="مکان فعلی" value={car.currentLocation} />
            <InfoRow label="تاریخ بارگیری از لنگه" value={car.loadingDate} />
            <InfoRow label="تاریخ حرکت" value={car.departureDate} />
            <InfoRow label="زمان تقریبی رسیدن به انزلی" value={car.etaAnzali} />
            <InfoRow label="تاریخ تخلیه انزلی" value={car.unloadDate} />
            <InfoRow label="تاریخ تحویل" value={car.deliveredAt} />
          </section>

          <section className={sectionCls}>
            <h2 className={sectionTitleCls}>
              <MaterialIcon name="local_shipping" className="text-title-md text-brand" />
              تریلی و راننده
            </h2>
            <InfoRow label="پلاک تریلی" value={car.trailerPlate} />
            <InfoRow label="نام راننده" value={car.driverName} />
            <InfoRow label="تماس راننده" value={car.driverPhone} />
            <InfoRow
              label="کنترل شاسی"
              value={
                car.chassisChecked ? `تأیید شده توسط ${car.chassisCheckedBy ?? ''}` : 'تأیید نشده'
              }
            />
          </section>

          {car.ownerForm && (
            <section className={sectionCls}>
              <h2 className={sectionTitleCls}>
                <MaterialIcon name="assignment" className="text-title-md text-brand" />
                فرم ترخیص مالک
              </h2>
              <InfoRow label="نام و نام خانوادگی" value={`${car.ownerForm.firstName} ${car.ownerForm.lastName}`} />
              <InfoRow label="کد ملی" value={car.ownerForm.nationalId} />
              <InfoRow label="نوع خودرو" value={car.ownerForm.vehicleType} />
              <InfoRow label="موبایل" value={car.ownerForm.mobile} />
              <InfoRow label="تاریخ ثبت" value={car.ownerForm.createdAt} />
            </section>
          )}

          <section className={sectionCls}>
            <h2 className={sectionTitleCls}>
              <MaterialIcon name="timeline" className="text-title-md text-brand" />
              تاریخچه وضعیت (فقط مدیران)
            </h2>
            {car.statusHistory.length === 0 ? (
              <span className="font-label text-label-sm text-ink-muted">تاریخچه‌ای ثبت نشده است.</span>
            ) : (
              <ol className="flex flex-col gap-gutter-sm">
                {car.statusHistory.map((h) => (
                  <li key={h.id} className="flex items-start gap-gutter-sm">
                    <span className="mt-1 w-2 h-2 rounded-full bg-brand shrink-0" />
                    <div className="flex flex-col">
                      <span className="font-label text-label-sm text-ink">
                        {CAR_STATUS_LABELS[h.status as CarStatus]} — {h.location}
                      </span>
                      <span className="font-label text-label-sm text-ink-muted">
                        {h.actor} · {h.createdAt}
                        {h.note ? ` · ${h.note}` : ''}
                      </span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          {car.verifications.length > 0 && (
            <section className={sectionCls}>
              <h2 className={sectionTitleCls}>
                <MaterialIcon name="verified" className="text-title-md text-brand" />
                تأییدها (Verify)
              </h2>
              {car.verifications.map((v) => (
                <InfoRow key={v.id} label={v.field || 'رکورد کلی'} value={`${v.verifiedBy} · ${v.verifiedAt}`} />
              ))}
            </section>
          )}
        </div>

        <div className="flex flex-col gap-gutter-lg">
          <section className={sectionCls}>
            <h2 className={sectionTitleCls}>
              <MaterialIcon name="link" className="text-title-md text-brand" />
              بارنامه و لینک رهگیری مشتری
            </h2>
            {car.bolUrl ? (
              <div className="flex flex-col gap-gutter-sm">
                <div className="bidi-ltr font-label text-label-sm text-ink-muted break-all rounded-md bg-surface-subtle border border-line p-gutter-sm">
                  {`${window.location.origin}${car.bolUrl}`}
                </div>
                <div className="flex gap-gutter-sm">
                  <button
                    type="button"
                    onClick={copyBolLink}
                    className="inline-flex items-center gap-gutter-xs rounded-full bg-surface-subtle border border-line hover:border-accent px-gutter-md py-2 font-label text-label-sm text-ink transition-colors"
                  >
                    <MaterialIcon name="content_copy" className="text-title-md" />
                    کپی لینک
                  </button>
                  <a
                    href={car.bolUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-gutter-xs rounded-full bg-surface-subtle border border-line hover:border-accent px-gutter-md py-2 font-label text-label-sm text-ink transition-colors"
                  >
                    <MaterialIcon name="open_in_new" className="text-title-md" />
                    مشاهده صفحه مشتری
                  </a>
                </div>
              </div>
            ) : (
              <span className="font-label text-label-sm text-ink-muted">بارنامه‌ای صادر نشده است.</span>
            )}
            {canDubai && (
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runAction(`/api/transport/cars/${encodeURIComponent(car.vin)}/bol`, {}, 'بارنامه جدید صادر شد')
                }
                className="inline-flex items-center justify-center gap-gutter-xs rounded-full bg-cta text-on-cta px-gutter-lg py-2 font-label text-label-sm hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                <MaterialIcon name="qr_code" className="text-title-md" />
                صدور بارنامه جدید
              </button>
            )}
          </section>

          {canLenghe && (
            <section className={sectionCls}>
              <h2 className={sectionTitleCls}>
                <MaterialIcon name="fact_check" className="text-title-md text-brand" />
                عملیات لنگه
              </h2>
              {car.status === 'registered_dubai' ? (
                <div className="flex flex-col gap-gutter-sm">
                  <select value={trailerId} onChange={(e) => setTrailerId(e.target.value)} className={inputCls}>
                    <option value="">انتخاب تریلی...</option>
                    {meta.trailers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.plate} — {t.driver_name}
                      </option>
                    ))}
                  </select>
                  <input value={loadingDate} onChange={(e) => setLoadingDate(e.target.value)} placeholder="تاریخ بارگیری" className={inputCls} />
                  <input value={departureDate} onChange={(e) => setDepartureDate(e.target.value)} placeholder="تاریخ حرکت" className={inputCls} />
                  <input value={etaAnzali} onChange={(e) => setEtaAnzali(e.target.value)} placeholder="زمان تقریبی رسیدن به انزلی" className={inputCls} />
                  <button
                    type="button"
                    disabled={busy || !trailerId}
                    onClick={() =>
                      void runAction(
                        `/api/transport/cars/${encodeURIComponent(car.vin)}/lenghe`,
                        { trailerId, loadingDate, departureDate, etaAnzali },
                        'ترخیص و بارگیری لنگه تأیید شد'
                      )
                    }
                    className="inline-flex items-center justify-center gap-gutter-xs rounded-full bg-cta text-on-cta px-gutter-lg py-2 font-label text-label-sm hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    <MaterialIcon name="verified" className="text-title-md" />
                    تأیید ترخیص و بارگیری
                  </button>
                </div>
              ) : car.status === 'loaded_lenghe' ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void runAction(`/api/transport/cars/${encodeURIComponent(car.vin)}/transit`, {}, 'وضعیت: در مسیر به انزلی')}
                  className="inline-flex items-center justify-center gap-gutter-xs rounded-full bg-cta text-on-cta px-gutter-lg py-2 font-label text-label-sm hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  <MaterialIcon name="local_shipping" className="text-title-md" />
                  تأیید حرکت به انزلی
                </button>
              ) : (
                <span className="font-label text-label-sm text-ink-muted">عملیات لنگه برای این خودرو انجام شده است.</span>
              )}
            </section>
          )}

          {canAnzali && (
            <section className={sectionCls}>
              <h2 className={sectionTitleCls}>
                <MaterialIcon name="engineering" className="text-title-md text-brand" />
                عملیات انزلی و تحویل
              </h2>
              {car.status === 'in_transit' && (
                <div className="flex flex-col gap-gutter-sm">
                  <input value={unloadDate} onChange={(e) => setUnloadDate(e.target.value)} placeholder="تاریخ تخلیه" className={inputCls} />
                  <label className="flex items-center gap-gutter-sm font-label text-label-sm text-ink">
                    <input
                      type="checkbox"
                      checked={chassisChecked}
                      onChange={(e) => setChassisChecked(e.target.checked)}
                      className="w-4 h-4 accent-[var(--color-brand)]"
                    />
                    شاسی خودرو کنترل و تأیید شد
                  </label>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(
                        `/api/transport/cars/${encodeURIComponent(car.vin)}/unload`,
                        { unloadDate, chassisChecked },
                        'تخلیه انزلی ثبت شد'
                      )
                    }
                    className="inline-flex items-center justify-center gap-gutter-xs rounded-full bg-cta text-on-cta px-gutter-lg py-2 font-label text-label-sm hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    <MaterialIcon name="download" className="text-title-md" />
                    ثبت تخلیه و کنترل شاسی
                  </button>
                </div>
              )}
              {(car.status === 'unloaded_anzali' || car.status === 'ready_for_delivery') && (
                <div className="flex flex-col gap-gutter-sm">
                  <div className="flex flex-wrap gap-gutter-sm">
                    <button
                      type="button"
                      disabled={busy || car.switchVerified}
                      onClick={() => void runAction(`/api/transport/cars/${encodeURIComponent(car.vin)}/switch`, {}, 'سوئیچ خودرو تأیید شد')}
                      className="inline-flex items-center gap-gutter-xs rounded-full bg-surface-subtle border border-line hover:border-accent px-gutter-md py-2 font-label text-label-sm text-ink transition-colors disabled:opacity-50"
                    >
                      <MaterialIcon name={car.switchVerified ? 'check_circle' : 'key'} className="text-title-md" />
                      {car.switchVerified ? 'سوئیچ تأیید شد' : 'تأیید همراهی سوئیچ با تریلی'}
                    </button>
                  </div>
                  <input value={ownerPresentAt} onChange={(e) => setOwnerPresentAt(e.target.value)} placeholder="تاریخ حضور مالک (اختیاری)" className={inputCls} />
                  <button
                    type="button"
                    disabled={busy || car.ownerPresent}
                    onClick={() =>
                      void runAction(
                        `/api/transport/cars/${encodeURIComponent(car.vin)}/owner-present`,
                        { ownerPresentAt },
                        'حضور مالک ثبت شد'
                      )
                    }
                    className="inline-flex items-center justify-center gap-gutter-xs rounded-full bg-surface-subtle border border-line hover:border-accent px-gutter-md py-2 font-label text-label-sm text-ink transition-colors disabled:opacity-50"
                  >
                    <MaterialIcon name={car.ownerPresent ? 'check_circle' : 'person'} className="text-title-md" />
                    {car.ownerPresent ? `مالک حاضر است (${car.ownerPresentAt ?? ''})` : 'ثبت حضور مالک پای تریلی'}
                  </button>
                  <button
                    type="button"
                    disabled={busy || car.status !== 'ready_for_delivery'}
                    onClick={() => void runAction(`/api/transport/cars/${encodeURIComponent(car.vin)}/deliver`, {}, 'تحویل نهایی ثبت شد')}
                    className="inline-flex items-center justify-center gap-gutter-xs rounded-full bg-cta text-on-cta px-gutter-lg py-2 font-label text-label-sm hover:opacity-90 transition-opacity disabled:opacity-50"
                  >
                    <MaterialIcon name="handshake" className="text-title-md" />
                    ثبت تحویل نهایی
                  </button>
                  {car.status !== 'ready_for_delivery' && (
                    <span className="font-label text-label-sm text-ink-muted">
                      برای تحویل، تأیید سوئیچ و حضور مالک هر دو الزامی است.
                    </span>
                  )}
                </div>
              )}
              {car.status === 'delivered' && (
                <span className="font-label text-label-sm text-emerald-500">
                  خودرو تحویل شده است ({car.deliveredAt})
                </span>
              )}
            </section>
          )}

          {canVerify && (
            <section className={sectionCls}>
              <h2 className={sectionTitleCls}>
                <MaterialIcon name="verified_user" className="text-title-md text-brand" />
                تأیید مدیریتی
              </h2>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await apiFetch('/api/transport/verify', {
                      method: 'POST',
                      body: JSON.stringify({ entityType: 'car', entityId: car.vin }),
                    });
                    showToast('رکورد خودرو تأیید شد');
                    await load();
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'خطا', 'danger');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="inline-flex items-center justify-center gap-gutter-xs rounded-full bg-cta text-on-cta px-gutter-lg py-2 font-label text-label-sm hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                <MaterialIcon name="verified" className="text-title-md" />
                تأیید (Verify) این رکورد
              </button>
            </section>
          )}

          <button
            type="button"
            onClick={() => navigate('admin-transport')}
            className="inline-flex items-center justify-center gap-gutter-xs rounded-full bg-surface-subtle border border-line hover:border-accent px-gutter-lg py-2 font-label text-label-sm text-ink transition-colors"
          >
            <MaterialIcon name="list" className="text-title-md" />
            بازگشت به فهرست خودروها
          </button>
        </div>
      </div>
    </div>
  );
}
