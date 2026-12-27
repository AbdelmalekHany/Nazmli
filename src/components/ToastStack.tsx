import { useNazmli } from '../context/NazmliContext';
import { isNativeHostAvailable } from '../utils/desktopBridge';
import { NotificationPopupCard } from './NotificationPopupCard';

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
  const showWebPopup = !isNativeHostAvailable();

  return (
    <>
      {/* Strictly ONE floating popup at a time — queued items transition smoothly in order */}
      {showWebPopup && activeNotification && popupPhase && (
        <div className="fixed bottom-4 end-4 z-50 pointer-events-none flex justify-end">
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
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant p-6 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="relative w-10 h-10 flex items-center justify-center shrink-0">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-1 rounded-full bg-[radial-gradient(circle,rgba(var(--nz-accent-rgb),0.2)_0%,transparent_72%)]"
                />
                <img
                  src="/assets/nazmli-icon.png"
                  alt=""
                  aria-hidden="true"
                  className="nz-brand-icon relative w-full h-full object-contain select-none"
                />
              </div>
              <div>
                <h2 className="font-display text-[18px] text-nz-on-surface">
                  {isAr ? 'نظملي يعمل في شريط النظام' : 'Nazmli is running in the tray'}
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
              onClick={() => setTrayMinimized(false)}
              className="w-full py-2.5 px-4 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[13px] font-semibold hover:opacity-90 transition-opacity"
            >
              {isAr ? 'استعادة نافذة نظملي' : 'Restore Nazmli Window'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
