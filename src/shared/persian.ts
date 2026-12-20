import type { CarStatus, CustomsStatus, CustomerFieldKey, UserRole } from '../types';

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit);
}

export function toEnglishDigits(input: string | number): string {
  return String(input)
    .replace(/[۰-۹]/g, (char) => String(char.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (char) => String(char.charCodeAt(0) - 0x0660));
}

export function normalizePersianDateForCompare(dateStr: string): string {
  return toEnglishDigits(dateStr).replace(/[^\d/]/g, '').slice(0, 10);
}

export function getCurrentPersianDate(date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const year = parts.find((p) => p.type === 'year')?.value ?? '۱۴۰۵';
    const month = parts.find((p) => p.type === 'month')?.value ?? '۰۹';
    const day = parts.find((p) => p.type === 'day')?.value ?? '۱۶';
    return toPersianDigits(`${year}/${month}/${day}`);
  } catch {
    return '۱۴۰۵/۰۹/۱۶';
  }
}

export function getCurrentPersianDateTime(date = new Date()): string {
  const datePart = getCurrentPersianDate(date);
  try {
    const timePart = new Intl.DateTimeFormat('fa-IR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
    return `${datePart} — ${toPersianDigits(timePart)}`;
  } catch {
    return datePart;
  }
}

export function getStagePercentage(stage: number): number {
  const map: Record<number, number> = {
    1: 17,
    2: 33,
    3: 50,
    4: 67,
    5: 83,
    6: 100,
  };
  return map[stage] ?? 17;
}

export const STAGE_TITLES: Record<number, string> = {
  1: 'ثبت و تأیید سفارش',
  2: 'خرید و ارسال از دبی',
  3: 'حمل بین‌المللی و رسیدن به بندر',
  4: 'ترخیص گمرکی',
  5: 'حمل داخلی',
  6: 'تحویل نهایی',
};

export const STAGE_SHORT_LABELS: Record<number, string> = {
  1: 'ثبت سفارش',
  2: 'ارسال از دبی',
  3: 'در بندر',
  4: 'ترخیص گمرکی',
  5: 'حمل داخلی',
  6: 'تحویل شده',
};

export const CUSTOMS_LABELS: Record<CustomsStatus, string> = {
  green: 'گمرک: سبز',
  yellow: 'گمرک: زرد',
  red: 'گمرک: قرمز',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  customer: 'مشتری',
  admin: 'مدیر اصلی',
  sales: 'کارشناس فروش',
  dubai_agent: 'کاربر دبی',
  transport_operator: 'اپراتور حمل',
  manager: 'عضو مدیریتی (تأییدکننده)',
  lenghe_user: 'کاربر لنگه',
  anzali_user: 'کاربر انزلی',
};

export const CAR_STATUS_LABELS: Record<CarStatus, string> = {
  registered_dubai: 'ثبت در دبی',
  loaded_lenghe: 'ترخیص و بارگیری لنگه',
  in_transit: 'در مسیر به انزلی',
  unloaded_anzali: 'تخلیه و کنترل شاسی انزلی',
  ready_for_delivery: 'آماده تحویل',
  delivered: 'تحویل شده',
};

export const CUSTOMER_FIELD_LABELS: Record<CustomerFieldKey, string> = {
  current_location: 'مکان فعلی خودرو',
  vin: 'شماره شاسی (VIN)',
  driver_name: 'نام راننده',
  origin: 'مبدأ حمل (دبی)',
  general_status: 'وضعیت کلی',
  loading_date: 'تاریخ بارگیری از لنگه',
  declaration_code: 'کد اظهار گمرکی',
  owner_info: 'اطلاعات مالک',
  national_id: 'کد ملی',
  mobile: 'شماره موبایل',
  owner_form: 'فرم‌های ترخیص مالک',
  videos: 'ویدیوها',
  internal_notes: 'یادداشت‌های داخلی',
};

export const DEFAULT_VISIBLE_CUSTOMER_FIELDS: CustomerFieldKey[] = [
  'current_location',
  'vin',
  'driver_name',
  'origin',
  'general_status',
  'loading_date',
];
