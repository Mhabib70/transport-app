import React from 'react';
import { useApp } from '../context/AppContext';
import type { ScreenId } from '../types';
import { MaterialIcon } from './MaterialIcon';

interface NavItem {
  id: ScreenId;
  label: string;
  icon: string;
  matchScreens?: ScreenId[];
}

export function BottomNav() {
  const { currentScreen, navigate, userRole, notifications, setMobileDrawerOpen } = useApp();
  const unreadCount = notifications.filter((n) => !n.read).length;

  if (currentScreen === 'login' || currentScreen === 'not-found') {
    return null;
  }

  const isAdminDock = userRole === 'admin' || currentScreen.startsWith('admin-');

  const customerItems: NavItem[] = [
    { id: 'dashboard', label: 'داشبورد', icon: 'home' },
    { id: 'orders', label: 'سفارش‌ها', icon: 'directions_car' },
    {
      id:
        currentScreen === 'notifications'
          ? 'notifications'
          : currentScreen === 'support'
            ? 'support'
            : 'order-tracking',
      label:
        currentScreen === 'notifications'
          ? 'اعلان‌ها'
          : currentScreen === 'support'
            ? 'پشتیبانی'
            : 'پیگیری',
      icon:
        currentScreen === 'notifications'
          ? 'notifications'
          : currentScreen === 'support'
            ? 'support_agent'
            : 'timeline',
      matchScreens: ['order-tracking', 'notifications', 'support'],
    },
    { id: 'profile', label: 'پروفایل', icon: 'person' },
  ];

  const adminItems: NavItem[] = [
    { id: 'admin-dashboard', label: 'داشبورد', icon: 'dashboard' },
    {
      id: 'admin-orders',
      label: 'سفارشات',
      icon: 'list_alt',
      matchScreens: ['admin-orders', 'admin-order-detail', 'admin-order-new'],
    },
    { id: 'admin-shipments', label: 'محموله‌ها', icon: 'local_shipping' },
    {
      id: 'admin-settings',
      label: 'تنظیمات',
      icon: 'settings',
      matchScreens: ['admin-settings', 'admin-users', 'admin-reports'],
    },
  ];

  const items = isAdminDock ? adminItems : customerItems;

  return (
    <nav
      aria-label={isAdminDock ? 'ناوبری مدیریت' : 'ناوبری اصلی'}
      className="lg:hidden fixed bottom-3 inset-x-0 z-30 flex justify-center px-page-margin pointer-events-none"
    >
      <div className="pointer-events-auto flex items-center gap-gutter-xs p-1.5 rounded-full bg-surface-card border border-line shadow-xl">
        {items.map((item) => {
          const isActive =
            currentScreen === item.id ||
            (item.matchScreens ? item.matchScreens.includes(currentScreen) : false);

          if (isActive) {
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                aria-current="page"
                className="inline-flex items-center gap-gutter-xs rounded-full bg-cta text-on-cta px-gutter-md py-2 min-h-[42px] font-label text-label-sm whitespace-nowrap shrink-0 transition-all duration-state-change"
              >
                <MaterialIcon name={item.icon} className="text-title-md" />
                <span>{item.label}</span>
              </button>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              aria-label={item.label}
              className="relative inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-subtle text-ink-muted hover:text-ink transition-colors duration-state-change shrink-0"
            >
              <MaterialIcon name={item.icon} className="text-title-md" />
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          aria-label={unreadCount > 0 ? `منوی کامل (${unreadCount} اعلان خوانده‌نشده)` : 'منوی کامل'}
          className="relative inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-subtle text-brand border border-line hover:border-accent transition-colors duration-state-change shrink-0"
        >
          <MaterialIcon name="menu" className="text-title-md" />
          {unreadCount > 0 && (
            <span className="sr-only">{unreadCount} اعلان خوانده‌نشده</span>
          )}
        </button>
      </div>
    </nav>
  );
}
