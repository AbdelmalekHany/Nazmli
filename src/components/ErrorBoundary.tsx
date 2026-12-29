import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

function detectIsArabic(): boolean {
  try {
    if (document.documentElement.lang === 'ar') return true;
    const raw = localStorage.getItem('nazmli_desktop_state_v2');
    if (raw && raw.includes('"language":"ar"')) return true;
  } catch {
    // ignore storage access errors
  }
  return false;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Nazmli encountered an unexpected render error:', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    const isAr = detectIsArabic();
    return (
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="min-h-screen w-full bg-nz-bg text-nz-on-surface flex items-center justify-center p-6"
      >
        <div
          role="alert"
          className="w-full max-w-md rounded-[var(--nz-radius-md)] border border-nz-outline-variant bg-nz-surface-low p-6 flex flex-col items-center text-center gap-4 shadow-2xl"
        >
          <img
            src="/assets/nazmli-icon.png"
            alt=""
            aria-hidden="true"
            className="w-10 h-10 object-contain select-none"
          />
          <div className="flex flex-col gap-1.5">
            <h1 className="font-display text-[19px] text-nz-on-surface">
              {isAr ? 'حدث خطأ غير متوقع' : 'Something went wrong'}
            </h1>
            <p className="font-body text-[13px] text-nz-on-surface-variant leading-relaxed">
              {isAr
                ? 'بياناتك محفوظة محلياً. أعد تحميل التطبيق للمتابعة من حيث توقفت.'
                : 'Your data is safely stored locally. Reload the app to pick up where you left off.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="nz-btn-glow px-4 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[13px] font-semibold"
          >
            {isAr ? 'إعادة تحميل التطبيق' : 'Reload Nazmli'}
          </button>
        </div>
      </div>
    );
  }
}
