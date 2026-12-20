import React, { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { EmptyState } from '../components/EmptyState';
import { MaterialIcon } from '../components/MaterialIcon';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { CAR_STATUS_LABELS } from '../shared/persian';
import type { CarStatus, TransportCar } from '../types';

interface Meta {
  ships: Array<{ id: string; name: string }>;
  declarations: Array<{
    id: string;
    declaration_code: string;
    car_count: number;
    registered_count: number;
    ship_name?: string;
  }>;
  trailers: Array<{ id: string; plate: string; car_count: number }>;
}

const STATUS_ORDER: CarStatus[] = [
  'registered_dubai',
  'loaded_lenghe',
  'in_transit',
  'unloaded_anzali',
  'ready_for_delivery',
  'delivered',
];

const STATUS_TONE: Record<CarStatus, string> = {
  registered_dubai: 'bg-sky-500/12 text-sky-500 border-sky-500/30',
  loaded_lenghe: 'bg-amber-500/12 text-amber-500 border-amber-500/30',
  in_transit: 'bg-violet-500/12 text-violet-500 border-violet-500/30',
  unloaded_anzali: 'bg-cyan-500/12 text-cyan-500 border-cyan-500/30',
  ready_for_delivery: 'bg-emerald-500/12 text-emerald-500 border-emerald-500/30',
  delivered: 'bg-emerald-600/15 text-emerald-600 border-emerald-600/40',
};

export function TransportDashboardScreen() {
  const { authUser, staffRole, navigate, goBack, showToast } = useApp();
  const [cars, setCars] = useState<TransportCar[]>([]);
  const [meta, setMeta] = useState<Meta>({ ships: [], declarations: [], trailers: [] });
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | CarStatus>('all');
  const [shipId, setShipId] = useState('all');
  const [declarationId, setDeclarationId] = useState('all');
  const [trailerId, setTrailerId] = useState('all');

  const role = authUser?.role ?? staffRole;
  const canDubai = role === 'dubai_agent' || role === 'manager' || role === 'admin';
  const canLenghe = role === 'lenghe_user' || role === 'manager' || role === 'admin';
  const isAdmin = role === 'admin';

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (status !== 'all') params.set('status', status);
      if (shipId !== 'all') params.set('shipId', shipId);
      if (declarationId !== 'all') params.set('declarationId', declarationId);
      if (trailerId !== 'all') params.set('trailerId', trailerId);
      const [carsRes, metaRes] = await Promise.all([
        apiFetch<{ cars: TransportCar[] }>(`/api/transport/cars?${params.toString()}`),
        apiFetch<Meta>('/api/transport/meta'),
      ]);
      setCars(carsRes.cars);
      setMeta(metaRes);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'خطا در دریافت اطلاعات', 'danger');
    } finally {
      setLoading(false);
    }
  }, [q, status, shipId, declarationId, trailerId, showToast]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 250);
    return () => window.clearTimeout(timer);
  }, [load]);

  const inputCls =
    'w-full rounded-md bg-surface-subtle border border-line text-ink px-gutter-md py-2 font-label text-label-sm focus:outline-none focus:border-accent';

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col pb-24 lg:pb-10">
      <PageHeader
        title="مدیریت حمل خودرو"
        kicker="دبی ← لنگه ← انزلی"
        onBack={goBack}
        actions={
          <div className="flex items-center gap-gutter-xs">
            {canLenghe && (
              <button
                type="button"
                onClick={() => {
                  const plate = window.prompt('پلاک تریلی:');
                  if (!plate) return;
                  apiFetch('/api/transport/trailers', {
                    method: 'POST',
                    body: JSON.stringify({ plate }),
                  })
                    .then(() => {
                      showToast('تریلی جدید ثبت شد');
                      void load();
                    })
                    .catch((err) => showToast(err instanceof Error ? err.message : 'خطا', 'danger'));
                }}
                className="inline-flex items-center justify-center h-10 px-gutter-md rounded-full bg-surface-card border border-line text-ink hover:border-accent transition-colors whitespace-nowrap"
              >
                <MaterialIcon name="local_shipping" className="text-title-md" />
                <span className="hidden sm:inline font-label text-label-sm ms-1">تریلی جدید</span>
              </button>
            )}
            {canDubai && (
              <button
                type="button"
                onClick={() => navigate('admin-dubai-new')}
                className="inline-flex items-center justify-center h-10 px-gutter-md rounded-full bg-cta text-on-cta hover:opacity-90 transition-opacity whitespace-nowrap"
              >
                <MaterialIcon name="add_circle" className="text-title-md" />
                <span className="font-label text-label-sm ms-1">ثبت خودرو (دبی)</span>
              </button>
            )}
          </div>
        }
      />

      <div className="px-page-margin lg:px-0 flex flex-col gap-gutter-lg">
        {isAdmin && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
            {[
              { id: 'admin-user-codes' as const, label: 'کدهای کاربری', icon: 'key' },
              { id: 'admin-field-visibility' as const, label: 'نمایش فیلدها برای مشتری', icon: 'visibility' },
              { id: 'admin-audit-log' as const, label: 'لاگ تغییرات', icon: 'history' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className="flex items-center gap-gutter-sm rounded-md bg-surface-card border border-line hover:border-accent transition-colors px-gutter-md py-gutter-sm text-start"
              >
                <MaterialIcon name={item.icon} className="text-title-md text-brand" />
                <span className="font-label text-label-sm text-ink">{item.label}</span>
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-2 lg:grid-cols-5 gap-gutter-sm">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="جستجو با شماره شاسی یا مدل..."
            className={`${inputCls} col-span-2 lg:col-span-1`}
          />
          <select value={status} onChange={(e) => setStatus(e.target.value as 'all' | CarStatus)} className={inputCls}>
            <option value="all">همه وضعیت‌ها</option>
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {CAR_STATUS_LABELS[s]}
              </option>
            ))}
          </select>
          <select value={shipId} onChange={(e) => setShipId(e.target.value)} className={inputCls}>
            <option value="all">همه کشتی‌ها</option>
            {meta.ships.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select value={declarationId} onChange={(e) => setDeclarationId(e.target.value)} className={inputCls}>
            <option value="all">همه اظهارها</option>
            {meta.declarations.map((d) => (
              <option key={d.id} value={d.id}>
                {d.declaration_code}
              </option>
            ))}
          </select>
          <select value={trailerId} onChange={(e) => setTrailerId(e.target.value)} className={inputCls}>
            <option value="all">همه تریلی‌ها</option>
            {meta.trailers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.plate}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="py-gutter-xl text-center text-ink-muted font-label text-label-sm">در حال بارگذاری...</div>
        ) : cars.length === 0 ? (
          <EmptyState
            icon="directions_car"
            title="خودرویی یافت نشد"
            description="فیلترها را تغییر دهید یا خودروی جدید در دبی ثبت کنید."
          />
        ) : (
          <div className="flex flex-col gap-gutter-sm">
            {cars.map((car) => (
              <button
                key={car.vin}
                type="button"
                onClick={() => navigate('admin-car-detail', { orderId: car.vin })}
                className="w-full text-start rounded-md bg-surface-card border border-line hover:border-accent transition-colors p-gutter-md flex flex-col sm:flex-row sm:items-center gap-gutter-sm"
              >
                {car.images[0] ? (
                  <img src={car.images[0]} alt={car.name} className="w-16 h-16 rounded-md object-cover shrink-0" />
                ) : (
                  <span className="w-16 h-16 rounded-md bg-surface-subtle inline-flex items-center justify-center shrink-0">
                    <MaterialIcon name="directions_car" className="text-title-lg text-ink-muted" />
                  </span>
                )}
                <span className="flex-1 min-w-0 flex flex-col gap-1">
                  <span className="font-headline text-title-sm text-ink truncate">
                    {car.name || car.model}
                    <span className="text-ink-muted font-label text-label-sm ms-2 bidi-ltr">{car.vin}</span>
                  </span>
                  <span className="font-label text-label-sm text-ink-muted truncate">
                    {car.declarationCode ? `اظهار: ${car.declarationCode}` : 'بدون اظهار'} ·{' '}
                    {car.trailerPlate ? `تریلی: ${car.trailerPlate}` : 'بدون تریلی'} · {car.currentLocation}
                  </span>
                </span>
                <span
                  className={`inline-flex items-center rounded-full border px-gutter-md py-1 font-label text-label-sm whitespace-nowrap ${STATUS_TONE[car.status]}`}
                >
                  {CAR_STATUS_LABELS[car.status]}
                </span>
                <MaterialIcon name="chevron_left" className="text-title-md text-ink-muted shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
