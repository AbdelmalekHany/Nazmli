import { useNazmli } from '../context/NazmliContext';
import type { PopupNotificationKind, WindowsPopupKind } from '../types/nazmli';
import { NotificationPopupCard } from './NotificationPopupCard';

const POPUP_TABS: Array<{ id: WindowsPopupKind; label: string; labelAr: string }> = [
  { id: 'prayer', label: 'Prayer', labelAr: 'الصلاة' },
  { id: 'ayah', label: 'Ayah', labelAr: 'آية' },
  { id: 'azkar', label: 'Azkar', labelAr: 'أذكار' },
  { id: 'duaa', label: 'Duaa', labelAr: 'دعاء' },
  { id: 'task-alarm', label: 'Task Alarm', labelAr: 'تنبيه مهمة' },
  { id: 'focus-complete', label: 'Focus Complete', labelAr: 'انتهاء التركيز' },
  { id: 'break-over', label: 'Break Over', labelAr: 'انتهاء الاستراحة' },
  { id: 'daily-review', label: 'Daily Review', labelAr: 'المراجعة اليومية' },
];

export function WindowsPopupPreview() {
  const {
    data,
    popupPreviewKind,
    setPopupPreviewKind,
    prayers,
    allAyat,
    allAzkar,
    allDuaa,
    enqueueNotification,
  } = useNazmli();
  if (!popupPreviewKind) return null;

  const isAr = data.preferences.language === 'ar';
  const ayahMode = data.preferences.ayahDisplayMode;
  const azkarMode = data.preferences.azkarDisplayMode;
  const duaaMode = data.preferences.duaaDisplayMode;
  const azkarFilter = data.preferences.azkarFilter;
  const duaaFilter = data.preferences.duaaFilter;
  const filteredAzkar =
    azkarFilter === 'all' ? allAzkar : allAzkar.filter((item) => item.category === azkarFilter);
  const filteredDuaa =
    duaaFilter === 'all' ? allDuaa : allDuaa.filter((item) => item.category === duaaFilter);
  const ayah = allAyat[0];
  const zikr = filteredAzkar[0] ?? allAzkar[0];
  const duaa = filteredDuaa[0] ?? allDuaa[0];

  const getCardProps = (): {
    kind: PopupNotificationKind;
    title: string;
    body: string;
    timestamp: string;
    actions?: Array<{ id: string; label: string; variant?: 'primary' | 'secondary' }>;
  } => {
    switch (popupPreviewKind) {
      case 'prayer':
        return {
          kind: 'prayer',
          title: isAr ? `حان وقت صلاة ${prayers.nextPrayer.labelAr}` : `Time for ${prayers.nextPrayer.label}`,
          body: isAr
            ? 'أوقف مؤقت التركيز مؤقتاً وخذ استراحة هادئة للصلاة.'
            : 'Pause your focus timer and take a calm break for prayer.',
          timestamp: prayers.nextPrayer.time,
          actions: [
            { id: 'mark-prayed', label: isAr ? 'تمت الصلاة' : 'Mark Prayed', variant: 'primary' },
            { id: 'snooze', label: isAr ? 'تأجيل ١٠د' : 'Snooze 10m', variant: 'secondary' },
          ],
        };
      case 'ayah':
        return {
          kind: 'ayah',
          title: isAr ? ayah.refAr : ayah.ref,
          body:
            ayahMode === 'arabic'
              ? ayah.arabic
              : ayahMode === 'translation'
                ? ayah.translation
                : `${ayah.arabic}\n${ayah.translation}`,
          timestamp: '10:00',
        };
      case 'azkar':
        return {
          kind: 'azkar',
          title: isAr ? zikr.refAr : zikr.ref,
          body:
            azkarMode === 'arabic'
              ? zikr.arabic
              : azkarMode === 'translation'
                ? zikr.translation
                : `${zikr.arabic}\n${zikr.translation}`,
          timestamp: '12:30',
        };
      case 'duaa':
        return {
          kind: 'duaa',
          title: isAr ? duaa.refAr : duaa.ref,
          body:
            duaaMode === 'arabic'
              ? duaa.arabic
              : duaaMode === 'translation'
                ? duaa.translation
                : `${duaa.arabic}\n${duaa.translation}`,
          timestamp: '16:00',
        };
      case 'task-alarm':
        return {
          kind: 'task',
          title: isAr ? 'تنظيم مهام اليوم' : 'Review upcoming focus block',
          body: isAr ? '٤٥د · أولوية عالية' : '45m · High priority',
          timestamp: '14:30',
          actions: [
            { id: 'start-focus', label: isAr ? 'بدء التركيز' : 'Start Focus', variant: 'primary' },
            { id: 'dismiss', label: isAr ? 'تجاهل' : 'Dismiss', variant: 'secondary' },
          ],
        };
      case 'focus-complete':
        return {
          kind: 'focus-complete',
          title: isAr ? 'أحسنت! اكتملت ٢٥ دقيقة' : 'Nice work! 25m finished',
          body: isAr
            ? 'خذ استراحة قصيرة لمدة ٥ دقائق قبل الجولة التالية.'
            : 'Step away for a short 5-minute break before the next round.',
          timestamp: '15:15',
          actions: [{ id: 'start-break', label: isAr ? 'بدء استراحة ٥د' : 'Start 5m Break', variant: 'primary' }],
        };
      case 'break-over':
        return {
          kind: 'break-over',
          title: isAr ? 'جاهز للجلسة التالية؟' : 'Ready for your next block?',
          body: isAr ? 'انتهت الاستراحة القصيرة.' : 'Your short break has ended.',
          timestamp: '15:20',
          actions: [{ id: 'start-focus', label: isAr ? 'استئناف التركيز' : 'Resume Focus', variant: 'primary' }],
        };
      case 'daily-review':
        return {
          kind: 'evening-review',
          title: isAr ? 'اختتم يومك بهدوء' : 'Wrap up your day',
          body: isAr
            ? 'راجع ما أنجزته وانقل المهام المفتوحة إلى الغد.'
            : 'Check off finished work and carry open tasks into tomorrow.',
          timestamp: '21:00',
          actions: [{ id: 'open-review', label: isAr ? 'فتح المراجعة اليومية' : 'Open Daily Review', variant: 'primary' }],
        };
    }
  };

  const card = getCardProps();

  const handleTestLiveQueue = () => {
    setPopupPreviewKind(null);
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    enqueueNotification({
      title: isAr ? 'بدء المهمة الآن' : 'Task starting now',
      body: isAr ? 'مراجعة خطة اليوم' : 'Review afternoon focus block',
      kind: 'task',
      timestamp: hhmm,
      durationMs: 4200,
    });
    enqueueNotification({
      title: isAr ? `صلاة ${prayers.nextPrayer.labelAr}` : `Time for ${prayers.nextPrayer.label}`,
      body: isAr ? 'خذ استراحة هادئة للصلاة.' : 'Take a calm moment for prayer.',
      kind: 'prayer',
      timestamp: prayers.nextPrayer.time,
      durationMs: 4500,
    });
    enqueueNotification({
      title: isAr ? ayah.refAr : ayah.ref,
      body: ayah.translation,
      kind: 'ayah',
      timestamp: hhmm,
      durationMs: 4500,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center p-4 gap-4"
      onClick={() => setPopupPreviewKind(null)}
    >
      {/* Variant Switcher */}
      <div
        className="flex flex-wrap justify-center gap-1.5 max-w-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {POPUP_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setPopupPreviewKind(tab.id)}
            className={`px-2.5 py-1 rounded-[var(--nz-radius)] font-label text-[12px] border transition-colors ${
              popupPreviewKind === tab.id
                ? 'bg-nz-primary text-nz-on-primary border-nz-primary font-semibold'
                : 'bg-nz-surface-low text-nz-on-surface-variant border-nz-outline-variant hover:text-nz-on-surface'
            }`}
          >
            {isAr ? tab.labelAr : tab.label}
          </button>
        ))}
      </div>

      {/* Live Preview of the Telegram-style Floating Popup Card */}
      <div onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <NotificationPopupCard
          key={popupPreviewKind}
          id={`preview-${popupPreviewKind}`}
          title={card.title}
          body={card.body}
          kind={card.kind}
          timestamp={card.timestamp}
          durationMs={8000}
          waitingCount={2}
          phase="visible"
          paused={false}
          isAr={isAr}
          actions={card.actions}
          onAction={() => setPopupPreviewKind(null)}
          onDismiss={() => setPopupPreviewKind(null)}
        />
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          handleTestLiveQueue();
        }}
        className="px-4 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface-high border border-nz-primary/40 text-nz-primary hover:bg-nz-primary hover:text-nz-on-primary font-label text-[12px] font-semibold transition-colors"
      >
        {isAr ? 'تجربة طابور حي (٣ إشعارات)' : 'Preview live queue (3 alerts)'}
      </button>
    </div>
  );
}
