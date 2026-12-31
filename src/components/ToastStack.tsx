import { useNazmli } from '../context/NazmliContext';
import { isNativeHostAvailable, triggerDesktopWindowAction } from '../utils/desktopBridge';
import { NotificationPopupCard } from './NotificationPopupCard';
import { RosetteWatermark } from './RosetteWatermark';

export function ToastStack() {
  const {
    data,
    activeNotification,
    queuedNotificationCount,
    popupPhase,
    dismissActiveNotification,
    clearNotificationQueue,
    triggerPopupAction,
    trayMinimized,
    setTrayMinimized,
    prayers,
    pendingCount,
  } = useNazmli();
  const isAr = data.preferences.language === 'ar';
  const showWebPopup = !isNativeHostAvailable() || Boolean(activeNotification?.forceInApp);

  return (
    <>
      {/* Strictly ONE floating popup at a time — queued items transition smoothly in order */}
      {showWebPopup && activeNotification && popupPhase && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 end-4 z-50 pointer-events-none flex justify-end"
        >
          <NotificationPopupCard
            key={activeNotification.id}
            id={activeNotification.id}
            title={activeNotification.title}
            body={activeNotification.body}
            subtitle={activeNotification.subtitle}
            kind={activeNotification.kind}
            timestamp={activeNotification.timestamp}
            durationMs={activeNotification.durationMs}
            waitingCount={queuedNotificationCount}
            phase={popupPhase}
            isAr={isAr}
            actions={activeNotification.actions}
            undoLabel={activeNotification.undoLabel}
            onUndo={
              activeNotification.onUndo
                ? () => {
                    activeNotification.onUndo?.();
                    dismissActiveNotification();
                  }
                : undefined
            }
            onAction={(actionId) => triggerPopupAction(actionId)}
            onDismiss={dismissActiveNotification}
            onClearQueue={clearNotificationQueue}
          />
        </div>
      )}

      {trayMinimized && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? 'نظملي يعمل في الخلفية' : 'Nazmli is running in the tray'}
          className="nz-backdrop-in fixed inset-0 z-50 bg-black/78 flex items-center justify-center p-6"
        >
          <div className="nz-modal-in nz-notif-card relative overflow-hidden w-full max-w-md rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-primary/35 p-6 flex flex-col gap-4">
            <div aria-hidden="true" data-tone="neutral" className="nz-notif-ambient pointer-events-none absolute inset-0" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-nz-primary/50 to-transparent" />
            <RosetteWatermark className="nz-notif-rosette absolute -bottom-10 -end-10 w-32 h-32 text-nz-primary" />
            <div className="relative z-10 flex items-center gap-3">
              <img
                src="/assets/nazmli-icon.png"
                alt=""
                aria-hidden="true"
                className="nz-brand-icon w-9 h-9 object-contain shrink-0 select-none"
              />
              <div>
                <h2 className="font-display text-[18px] text-nz-on-surface">
                  {isAr ? 'نظملي يعمل في الخلفية' : 'Nazmli is running in the tray'}
                </h2>
                <p className="font-body text-[13px] text-nz-on-surface-variant">
                  {isAr
                    ? 'تبقى تذكيرات الصلاة وتنبيهات المهام نشطة في الخلفية.'
                    : 'Prayer reminders and task alarms stay active in the background.'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between px-3.5 py-2.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-mono text-[12px]">
              <span className="text-nz-on-surface-variant">
                {isAr ? `القادمة: ${prayers.nextPrayer.labelAr}` : `Next: ${prayers.nextPrayer.label}`}
              </span>
              <span className="text-nz-primary tabular-nums">{prayers.nextPrayer.time}</span>
              <span className="text-nz-on-surface-variant tabular-nums">
                {isAr ? `${pendingCount} متبقية` : `${pendingCount} pending`}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                triggerDesktopWindowAction('restore');
                setTrayMinimized(false);
              }}
              className="nz-btn-glow w-full py-2.5 px-4 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[13px] font-semibold"
            >
              {isAr ? 'استعادة نافذة نظملي' : 'Restore Nazmli Window'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
