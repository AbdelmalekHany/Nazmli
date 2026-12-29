import { useCallback, useEffect, useRef, useState } from 'react';
import type { DesktopNotificationPayload, HostPopupState } from '../utils/desktopBridge';
import { NotificationPopupCard } from './NotificationPopupCard';

interface PopupBridgeAPI {
  GetActivePopup?: () => Promise<string>;
  PopupDismissed?: (id: string) => void;
  PopupAction?: (id: string, actionId: string) => void;
  ClearNotificationQueue?: () => void;
  ResizePopup?: (height: number) => void;
}

function getPopupBridge(): PopupBridgeAPI | undefined {
  const goMain = (window as unknown as { go?: { main?: { PopupBridge?: PopupBridgeAPI; App?: PopupBridgeAPI } } })
    .go?.main;
  return goMain?.PopupBridge ?? goMain?.App;
}

function hexToRgbTuple(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '4, 225, 153';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return '4, 225, 153';
  return `${r}, ${g}, ${b}`;
}

/**
 * Standalone frameless popup surface rendered inside the Go/Wails `--popup`
 * topmost non-activating window (`/?popup=1`). Displays strictly one queued
 * Telegram-style notification at a time outside the main Nazmli window.
 */
export function DesktopPopupWindow() {
  const [state, setState] = useState<HostPopupState>({ active: null, waitingCount: 0 });
  const cardHostRef = useRef<HTMLDivElement>(null);

  const applyPayload = useCallback((raw: unknown) => {
    try {
      const parsed = (typeof raw === 'string' ? JSON.parse(raw) : raw) as HostPopupState;
      if (parsed && typeof parsed === 'object') {
        setState({
          active: parsed.active ?? null,
          waitingCount: typeof parsed.waitingCount === 'number' ? parsed.waitingCount : 0,
        });
      }
    } catch {
      // ignore malformed IPC frame
    }
  }, []);

  useEffect(() => {
    const bridge = getPopupBridge();
    bridge?.GetActivePopup?.().then(applyPayload).catch(() => {});
    const unsub = window.runtime?.EventsOn?.('nazmli:popup:state', applyPayload);
    return () => {
      unsub?.();
    };
  }, [applyPayload]);

  const active: DesktopNotificationPayload | null = state.active;

  useEffect(() => {
    const root = document.documentElement;
    root.style.background = 'transparent';
    document.body.style.background = 'transparent';
    const isDark = (active?.theme ?? 'dark') === 'dark';
    root.classList.toggle('dark', isDark);
    const isAr = active?.language === 'ar';
    root.dir = isAr ? 'rtl' : 'ltr';
    root.lang = isAr ? 'ar' : 'en';
    if (active?.accentColor) {
      root.style.setProperty('--nz-primary', active.accentColor);
      root.style.setProperty('--nz-accent-rgb', hexToRgbTuple(active.accentColor));
    }
  }, [active]);

  useEffect(() => {
    const cardHost = cardHostRef.current;
    if (!active || !cardHost) return;

    let lastHeight = 0;
    const resizePopup = () => {
      const height = Math.ceil(cardHost.getBoundingClientRect().height);
      if (height <= 0 || height === lastHeight) return;
      lastHeight = height;
      getPopupBridge()?.ResizePopup?.(height);
    };
    const observer = new ResizeObserver(resizePopup);
    observer.observe(cardHost);
    resizePopup();
    return () => observer.disconnect();
  }, [active?.id]);

  if (!active) return null;

  const bridge = getPopupBridge();

  return (
    <div className="w-screen h-screen flex items-end justify-end p-0 bg-transparent overflow-hidden select-none">
      <div ref={cardHostRef} className="w-full">
        <NotificationPopupCard
          key={active.id}
          id={active.id}
          title={active.title}
          body={active.body}
          subtitle={active.subtitle}
          kind={active.kind}
          timestamp={active.timestamp}
          durationMs={active.durationMs}
          waitingCount={state.waitingCount}
          phase="visible"
          isAr={active.language === 'ar'}
          actions={active.actions}
          onAction={(actionId) => bridge?.PopupAction?.(active.id, actionId)}
          onDismiss={() => bridge?.PopupDismissed?.(active.id)}
          onClearQueue={() => bridge?.ClearNotificationQueue?.()}
          desktopSurface
          className="w-full max-w-full"
        />
      </div>
    </div>
  );
}
