import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { MaterialIcon } from '../components/MaterialIcon';
import { useApp } from '../context/AppContext';
import { CAR_STATUS_LABELS } from '../shared/persian';
import type { CarStatus } from '../types';

interface PublicCar {
  vin?: string;
  model?: string;
  name?: string;
  color?: string;
  images?: string[];
  status?: CarStatus;
  currentLocation?: string;
  driverName?: string | null;
  origin?: string;
  loadingDate?: string | null;
  declarationCode?: string | null;
  ownerName?: string;
  internalNotes?: string | null;
  ownerForm?: { firstName: string; lastName: string; nationalId: string; mobile: string; vehicleType: string; createdAt: string };
  nationalId?: string;
  mobile?: string;
}

export function PublicBolScreen() {
  const { selectedOrderId: token } = useApp();
  const [car, setCar] = useState<PublicCar | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) {
      setError('لینک بارنامه معتبر نیست.');
      setLoading(false);
      return;
    }
    apiFetch<{ car: PublicCar }>(`/api/public/bol/${encodeURIComponent(token)}`)
      .then((res) => setCar(res.car))
      .catch((err) => setError(err instanceof Error ? err.message : 'لینک بارنامه یافت نشد.'))
      .finally(() => setLoading(false));
  }, [token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="flex flex-col items-center gap-gutter-sm text-ink-muted">
          <MaterialIcon name="directions_car" className="text-headline-md animate-pulse" />
          <span className="font-label text-label-sm">در حال دریافت وضعیت خودرو...</span>
        </div>
      </div>
    );
  }

  if (error || !car) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center px-page-margin">
        <div className="max-w-md w-full rounded-lg bg-surface-card border border-line p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <MaterialIcon name="error" className="text-headline-md text-danger" />
          <h1 className="font-headline text-title-md text-ink">بارنامه یافت نشد</h1>
          <p className="font-body text-body-md text-ink-muted">{error}</p>
        </div>
      </div>
    );
  }

  const rows: Array<{ label: string; value?: React.ReactNode }> = [
    { label: 'وضعیت کلی', value: car.status ? CAR_STATUS_LABELS[car.status] : undefined },
    { label: 'مکان فعلی خودرو', value: car.currentLocation },
    { label: 'شماره شاسی', value: car.vin ? <span className="bidi-ltr">{car.vin}</span> : undefined },
    { label: 'نام راننده', value: car.driverName },
    { label: 'مبدأ حمل', value: car.origin ?? 'دبی' },
    { label: 'تاریخ بارگیری از لنگه', value: car.loadingDate },
  ];
  const visibleRows = rows.filter((r) => r.value !== undefined && r.value !== null && r.value !== '');

  return (
    <div className="min-h-screen bg-canvas flex flex-col items-center px-page-margin py-gutter-xl">
      <div className="w-full max-w-2xl flex flex-col gap-gutter-lg">
        <div className="flex items-center gap-gutter-sm">
          <span className="w-10 h-10 rounded-full bg-surface-card border border-accent inline-flex items-center justify-center text-brand">
            <MaterialIcon name="directions_car" className="text-title-lg" />
          </span>
          <div className="flex flex-col">
            <span className="font-headline text-title-md text-ink">رهگیری خودرو</span>
            <span className="font-label text-label-sm text-ink-muted">دبی ← لنگه ← انزلی</span>
          </div>
        </div>

        <div className="rounded-lg bg-surface-card border border-line card-elevated overflow-hidden">
          {car.images && car.images.length > 0 && (
            <div className="flex gap-gutter-sm overflow-x-auto p-gutter-md">
              {car.images.map((url, idx) => (
                <img
                  key={`${url}-${idx}`}
                  src={url}
                  alt={`${car.name ?? car.model ?? 'خودرو'} ${idx + 1}`}
                  className="h-40 w-40 rounded-md object-cover border border-line shrink-0"
                />
              ))}
            </div>
          )}
          <div className="p-gutter-md flex flex-col gap-gutter-md">
            <div className="flex items-start justify-between gap-gutter-sm">
              <div className="flex flex-col">
                <h1 className="font-headline text-title-lg text-ink">{car.name || car.model}</h1>
                <span className="font-label text-label-sm text-ink-muted">
                  {[car.model, car.color].filter(Boolean).join(' · ')}
                </span>
              </div>
              {car.status && (
                <span className="inline-flex items-center rounded-full bg-emerald-500/12 text-emerald-500 border border-emerald-500/30 px-gutter-md py-1 font-label text-label-sm whitespace-nowrap">
                  {CAR_STATUS_LABELS[car.status]}
                </span>
              )}
            </div>

            <div className="flex flex-col">
              {visibleRows.map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-gutter-sm py-2 border-b border-line last:border-0">
                  <span className="font-label text-label-sm text-ink-muted shrink-0">{row.label}</span>
                  <span className="font-body text-body-sm text-ink text-end">{row.value}</span>
                </div>
              ))}
            </div>

            {car.ownerForm && (
              <div className="rounded-md bg-surface-subtle border border-line p-gutter-sm flex flex-col gap-1">
                <span className="font-label text-label-sm text-brand">فرم ترخیص مالک ثبت شد</span>
                <span className="font-body text-body-sm text-ink">
                  {car.ownerForm.firstName} {car.ownerForm.lastName}
                </span>
              </div>
            )}
          </div>
        </div>

        <p className="font-label text-label-sm text-ink-muted text-center">
          تاریخچه کامل مراحل فقط برای مدیران سامانه قابل مشاهده است.
        </p>
      </div>
    </div>
  );
}
