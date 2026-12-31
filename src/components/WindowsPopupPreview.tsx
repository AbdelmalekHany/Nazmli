import { useNazmli } from '../context/NazmliContext';
import type { PopupNotificationKind, WindowsPopupKind } from '../types/nazmli';
import { NotificationPopupCard } from './NotificationPopupCard';

const POPUP_TABS: Array<{ id: WindowsPopupKind; label: string; labelAr: string }> = [
  { id: 'prayer', label: 'Prayer', labelAr: 'الصلاة' },
  { id: 'ayah', label: 'Ayah', labelAr: 'آية' },
  { id: 'azkar', label: 'Azkar', labelAr: 'أذكار' },
  { id: 'duaa', label: 'Duaa', labelAr: 'دعاء' },
  { id: 'task-alarm', label: 'Task Alarm', labelAr: 'تنبيه مهمة' },
  { id: 'missed-task', label: 'Missed Task', labelAr: 'مهمة فائتة' },
  { id: 'habit-nudge', label: 'Habit Check-in', labelAr: 'متابعة العادات' },
  { id: 'companion', label: 'Day Companion', labelAr: 'منظّم اليوم' },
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
            ? 'أوقف المؤقت للصلاة.'
            : 'Pause your timer to pray.',
          timestamp: prayers.nextPrayer.time,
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
      case 'missed-task':
        return {
          kind: 'missed-task',
          title: isAr ? 'هل فاتتك مهمة "إنهاء التقرير"؟' : 'Missed "Finish client report"?',
          body: isAr
            ? 'كانت مجدولة الساعة ١٠:٠٠. أنقلها إلى ١٥:٤٠ بعد العصر؟'
            : 'Scheduled for 10:00 (25m ago). Move it to 15:40 or mark it done.',
          timestamp: '10:25',
          actions: [
            { id: 'move', label: isAr ? 'نقل إلى 15:40' : 'Move to 15:40', variant: 'primary' },
            { id: 'done', label: isAr ? 'أنجزتها' : 'Mark Done', variant: 'secondary' },
            { id: 'snooze', label: isAr ? 'تذكير بعد ساعة' : 'Snooze 1h', variant: 'secondary' },
          ],
        };
      case 'habit-nudge':
        return {
          kind: 'habit-nudge',
          title: isAr ? 'تذكير لطيف: "قراءة ١٠ صفحات"' : 'Habit check-in: "Read 10 pages"',
          body: isAr
            ? 'سلسلتك (٥ أيام) جاهزة للاستمرار اليوم.'
            : 'Keep your 5-day streak alive before tonight.',
          timestamp: '18:30',
          actions: [
            { id: 'check', label: isAr ? 'تمت اليوم' : 'Check Off', variant: 'primary' },
            { id: 'later', label: isAr ? 'لاحقاً' : 'Later', variant: 'secondary' },
          ],
        };
      case 'companion':
        return {
          kind: 'companion',
          title: isAr ? 'لنرتّب ٣ مهام لليوم' : 'Organize 3 open tasks today?',
          body: isAr
            ? 'وجدت أوقاتاً مناسبة تبدأ من ١٤:٢٠ مع مراعاة صلاة العصر.'
            : 'Found clean time slots starting at 14:20 around Asr. Place them in one click.',
          timestamp: '14:00',
          actions: [
            { id: 'organize', label: isAr ? 'نظّم يومي الآن' : 'Organize My Day', variant: 'primary' },
            { id: 'later', label: isAr ? 'لاحقاً' : 'Later', variant: 'secondary' },
          ],
        };
      case 'focus-complete':
        return {
          kind: 'focus-complete',
          title: isAr ? 'اكتملت جلسة التركيز (٢٥ دقيقة)' : 'Focus session complete (25m)',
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
          title: isAr ? 'مراجعة المساء' : 'Evening review',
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
      body: isAr ? 'أوقف المؤقت للصلاة.' : 'Pause your timer to pray.',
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
      className="nz-backdrop-in fixed inset-0 z-50 bg-black/78 flex flex-col items-center justify-center p-4 gap-4"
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
            aria-pressed={popupPreviewKind === tab.id}
            onClick={() => setPopupPreviewKind(tab.id)}
            className={`nz-choice-btn px-2.5 py-1 rounded-[var(--nz-radius)] font-label text-[12px] border ${
              popupPreviewKind === tab.id
                ? 'bg-nz-primary text-nz-on-primary border-nz-primary font-semibold'
                : 'bg-nz-surface-low text-nz-on-surface-variant border-nz-outline-variant hover:text-nz-on-surface hover:border-nz-primary/50'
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
        className="nz-glow-chip px-4 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface-high border border-nz-primary/40 text-nz-primary hover:bg-nz-primary hover:text-nz-on-primary font-label text-[12px] font-semibold"
      >
        {isAr ? 'تجربة طابور حي (٣ إشعارات)' : 'Preview live queue (3 alerts)'}
      </button>
    </div>
  );
}
