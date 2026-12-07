import React from 'react';
import { useApp } from '../context/AppContext';
import type { ScreenId } from '../types';
import { toPersianDigits } from '../utils/persian';
import { MaterialIcon } from './MaterialIcon';
import { UserAvatar } from './UserAvatar';

interface NavGroup {
  title: string;
  items: { id: ScreenId; label: string; icon: string }[];
}

export function DesktopSidebar() {
  const {
    authUser,
    currentScreen,
    navigate,
    userRole,
    staffRole,
    switchPortalRole,
    currentUserName,
    currentUserEmail,
    orders,
    notifications,
    theme,
    toggleTheme,
    resetDemoData,
    logout,
  } = useApp();

  const unreadCount = notifications.filter((n) => !n.read).length;
  const canResetDemo = userRole === 'admin' && staffRole === 'admin';

  const customerGroup: NavGroup = {
    title: 'پنل مشتری',
    items: [
      { id: 'dashboard', label: 'داشبورد مشتری', icon: 'home' },
      { id: 'orders', label: 'جستجو و مرور سفارش‌ها', icon: 'directions_car' },
      { id: 'order-tracking', label: 'پیگیری سفارش (۶ مرحله)', icon: 'timeline' },
      { id: 'notifications', label: 'اعلان‌ها', icon: 'notifications' },
      { id: 'support', label: 'پشتیبانی و تیکت‌ها', icon: 'support_agent' },
      { id: 'profile', label: 'پروفایل کاربری', icon: 'person' },
    ],
  };

  const adminGroup: NavGroup = {
    title: 'عملیات مدیریت',
    items: [
      { id: 'admin-dashboard', label: 'داشبورد مدیر', icon: 'dashboard' },
      { id: 'admin-orders', label: 'مدیریت سفارشات', icon: 'list_alt' },
      { id: 'admin-order-detail', label: 'جزئیات و تغییر مرحله', icon: 'fact_check' },
      { id: 'admin-order-new', label: 'ثبت سفارش جدید', icon: 'add_circle' },
      { id: 'admin-shipments', label: 'مدیریت محموله‌ها', icon: 'local_shipping' },
      { id: 'admin-users', label: 'مدیریت کاربران', icon: 'group' },
      { id: 'admin-reports', label: 'گزارش‌های سامانه', icon: 'bar_chart' },
      { id: 'admin-settings', label: 'تنظیمات سامانه', icon: 'settings' },
    ],
  };

  const visibleGroups: NavGroup[] = userRole === 'admin' ? [adminGroup] : [customerGroup];

  return (
    <aside className="hidden lg:flex lg:flex-col lg:w-72 lg:fixed lg:inset-y-0 lg:right-0 bg-surface border-l border-line p-gutter-lg justify-between overflow-y-auto z-40">
      <div className="flex flex-col gap-gutter-lg">
        {/* Brand Wordmark */}
        <div className="flex items-center gap-gutter-md pb-gutter-md border-b border-line">
          <span className="w-10 h-10 rounded-full bg-surface-subtle border border-accent inline-flex items-center justify-center text-brand shrink-0">
            <MaterialIcon name="directions_car" className="text-title-lg" />
          </span>
          <div className="flex flex-col min-w-0">
            <span className="font-headline text-title-md text-ink truncate">
              رهگیری واردات خودرو
            </span>
            <span className="font-label text-label-sm text-ink-muted truncate">
              دبی · بندرعباس · تهران
            </span>
          </div>
        </div>

        {/* Role Switcher */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-surface-subtle border border-line">
          <button
            type="button"
            onClick={() => switchPortalRole('customer')}
            className={`py-gutter-xs px-gutter-sm rounded-full font-label text-label-sm transition-colors whitespace-nowrap ${
              userRole === 'customer'
                ? 'bg-cta text-on-cta'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            پنل مشتری
          </button>
          <button
            type="button"
            onClick={() => switchPortalRole('admin')}
            className={`py-gutter-xs px-gutter-sm rounded-full font-label text-label-sm transition-colors whitespace-nowrap ${
              userRole === 'admin'
                ? 'bg-cta text-on-cta'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            پنل مدیریت
          </button>
        </div>

        {/* Role-Scoped Navigation */}
        <nav aria-label="فهرست صفحات سامانه" className="flex flex-col gap-gutter-lg">
          {visibleGroups.map((group) => (
            <div key={group.title} className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-brand px-gutter-sm pb-gutter-xs">
                {group.title}
              </span>
              {group.items.map((item) => {
                const active = currentScreen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      navigate(item.id, {
                        editOrderId: item.id === 'admin-order-new' ? null : undefined,
                      })
                    }
                    className={`w-full flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded-md font-label text-label-sm text-right transition-colors duration-state-change whitespace-nowrap ${
                      active
                        ? 'bg-surface-card border border-accent text-ink card-elevated'
                        : 'text-ink-muted hover:bg-surface-subtle hover:text-ink border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-gutter-sm min-w-0">
                      <MaterialIcon
                        name={item.icon}
                        className={`text-title-md shrink-0 ${active ? 'text-brand' : ''}`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.id === 'notifications' && unreadCount > 0 && (
                      <span className="font-label text-label-sm text-warning tabular-nums shrink-0">
                        {toPersianDigits(unreadCount)}
                      </span>
                    )}
                    {(item.id === 'orders' || item.id === 'admin-orders') && orders.length > 0 && (
                      <span className="font-label text-label-sm text-ink-muted tabular-nums shrink-0">
                        {toPersianDigits(orders.length)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Active User & Actions Footer */}
      <div className="pt-gutter-md border-t border-line flex flex-col gap-gutter-sm mt-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <UserAvatar src={authUser?.avatarUrl} name={currentUserName} size="sm" />
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-sm text-ink truncate">
                {currentUserName}
              </span>
              <span className="bidi-ltr font-label text-label-sm text-ink-muted truncate text-right">
                {currentUserEmail}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-gutter-xs shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === 'dark' ? 'حالت روشن' : 'حالت تیره'}
              aria-label={theme === 'dark' ? 'تغییر به حالت روشن' : 'تغییر به حالت تیره'}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-subtle border border-line text-brand hover:border-accent transition-colors"
            >
              <MaterialIcon name={theme === 'dark' ? 'light_mode' : 'dark_mode'} className="text-title-md" />
            </button>
            {canResetDemo && (
              <button
                type="button"
                onClick={resetDemoData}
                title="بازنشانی داده‌های نمونه"
                aria-label="بازنشانی داده‌های نمونه"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-subtle border border-line text-ink-muted hover:border-accent hover:text-brand transition-colors"
              >
                <MaterialIcon name="restart_alt" className="text-title-md" />
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              title="خروج از حساب"
              aria-label="خروج از حساب"
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-subtle border border-line text-ink-muted hover:border-danger hover:text-danger transition-colors"
            >
              <MaterialIcon name="logout" className="text-title-md" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
