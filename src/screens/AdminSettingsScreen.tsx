import React, { useCallback, useEffect, useState } from 'react';
import { MaterialIcon } from '../components/MaterialIcon';
import { PageHeader } from '../components/PageHeader';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../api/client';
import type { Language } from '../i18n/translations';

type SettingsTab = 'general' | 'notifications' | 'bale' | 'sms' | 'epl';

interface BotStatusInfo {
  configured: boolean;
  embedEnabled: boolean;
  mode: string;
  appUrl: string | null;
  health: { ok?: boolean; mode?: string } | null;
  running: boolean;
  baleConnectedUsers: number;
}

export function AdminSettingsScreen() {
  const { settings, updateSettings, isMutating, staffRole, t, formatNumber } = useApp();
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');

  const [siteName, setSiteName] = useState(settings.siteName);
  const [defaultLanguage, setDefaultLanguage] = useState(settings.defaultLanguage);
  const [supportPhone, setSupportPhone] = useState(settings.supportPhone);
  const [supportEmail, setSupportEmail] = useState(settings.supportEmail);
  const [customsTemplate, setCustomsTemplate] = useState(settings.customsTemplate);
  const [baleTemplate, setBaleTemplate] = useState(settings.baleTemplate);
  const [smsTemplate, setSmsTemplate] = useState(settings.smsTemplate);
  const [eplAutoSync, setEplAutoSync] = useState(settings.eplAutoSync);

  // Live bot connection status (Settings -> Bale tab)
  const [botStatus, setBotStatus] = useState<BotStatusInfo | null>(null);
  const [botChecking, setBotChecking] = useState(false);
  const [botCheckFailed, setBotCheckFailed] = useState(false);

  useEffect(() => {
    setSiteName(settings.siteName);
    setDefaultLanguage(settings.defaultLanguage);
    setSupportPhone(settings.supportPhone);
    setSupportEmail(settings.supportEmail);
    setCustomsTemplate(settings.customsTemplate);
    setBaleTemplate(settings.baleTemplate);
    setSmsTemplate(settings.smsTemplate);
    setEplAutoSync(settings.eplAutoSync);
  }, [settings]);

  const refreshBotStatus = useCallback(async () => {
    setBotChecking(true);
    setBotCheckFailed(false);
    try {
      const res = await apiFetch<BotStatusInfo>('/api/admin/bot/status');
      setBotStatus(res);
    } catch {
      setBotCheckFailed(true);
    } finally {
      setBotChecking(false);
    }
  }, []);

  useEffect(() => {
    void refreshBotStatus();
  }, [refreshBotStatus]);

  const isSuperAdmin = staffRole === 'admin';

  const templateTokens = [
    { token: '{order_code}', label: t.adminSettings.tokenOrderCode },
    { token: '{stage_name}', label: t.adminSettings.tokenStageName },
  ];

  const tabs: { id: SettingsTab; label: string }[] = [
    { id: 'general', label: t.adminSettings.tabGeneral },
    { id: 'notifications', label: t.adminSettings.tabNotifications },
    { id: 'bale', label: t.adminSettings.tabBale },
    { id: 'sms', label: t.adminSettings.tabSms },
    { id: 'epl', label: t.adminSettings.tabEpl },
  ];

  const appendTemplateToken = (token: string) => {
    if (!isSuperAdmin) return;
    if (activeTab === 'notifications') {
      setCustomsTemplate((prev) =>
        prev.endsWith(' ') || prev === '' ? `${prev}${token}` : `${prev} ${token}`
      );
    } else if (activeTab === 'bale') {
      setBaleTemplate((prev) =>
        prev.endsWith(' ') || prev === '' ? `${prev}${token}` : `${prev} ${token}`
      );
    } else if (activeTab === 'sms') {
      setSmsTemplate((prev) =>
        prev.endsWith(' ') || prev === '' ? `${prev}${token}` : `${prev} ${token}`
      );
    }
  };

  const handleSave = () => {
    updateSettings({
      customsTemplate,
      baleTemplate,
      smsTemplate,
      eplAutoSync,
      siteName,
      defaultLanguage,
      supportPhone,
      supportEmail,
    });
  };

  const inputCls =
    'w-full rounded-md bg-surface-subtle border border-line px-gutter-lg py-gutter-sm font-body text-body-md text-ink focus:border-accent focus:outline-none read-only:opacity-75';

  const botStateTone = !botStatus
    ? 'muted'
    : !botStatus.configured
      ? 'muted'
      : botStatus.running
        ? 'success'
        : 'danger';

  return (
    <div className="min-h-screen w-full bg-canvas flex flex-col justify-between pb-24 lg:pb-10">
      <PageHeader
        title={t.adminSettings.title}
        kicker={t.adminSettings.kicker}
      />

      <main className="px-page-margin lg:px-0 flex flex-col gap-gutter-lg flex-1">
        {!isSuperAdmin && (
          <div
            role="status"
            className="rounded-lg bg-warning/10 border border-warning/30 px-gutter-lg py-gutter-md flex items-center gap-gutter-sm text-warning"
          >
            <MaterialIcon name="lock" className="text-title-md shrink-0" />
            <span className="font-body text-body-md">{t.adminSettings.readOnlyWarning}</span>
          </div>
        )}

        {/* Tabs */}
        <div className="flex items-center gap-gutter-xs overflow-x-auto pb-gutter-xs">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-full px-gutter-md lg:px-gutter-lg py-gutter-xs font-label text-label-sm shrink-0 whitespace-nowrap transition-colors ${
                activeTab === tab.id
                  ? 'bg-cta text-on-cta'
                  : 'bg-surface-card border border-line text-ink-muted hover:border-accent'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          <section className="lg:col-span-7 rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-md text-ink">
              {activeTab === 'general' && t.adminSettings.headingGeneral}
              {activeTab === 'notifications' && t.adminSettings.headingNotifications}
              {activeTab === 'bale' && t.adminSettings.headingBale}
              {activeTab === 'sms' && t.adminSettings.headingSms}
              {activeTab === 'epl' && t.adminSettings.headingEpl}
            </h2>

            {activeTab === 'general' && (
              <>
                <p className="font-label text-label-sm text-ink-muted">{t.adminSettings.generalDesc}</p>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-ink-muted">
                    {t.adminSettings.labelSiteName}
                  </span>
                  <input
                    type="text"
                    readOnly={!isSuperAdmin}
                    value={siteName}
                    onChange={(e) => setSiteName(e.target.value)}
                    className={inputCls}
                  />
                </label>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-ink-muted">
                    {t.adminSettings.labelDefaultLanguage}
                  </span>
                  <select
                    disabled={!isSuperAdmin}
                    value={defaultLanguage}
                    onChange={(e) => setDefaultLanguage(e.target.value as Language)}
                    className={inputCls}
                  >
                    <option value="fa">{t.languages.fa}</option>
                    <option value="en">{t.languages.en}</option>
                    <option value="ar">{t.languages.ar}</option>
                  </select>
                </label>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-ink-muted">
                    {t.adminSettings.labelSupportPhone}
                  </span>
                  <input
                    type="tel"
                    dir="ltr"
                    readOnly={!isSuperAdmin}
                    value={supportPhone}
                    onChange={(e) => setSupportPhone(e.target.value)}
                    className={inputCls}
                  />
                </label>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-ink-muted">
                    {t.adminSettings.labelSupportEmail}
                  </span>
                  <input
                    type="email"
                    dir="ltr"
                    readOnly={!isSuperAdmin}
                    value={supportEmail}
                    onChange={(e) => setSupportEmail(e.target.value)}
                    className={inputCls}
                  />
                </label>
              </>
            )}

            {activeTab === 'notifications' && (
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-ink-muted">
                  {t.adminSettings.labelCustomsTemplate}
                </span>
                <textarea
                  rows={4}
                  readOnly={!isSuperAdmin}
                  value={customsTemplate}
                  onChange={(e) => setCustomsTemplate(e.target.value)}
                  className={inputCls}
                />
              </label>
            )}

            {activeTab === 'bale' && (
              <>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm text-ink-muted">
                    {t.adminSettings.labelBaleTemplate}
                  </span>
                  <textarea
                    rows={4}
                    readOnly={!isSuperAdmin}
                    value={baleTemplate}
                    onChange={(e) => setBaleTemplate(e.target.value)}
                    className={inputCls}
                  />
                </label>

                {/* Live bot connection status */}
                <div className="rounded-md bg-surface-subtle border border-line p-gutter-md flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <div className="flex items-center gap-gutter-xs">
                      <MaterialIcon
                        name={
                          botStateTone === 'success'
                            ? 'check_circle'
                            : botStateTone === 'danger'
                              ? 'error'
                              : 'circle'
                        }
                        className={`text-title-md shrink-0 ${
                          botStateTone === 'success'
                            ? 'text-success'
                            : botStateTone === 'danger'
                              ? 'text-danger'
                              : 'text-ink-muted'
                        }`}
                      />
                      <span className="font-title text-title-sm text-ink">
                        {t.adminSettings.botStatusTitle}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void refreshBotStatus()}
                      disabled={botChecking}
                      className="inline-flex items-center gap-gutter-xs rounded-full bg-surface-card border border-line px-gutter-md py-gutter-xs font-label text-label-sm text-ink hover:border-accent transition-colors disabled:opacity-60"
                    >
                      <MaterialIcon name="refresh" className="text-body-md shrink-0" />
                      <span>{botChecking ? t.adminSettings.botChecking : t.adminSettings.botRefresh}</span>
                    </button>
                  </div>

                  <span className="font-body text-body-sm text-ink-muted">{t.adminSettings.botEmbeddedNote}</span>

                  {botCheckFailed && (
                    <span className="font-label text-label-sm text-danger">{t.adminSettings.botCheckFailed}</span>
                  )}

                  {botStatus && (
                    <div className="flex flex-col gap-gutter-xs">
                      <span
                        className={`font-body text-body-sm ${
                          botStateTone === 'success'
                            ? 'text-success'
                            : botStateTone === 'danger'
                              ? 'text-danger'
                              : 'text-ink-muted'
                        }`}
                      >
                        {!botStatus.configured
                          ? t.adminSettings.botNotConfigured
                          : botStatus.running
                            ? t.adminSettings.botRunning
                            : t.adminSettings.botStopped}
                      </span>
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="font-label text-label-sm text-ink-muted">
                          {t.adminSettings.botModeLabel}
                        </span>
                        <span className="bidi-ltr font-label text-label-sm text-ink">
                          {botStatus.mode}
                        </span>
                      </div>
                      {botStatus.appUrl && (
                        <div className="flex items-center justify-between gap-gutter-sm">
                          <span className="font-label text-label-sm text-ink-muted">
                            {t.adminSettings.botAppUrlLabel}
                          </span>
                          <span className="bidi-ltr font-label text-label-sm text-ink truncate max-w-48">
                            {botStatus.appUrl}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between gap-gutter-sm">
                        <span className="font-label text-label-sm text-ink-muted">
                          {t.adminSettings.botUsersLabel}
                        </span>
                        <span className="font-label text-label-sm text-ink tabular-nums">
                          {formatNumber(botStatus.baleConnectedUsers)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {activeTab === 'sms' && (
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-ink-muted">
                  {t.adminSettings.labelSmsTemplate}
                </span>
                <textarea
                  rows={4}
                  readOnly={!isSuperAdmin}
                  value={smsTemplate}
                  onChange={(e) => setSmsTemplate(e.target.value)}
                  className={inputCls}
                />
              </label>
            )}

            {(activeTab === 'notifications' || activeTab === 'bale' || activeTab === 'sms') && (
              <div className="flex flex-wrap items-center gap-gutter-xs">
                <span className="font-label text-label-sm text-ink-muted me-gutter-xs">
                  {t.adminSettings.addTokenLabel}
                </span>
                {templateTokens.map((item) => (
                  <button
                    key={item.token}
                    type="button"
                    disabled={!isSuperAdmin}
                    onClick={() => appendTemplateToken(item.token)}
                    className="inline-flex items-center gap-gutter-xs rounded-full bg-surface-subtle border border-line px-gutter-md py-gutter-xs font-label text-label-sm text-ink hover:border-accent transition-colors disabled:opacity-50"
                  >
                    <span className="bidi-ltr text-brand">{item.token}</span>
                    <span className="text-ink-muted">({item.label})</span>
                  </button>
                ))}
              </div>
            )}

            {activeTab === 'epl' && (
              <div className="flex items-center justify-between gap-gutter-md py-gutter-sm">
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-body text-body-md text-ink">
                    {t.adminSettings.eplAutoTitle} <span className="bidi-ltr">EPL</span>
                  </span>
                  <span className="font-label text-label-sm text-ink-muted">
                    {t.adminSettings.eplAutoDesc}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={!isSuperAdmin}
                  onClick={() => setEplAutoSync((v) => !v)}
                  className={`px-gutter-md py-gutter-xs rounded-full font-label text-label-sm shrink-0 transition-colors disabled:opacity-60 ${
                    eplAutoSync
                      ? 'bg-success text-on-success'
                      : 'bg-surface-elevated border border-line text-ink-muted'
                  }`}
                >
                  {eplAutoSync ? t.common.active : t.common.inactive}
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={isMutating || !isSuperAdmin}
              onClick={handleSave}
              className="w-full rounded-full bg-cta text-on-cta py-gutter-md px-gutter-xl font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-60"
            >
              <span>
                {!isSuperAdmin
                  ? t.adminSettings.saveAdminOnly
                  : isMutating
                    ? t.common.saving
                    : t.adminSettings.saveSettings}
              </span>
            </button>
          </section>

          {/* Integration Status & Live Template Preview Column */}
          <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
            {activeTab !== 'epl' && activeTab !== 'general' && (
              <section className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex flex-col gap-gutter-sm">
                <div className="flex items-center justify-between gap-gutter-sm pb-gutter-xs border-b border-line">
                  <div className="flex items-center gap-gutter-xs">
                    <MaterialIcon name="visibility" className="text-title-md text-brand shrink-0" />
                    <h2 className="font-title text-title-md text-ink">
                      {t.adminSettings.livePreviewTitle}
                    </h2>
                  </div>
                  <span className="bidi-ltr font-label text-label-sm text-ink-muted tabular-nums">
                    ORD-1403-0042
                  </span>
                </div>
                <p className="font-label text-label-sm text-ink-muted">
                  {t.adminSettings.livePreviewDesc}
                </p>
                <div className="rounded-md bg-surface-subtle border border-line p-gutter-md font-body text-body-md text-ink leading-relaxed">
                  {(activeTab === 'notifications'
                    ? customsTemplate
                    : activeTab === 'bale'
                      ? baleTemplate
                      : smsTemplate
                  )
                    .replace(/\{order_code\}/g, 'ORD-1403-0042')
                    .replace(/\{stage_name\}/g, t.adminSettings.livePreviewStageSample)}
                </div>
              </section>
            )}

            <section className="rounded-lg bg-surface-card border border-line card-elevated p-gutter-lg flex flex-col gap-gutter-sm">
              <h2 className="font-title text-title-md text-ink">
                {t.adminSettings.connectedServicesTitle}
              </h2>
              <div className="flex items-center justify-between py-gutter-sm border-b border-line">
                <span className="font-body text-body-md text-ink">
                  {t.adminSettings.baleBotService}
                </span>
                <span
                  className={`inline-flex items-center gap-gutter-xs font-label text-label-sm ${
                    botStateTone === 'success'
                      ? 'text-success'
                      : botStateTone === 'danger'
                        ? 'text-danger'
                        : 'text-ink-muted'
                  }`}
                >
                  <MaterialIcon
                    name={
                      botStateTone === 'success'
                        ? 'check_circle'
                        : botStateTone === 'danger'
                          ? 'error'
                          : 'circle'
                    }
                    className="text-body-md"
                  />
                  {botStatus
                    ? !botStatus.configured
                      ? t.adminSettings.botNotConfigured
                      : botStatus.running
                        ? t.common.connected
                        : t.adminSettings.botStopped
                    : t.adminSettings.botChecking}
                </span>
              </div>
              <div className="flex items-center justify-between py-gutter-sm border-b border-line">
                <span className="font-body text-body-md text-ink">
                  {t.adminSettings.smsService}
                </span>
                <span className="font-label text-label-sm text-brand tabular-nums">
                  {t.adminSettings.smsSentCount(formatNumber(settings.smsCountSent.toLocaleString()))}
                </span>
              </div>
              <div className="flex items-center justify-between py-gutter-sm">
                <span className="font-body text-body-md text-ink">
                  {t.adminSettings.eplPortal} <span className="bidi-ltr">EPL</span>
                </span>
                <span className="font-label text-label-sm text-ink-muted">
                  {eplAutoSync ? t.adminSettings.autoSyncLabel : t.adminSettings.manualSyncLabel}
                </span>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
