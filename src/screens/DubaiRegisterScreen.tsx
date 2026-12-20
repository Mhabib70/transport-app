import React, { useEffect, useState } from 'react';
import { apiFetch } from '../api/client';
import { MaterialIcon } from '../components/MaterialIcon';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import type { TransportCar } from '../types';

interface CarDraft {
  vin: string;
  model: string;
  name: string;
  color: string;
  ownerName: string;
  customerEmail: string;
}

const EMPTY_CAR: CarDraft = { vin: '', model: '', name: '', color: '', ownerName: '', customerEmail: '' };

export function DubaiRegisterScreen() {
  const { goBack, showToast } = useApp();
  const [ships, setShips] = useState<Array<{ id: string; name: string }>>([]);
  const [declarations, setDeclarations] = useState<
    Array<{ id: string; declaration_code: string; car_count: number; registered_count: number; ship_name?: string }>
  >([]);

  const [shipMode, setShipMode] = useState<'existing' | 'new'>('existing');
  const [shipId, setShipId] = useState('');
  const [newShipName, setNewShipName] = useState('');
  const [newShipDeparture, setNewShipDeparture] = useState('');

  const [declMode, setDeclMode] = useState<'existing' | 'new'>('new');
  const [declId, setDeclId] = useState('');
  const [declCode, setDeclCode] = useState('');
  const [declCount, setDeclCount] = useState('');

  const [cars, setCars] = useState<CarDraft[]>([{ ...EMPTY_CAR }]);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [issuedBol, setIssuedBol] = useState<Array<{ vin: string; url: string }>>([]);

  useEffect(() => {
    apiFetch<{ ships: Array<{ id: string; name: string }>; declarations: Array<{ id: string; declaration_code: string; car_count: number; registered_count: number; ship_name?: string }> }>(
      '/api/transport/meta'
    )
      .then((res) => {
        setShips(res.ships);
        setDeclarations(res.declarations);
        if (res.ships[0]) setShipId(res.ships[0].id);
        if (res.declarations[0]) setDeclId(res.declarations[0].id);
      })
      .catch(() => undefined);
  }, []);

  const inputCls =
    'w-full rounded-md bg-surface-subtle border border-line text-ink px-gutter-md py-2 font-label text-label-sm focus:outline-none focus:border-accent';
  const labelCls = 'font-label text-label-sm text-ink-muted flex flex-col gap-1';

  const updateCar = (index: number, patch: Partial<CarDraft>) => {
    setCars((prev) => prev.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setIssuedBol([]);

    const validCars = cars.filter((c) => c.vin.trim() && c.model.trim());
    if (validCars.length === 0) {
      setFormError('حداقل یک خودرو با شماره شاسی و مدل وارد کنید.');
      return;
    }

    setBusy(true);
    try {
      let finalShipId = shipId;
      if (shipMode === 'new') {
        if (!newShipName.trim()) throw new Error('نام کشتی جدید الزامی است.');
        const shipRes = await apiFetch<{ id: string }>('/api/transport/ships', {
          method: 'POST',
          body: JSON.stringify({ name: newShipName.trim(), departureDate: newShipDeparture }),
        });
        finalShipId = shipRes.id;
      }
      if (!finalShipId) throw new Error('کشتی را انتخاب یا ثبت کنید.');

      let finalDeclId = declId;
      if (declMode === 'new') {
        if (!declCode.trim()) throw new Error('کد اظهار الزامی است.');
        const declRes = await apiFetch<{ id: string }>('/api/transport/declarations', {
          method: 'POST',
          body: JSON.stringify({
            shipId: finalShipId,
            declarationCode: declCode.trim(),
            carCount: Number(declCount) || validCars.length,
          }),
        });
        finalDeclId = declRes.id;
      }
      if (!finalDeclId) throw new Error('اظهار را انتخاب یا ثبت کنید.');

      const bolLinks: Array<{ vin: string; url: string }> = [];
      for (const draft of validCars) {
        const res = await apiFetch<{ car: TransportCar }>('/api/transport/cars', {
          method: 'POST',
          body: JSON.stringify({
            declarationId: finalDeclId,
            vin: draft.vin.trim(),
            model: draft.model.trim(),
            name: draft.name.trim() || draft.model.trim(),
            color: draft.color.trim(),
            ownerName: draft.ownerName.trim(),
            customerEmail: draft.customerEmail.trim() || undefined,
          }),
        });
        if (res.car.bolUrl) bolLinks.push({ vin: res.car.vin, url: res.car.bolUrl });
      }
      setIssuedBol(bolLinks);
      setCars([{ ...EMPTY_CAR }]);
      showToast(`${bolLinks.length} خودرو ثبت و بارنامه صادر شد`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'خطا در ثبت اطلاعات');
    } finally {
      setBusy(false);
    }
  };

  const copyLink = (url: string) => {
    const full = `${window.location.origin}${url}`;
    navigator.clipboard.writeText(full).then(
      () => showToast('لینک بارنامه کپی شد'),
      () => showToast(full)
    );
  };

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col pb-24 lg:pb-10">
      <PageHeader title="ثبت خودرو در دبی" kicker="کشتی ← اظهار ← خودروها ← بارنامه" onBack={goBack} />

      <form onSubmit={submit} className="px-page-margin lg:px-0 flex flex-col gap-gutter-lg max-w-3xl">
        <section className="rounded-md bg-surface-card border border-line p-gutter-md flex flex-col gap-gutter-sm">
          <h2 className="font-headline text-title-sm text-ink flex items-center gap-gutter-xs">
            <MaterialIcon name="directions_boat" className="text-title-md text-brand" />
            کشتی
          </h2>
          <div className="flex gap-gutter-sm">
            <button
              type="button"
              onClick={() => setShipMode('existing')}
              className={`flex-1 rounded-md border px-gutter-md py-2 font-label text-label-sm transition-colors ${shipMode === 'existing' ? 'border-accent bg-surface-subtle text-ink' : 'border-line text-ink-muted'}`}
            >
              انتخاب کشتی موجود
            </button>
            <button
              type="button"
              onClick={() => setShipMode('new')}
              className={`flex-1 rounded-md border px-gutter-md py-2 font-label text-label-sm transition-colors ${shipMode === 'new' ? 'border-accent bg-surface-subtle text-ink' : 'border-line text-ink-muted'}`}
            >
              کشتی جدید
            </button>
          </div>
          {shipMode === 'existing' ? (
            <select value={shipId} onChange={(e) => setShipId(e.target.value)} className={inputCls}>
              <option value="">انتخاب کشتی...</option>
              {ships.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <input value={newShipName} onChange={(e) => setNewShipName(e.target.value)} placeholder="نام کشتی" className={inputCls} />
              <input value={newShipDeparture} onChange={(e) => setNewShipDeparture(e.target.value)} placeholder="تاریخ حرکت از دبی" className={inputCls} />
            </div>
          )}
        </section>

        <section className="rounded-md bg-surface-card border border-line p-gutter-md flex flex-col gap-gutter-sm">
          <h2 className="font-headline text-title-sm text-ink flex items-center gap-gutter-xs">
            <MaterialIcon name="description" className="text-title-md text-brand" />
            اظهار گمرکی
          </h2>
          <div className="flex gap-gutter-sm">
            <button
              type="button"
              onClick={() => setDeclMode('existing')}
              className={`flex-1 rounded-md border px-gutter-md py-2 font-label text-label-sm transition-colors ${declMode === 'existing' ? 'border-accent bg-surface-subtle text-ink' : 'border-line text-ink-muted'}`}
            >
              اظهار موجود
            </button>
            <button
              type="button"
              onClick={() => setDeclMode('new')}
              className={`flex-1 rounded-md border px-gutter-md py-2 font-label text-label-sm transition-colors ${declMode === 'new' ? 'border-accent bg-surface-subtle text-ink' : 'border-line text-ink-muted'}`}
            >
              اظهار جدید
            </button>
          </div>
          {declMode === 'existing' ? (
            <select value={declId} onChange={(e) => setDeclId(e.target.value)} className={inputCls}>
              <option value="">انتخاب اظهار...</option>
              {declarations.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.declaration_code} — {d.registered_count}/{d.car_count} خودرو
                </option>
              ))}
            </select>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <input value={declCode} onChange={(e) => setDeclCode(e.target.value)} placeholder="کد اظهار / شماره سند" className={inputCls} />
              <input
                value={declCount}
                onChange={(e) => setDeclCount(e.target.value)}
                placeholder="تعداد خودروهای اظهار"
                inputMode="numeric"
                className={inputCls}
              />
            </div>
          )}
        </section>

        <section className="rounded-md bg-surface-card border border-line p-gutter-md flex flex-col gap-gutter-sm">
          <h2 className="font-headline text-title-sm text-ink flex items-center gap-gutter-xs">
            <MaterialIcon name="directions_car" className="text-title-md text-brand" />
            خودروها ({cars.length})
          </h2>
          {cars.map((car, index) => (
            <div key={index} className="flex flex-col gap-gutter-sm rounded-md border border-line p-gutter-sm">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-sm text-brand">خودرو {index + 1}</span>
                {cars.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setCars((prev) => prev.filter((_, i) => i !== index))}
                    className="text-ink-muted hover:text-danger"
                    aria-label="حذف خودرو"
                  >
                    <MaterialIcon name="delete" className="text-title-md" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                <input value={car.vin} onChange={(e) => updateCar(index, { vin: e.target.value })} placeholder="شماره شاسی (VIN) *" className={inputCls} />
                <input value={car.model} onChange={(e) => updateCar(index, { model: e.target.value })} placeholder="مدل *" className={inputCls} />
                <input value={car.name} onChange={(e) => updateCar(index, { name: e.target.value })} placeholder="نام خودرو" className={inputCls} />
                <input value={car.color} onChange={(e) => updateCar(index, { color: e.target.value })} placeholder="رنگ" className={inputCls} />
                <input value={car.ownerName} onChange={(e) => updateCar(index, { ownerName: e.target.value })} placeholder="مالک / تحویل‌دهنده" className={inputCls} />
                <input value={car.customerEmail} onChange={(e) => updateCar(index, { customerEmail: e.target.value })} placeholder="ایمیل مشتری (اختیاری)" className={inputCls} />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setCars((prev) => [...prev, { ...EMPTY_CAR }])}
            className="inline-flex items-center justify-center gap-gutter-xs rounded-full bg-surface-subtle border border-line hover:border-accent px-gutter-lg py-2 font-label text-label-sm text-ink transition-colors"
          >
            <MaterialIcon name="add" className="text-title-md" />
            افزودن خودرو
          </button>
        </section>

        {formError && (
          <div className="rounded-md border border-danger/40 bg-danger/10 px-gutter-md py-gutter-sm font-label text-label-sm text-danger">
            {formError}
          </div>
        )}

        <button
          type="submit"
          disabled={busy}
          className="inline-flex items-center justify-center gap-gutter-xs rounded-full bg-cta text-on-cta px-gutter-lg py-gutter-sm font-label text-label-sm hover:opacity-90 transition-opacity disabled:opacity-50"
        >
          <MaterialIcon name="save" className="text-title-md" />
          {busy ? 'در حال ثبت...' : 'ثبت و صدور بارنامه'}
        </button>

        {issuedBol.length > 0 && (
          <section className="rounded-md bg-surface-card border border-accent p-gutter-md flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-title-sm text-ink flex items-center gap-gutter-xs">
              <MaterialIcon name="qr_code" className="text-title-md text-brand" />
              لینک‌های بارنامه صادرشده
            </h2>
            {issuedBol.map((item) => (
              <div key={item.vin} className="flex items-center justify-between gap-gutter-sm">
                <span className="bidi-ltr font-label text-label-sm text-ink-muted truncate">{item.vin}</span>
                <button
                  type="button"
                  onClick={() => copyLink(item.url)}
                  className="inline-flex items-center gap-gutter-xs rounded-full bg-surface-subtle border border-line hover:border-accent px-gutter-md py-1 font-label text-label-sm text-ink transition-colors shrink-0"
                >
                  <MaterialIcon name="content_copy" className="text-title-md" />
                  کپی لینک
                </button>
              </div>
            ))}
          </section>
        )}
      </form>
    </div>
  );
}
