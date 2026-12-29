import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNazmli } from '../context/NazmliContext';
import { Icon } from './Icon';

const STORAGE_KEY = 'nazmli_quick_notes_v1';

export interface QuickNoteItem {
  id: string;
  text: string;
  createdAt: string;
  pinned: boolean;
}

interface QuickNotesStore {
  items: QuickNoteItem[];
  scratchpad: string;
}

function loadStore(): QuickNotesStore {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { items: [], scratchpad: '' };
    const parsed = JSON.parse(raw) as Partial<QuickNotesStore>;
    const items = Array.isArray(parsed.items)
      ? parsed.items.filter(
          (item): item is QuickNoteItem =>
            Boolean(item) &&
            typeof item.id === 'string' &&
            typeof item.text === 'string' &&
            typeof item.createdAt === 'string' &&
            typeof item.pinned === 'boolean'
        )
      : [];
    const scratchpad = typeof parsed.scratchpad === 'string' ? parsed.scratchpad : '';
    return { items, scratchpad };
  } catch {
    return { items: [], scratchpad: '' };
  }
}

export function getQuickNotesCount(): number {
  return loadStore().items.length;
}

function saveStore(store: QuickNotesStore) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

function makeNoteId(): string {
  return `qn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function formatShortTime(iso: string, isAr: boolean): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return date.toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  return date.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

interface QuickNotesDrawerProps {
  open: boolean;
  onClose: () => void;
  onCountChange?: (count: number) => void;
}

export function QuickNotesDrawer({ open, onClose, onCountChange }: QuickNotesDrawerProps) {
  const { data, todayISO, addTask, deleteTask, showToast } = useNazmli();
  const isAr = data.preferences.language === 'ar';

  const [store, setStore] = useState<QuickNotesStore>(() => loadStore());
  const [tab, setTab] = useState<'inbox' | 'pad'>('inbox');
  const [draft, setDraft] = useState('');
  const [filter, setFilter] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [confirmClearInbox, setConfirmClearInbox] = useState(false);
  const [confirmClearPad, setConfirmClearPad] = useState(false);

  const captureInputRef = useRef<HTMLInputElement>(null);
  const padTextareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    saveStore(store);
    onCountChange?.(store.items.length);
  }, [store, onCountChange]);

  useEffect(() => {
    if (!open) {
      setConfirmClearInbox(false);
      setConfirmClearPad(false);
      setEditingId(null);
      return;
    }
    const timer = window.setTimeout(() => {
      if (tab === 'inbox') captureInputRef.current?.focus();
      else padTextareaRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [open, tab]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !editingId) {
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, editingId, onClose]);

  const sortedItems = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return [...store.items]
      .filter((item) => (!q ? true : item.text.toLowerCase().includes(q)))
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [store.items, filter]);

  const padStats = useMemo(() => {
    const trimmed = store.scratchpad.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const lines = store.scratchpad
      .split(/\r?\n/)
      .map((line) => line.replace(/^[-*•]\s*/, '').trim())
      .filter(Boolean);
    return { words, chars: store.scratchpad.length, lines };
  }, [store.scratchpad]);

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    const newItem: QuickNoteItem = {
      id: makeNoteId(),
      text: clean,
      createdAt: new Date().toISOString(),
      pinned: false,
    };
    setStore((prev) => ({ ...prev, items: [newItem, ...prev.items] }));
    setDraft('');
    captureInputRef.current?.focus();
  };

  const handleTogglePin = (id: string) => {
    setStore((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id ? { ...item, pinned: !item.pinned } : item
      ),
    }));
  };

  const handleDeleteNote = (item: QuickNoteItem) => {
    setStore((prev) => ({
      ...prev,
      items: prev.items.filter((entry) => entry.id !== item.id),
    }));
    showToast(isAr ? 'تم حذف الملاحظة' : 'Note removed', 'info', {
      undoLabel: isAr ? 'تراجع' : 'Undo',
      onUndo: () => {
        setStore((prev) =>
          prev.items.some((entry) => entry.id === item.id)
            ? prev
            : { ...prev, items: [item, ...prev.items] }
        );
      },
    });
  };

  const handleConvertToTask = (item: QuickNoteItem) => {
    const createdTask = addTask({
      title: item.text,
      dueDate: todayISO,
      durationMin: 30,
      priority: 'medium',
      category: 'personal',
    });
    setStore((prev) => ({
      ...prev,
      items: prev.items.filter((entry) => entry.id !== item.id),
    }));
    showToast(
      isAr ? 'تم تحويل الملاحظة إلى مهمة اليوم' : 'Converted note to today’s task',
      'success',
      {
        undoLabel: isAr ? 'تراجع' : 'Undo',
        onUndo: () => {
          deleteTask(createdTask.id);
          setStore((prev) =>
            prev.items.some((entry) => entry.id === item.id)
              ? prev
              : { ...prev, items: [item, ...prev.items] }
          );
        },
      }
    );
  };

  const startEditing = (item: QuickNoteItem) => {
    setEditingId(item.id);
    setEditingText(item.text);
  };

  const commitEdit = () => {
    if (!editingId) return;
    const clean = editingText.trim();
    if (clean) {
      setStore((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === editingId ? { ...item, text: clean } : item
        ),
      }));
    }
    setEditingId(null);
    setEditingText('');
  };

  const handleCopyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(isAr ? 'تم النسخ إلى الحافظة' : 'Copied to clipboard', 'success');
    } catch {
      showToast(isAr ? 'تعذر النسخ' : 'Could not copy text', 'warning');
    }
  };

  const handleSendLinesToInbox = () => {
    if (padStats.lines.length === 0) return;
    const now = Date.now();
    const added: QuickNoteItem[] = padStats.lines.map((line, index) => ({
      id: `qn_${now}_${index}_${Math.random().toString(36).slice(2, 6)}`,
      text: line,
      createdAt: new Date(now + index).toISOString(),
      pinned: false,
    }));
    setStore((prev) => ({
      items: [...added, ...prev.items],
      scratchpad: '',
    }));
    setTab('inbox');
    showToast(
      isAr
        ? `تم نقل ${added.length} ملاحظات إلى الصندوق`
        : `Moved ${added.length} line${added.length === 1 ? '' : 's'} to Inbox`,
      'success'
    );
  };

  const handleExportScratchpad = () => {
    if (!store.scratchpad.trim()) return;
    const blob = new Blob([store.scratchpad], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nazmli-notes-${todayISO}.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(isAr ? 'تم تصدير الملاحظات' : 'Notes exported as .txt', 'success');
  };

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'الملاحظات السريعة' : 'Quick Notes'}
    >
      {/* Dimmed backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/35 dark:bg-black/55 backdrop-blur-[1px] transition-opacity"
      />

      {/* Slide-over drawer anchored to inline-end (right in LTR, left in RTL) */}
      <aside className="relative z-10 w-full max-w-[400px] h-full bg-nz-surface-low border-s border-nz-outline-variant shadow-[0_0_48px_-12px_rgba(0,0,0,0.28)] dark:shadow-[0_0_48px_-10px_rgba(0,0,0,0.65)] flex flex-col">
        {/* Header */}
        <div className="shrink-0 px-5 pt-4 pb-3 border-b border-nz-outline-variant/65 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-[19px] font-bold text-nz-on-surface leading-tight">
              {isAr ? 'الملاحظات السريعة' : 'Quick Notes'}
            </h2>
            <p className="font-body text-[12px] text-nz-on-surface-variant mt-0.5">
              {isAr
                ? 'التقط أفكارك وحوّل أي سطر إلى مهمة بنقرة واحدة.'
                : 'Capture thoughts and turn any line into a task.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق الملاحظات' : 'Close quick notes'}
            className="nz-icon-btn nz-icon-spin w-8 h-8 rounded-[var(--nz-radius)] border border-transparent flex items-center justify-center text-nz-on-surface-variant shrink-0"
          >
            <Icon name="close" size={17} />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="shrink-0 px-5 pt-3 pb-2.5">
          <div className="nz-seg-group grid-cols-2 p-1">
            <span
              aria-hidden="true"
              className={`nz-seg-thumb nz-seg-thumb-lg w-[calc((100%-8px)/2)] ${
                tab === 'pad' ? 'translate-x-full rtl:-translate-x-full' : 'translate-x-0'
              }`}
            />
            <button
              type="button"
              aria-pressed={tab === 'inbox'}
              onClick={() => setTab('inbox')}
              className={`nz-seg-btn py-1.5 px-3 rounded-[var(--nz-radius-sm)] font-label text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 ${
                tab === 'inbox'
                  ? 'text-nz-primary font-semibold'
                  : 'text-nz-on-surface-variant'
              }`}
            >
              <span>{isAr ? 'الصندوق' : 'Inbox'}</span>
              {store.items.length > 0 && (
                <span className="font-mono text-[11px] tabular-nums opacity-85">
                  {store.items.length}
                </span>
              )}
            </button>
            <button
              type="button"
              aria-pressed={tab === 'pad'}
              onClick={() => setTab('pad')}
              className={`nz-seg-btn py-1.5 px-3 rounded-[var(--nz-radius-sm)] font-label text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 ${
                tab === 'pad'
                  ? 'text-nz-primary font-semibold'
                  : 'text-nz-on-surface-variant'
              }`}
            >
              <span>{isAr ? 'المسودة' : 'Scratchpad'}</span>
              {padStats.words > 0 && (
                <span className="font-mono text-[11px] tabular-nums opacity-85">
                  {padStats.words}
                </span>
              )}
            </button>
          </div>
        </div>

        {tab === 'inbox' ? (
          <>
            {/* Quick Capture Form */}
            <div className="shrink-0 px-5 pb-3 flex flex-col gap-2 border-b border-nz-outline-variant/55">
              <form onSubmit={handleAddNote} className="flex items-center gap-2">
                <input
                  ref={captureInputRef}
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={isAr ? 'اكتب فكرة أو ملاحظة سريعة...' : 'Jot a quick thought or reminder...'}
                  className="nz-input-field flex-1 min-w-0 px-3 py-2 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-body text-[13px] text-nz-on-surface placeholder:text-nz-on-surface-variant/75"
                />
                <button
                  type="submit"
                  disabled={!draft.trim()}
                  className="nz-btn-glow inline-flex items-center justify-center gap-1 px-3 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold disabled:opacity-40 disabled:pointer-events-none shrink-0"
                >
                  <Icon name="add" size={14} />
                  <span>{isAr ? 'إضافة' : 'Add'}</span>
                </button>
              </form>

              {store.items.length > 5 && (
                <label className="relative flex items-center">
                  <Icon
                    name="search"
                    size={13}
                    className="text-nz-on-surface-variant absolute start-2.5 pointer-events-none"
                  />
                  <input
                    type="search"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    placeholder={isAr ? 'ابحث في الملاحظات...' : 'Filter notes...'}
                    className="nz-input-field w-full ps-8 pe-3 py-1.5 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant/75 font-body text-[12px] text-nz-on-surface placeholder:text-nz-on-surface-variant/75"
                  />
                </label>
              )}
            </div>

            {/* Notes List */}
            <div className="flex-1 min-h-0 overflow-y-auto px-5 py-2">
              {sortedItems.length === 0 ? (
                <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center gap-2 px-4">
                  <span className="w-10 h-10 rounded-full bg-nz-surface border border-nz-outline-variant/75 flex items-center justify-center text-nz-on-surface-variant">
                    <Icon name="edit" size={17} />
                  </span>
                  <p className="font-display text-[15px] text-nz-on-surface">
                    {filter.trim()
                      ? isAr
                        ? 'لا توجد ملاحظات مطابقة'
                        : 'No matching notes'
                      : isAr
                        ? 'صندوق الملاحظات فارغ'
                        : 'Your inbox is clear'}
                  </p>
                  <p className="font-body text-[12.5px] text-nz-on-surface-variant max-w-[260px]">
                    {filter.trim()
                      ? isAr
                        ? 'جرّب كلمة بحث أخرى أو امسح البحث.'
                        : 'Try a different keyword or clear the filter.'
                      : isAr
                        ? 'احتفظ بالأفكار والروابط هنا ثم حوّل المهم منها إلى مهام اليوم.'
                        : 'Save fleeting ideas here, pin the important ones, or convert them straight into today’s tasks.'}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-nz-outline-variant/55">
                  {sortedItems.map((item) => {
                    const isEditing = editingId === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`py-3 flex flex-col gap-2 rounded-[var(--nz-radius-sm)] ${
                          item.pinned ? 'bg-gold/[0.05] -mx-2 px-2' : ''
                        }`}
                      >
                        {isEditing ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              commitEdit();
                            }}
                            className="flex items-center gap-1.5"
                          >
                            <input
                              type="text"
                              autoFocus
                              value={editingText}
                              onChange={(e) => setEditingText(e.target.value)}
                              onBlur={commitEdit}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') {
                                  e.stopPropagation();
                                  setEditingId(null);
                                  setEditingText('');
                                }
                              }}
                              className="nz-input-field flex-1 min-w-0 px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-primary font-body text-[13px] text-nz-on-surface"
                            />
                          </form>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEditing(item)}
                            title={isAr ? 'اضغط للتعديل' : 'Click to edit'}
                            className="nz-link-pill text-start font-body text-[13.5px] leading-snug text-nz-on-surface px-1.5 py-0.5 -mx-1.5 rounded-[var(--nz-radius-sm)] break-words"
                          >
                            {item.text}
                          </button>
                        )}

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {item.pinned && (
                              <span className="inline-flex items-center gap-1 font-label text-[11px] font-medium text-gold">
                                <Icon name="star" size={11} />
                                {isAr ? 'مثبتة' : 'Pinned'}
                              </span>
                            )}
                            <span className="font-mono text-[11px] text-nz-on-surface-variant/80 tabular-nums">
                              {formatShortTime(item.createdAt, isAr)}
                            </span>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleConvertToTask(item)}
                              title={isAr ? 'تحويل إلى مهمة اليوم' : 'Turn into today’s task'}
                              className="nz-glow-chip inline-flex items-center gap-1 px-2 py-1 rounded-[var(--nz-radius-sm)] bg-nz-primary/12 border border-nz-primary/30 font-label text-[11px] font-semibold text-nz-primary hover:bg-nz-primary hover:text-nz-on-primary"
                            >
                              <Icon name="add_task" size={12} />
                              <span>{isAr ? 'مهمة' : 'Task'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTogglePin(item.id)}
                              aria-label={item.pinned ? (isAr ? 'إلغاء التثبيت' : 'Unpin note') : (isAr ? 'تثبيت' : 'Pin note')}
                              title={item.pinned ? (isAr ? 'إلغاء التثبيت' : 'Unpin') : (isAr ? 'تثبيت' : 'Pin')}
                              className={`nz-icon-btn-gold w-7 h-7 rounded-[var(--nz-radius-sm)] border flex items-center justify-center ${
                                item.pinned
                                  ? 'text-gold bg-gold/12 border-gold/30'
                                  : 'border-transparent text-nz-on-surface-variant'
                              }`}
                            >
                              <Icon name="star" size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleCopyText(item.text)}
                              aria-label={isAr ? 'نسخ' : 'Copy note'}
                              title={isAr ? 'نسخ' : 'Copy'}
                              className="nz-icon-btn w-7 h-7 rounded-[var(--nz-radius-sm)] border border-transparent flex items-center justify-center text-nz-on-surface-variant"
                            >
                              <Icon name="copy" size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteNote(item)}
                              aria-label={isAr ? 'حذف' : 'Delete note'}
                              title={isAr ? 'حذف' : 'Delete'}
                              className="nz-icon-btn-danger w-7 h-7 rounded-[var(--nz-radius-sm)] border border-transparent flex items-center justify-center text-nz-on-surface-variant"
                            >
                              <Icon name="delete" size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            {store.items.length > 0 && (
              <div className="shrink-0 px-5 py-2.5 border-t border-nz-outline-variant/65 bg-nz-surface/65 flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-nz-on-surface-variant tabular-nums">
                  {isAr
                    ? `${store.items.length} ملاحظات · محفوظة تلقائياً`
                    : `${store.items.length} note${store.items.length === 1 ? '' : 's'} · auto-saved`}
                </span>
                {confirmClearInbox ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setStore((prev) => ({ ...prev, items: [] }));
                        setConfirmClearInbox(false);
                        showToast(isAr ? 'تم مسح الصندوق' : 'Inbox cleared', 'info');
                      }}
                      className="nz-btn-danger-solid px-2.5 py-0.5 rounded-[var(--nz-radius-sm)] border border-transparent bg-nz-secondary text-nz-on-secondary font-label text-[11px] font-semibold"
                    >
                      {isAr ? 'تأكيد المسح' : 'Clear all'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearInbox(false)}
                      className="nz-btn-ghost px-2 py-0.5 rounded-[var(--nz-radius-sm)] font-label text-[11px] text-nz-on-surface-variant"
                    >
                      {isAr ? 'إلغاء' : 'Cancel'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearInbox(true)}
                    className="nz-btn-danger px-2 py-0.5 rounded-[var(--nz-radius-sm)] border border-transparent font-label text-[11.5px] text-nz-on-surface-variant"
                  >
                    {isAr ? 'مسح الكل' : 'Clear inbox'}
                  </button>
                )}
              </div>
            )}
          </>
        ) : (
          <>
            {/* Freeform Scratchpad */}
            <div className="flex-1 min-h-0 px-5 py-3 flex flex-col">
              <textarea
                ref={padTextareaRef}
                value={store.scratchpad}
                onChange={(e) => setStore((prev) => ({ ...prev, scratchpad: e.target.value }))}
                placeholder={
                  isAr
                    ? 'اكتب بحرية هنا — نقاط اجتماع، روابط، أفكار لليوم...\nكل سطر يمكنك نقله إلى الصندوق وتحويله إلى مهمة.'
                    : 'Write freely here — meeting bullets, links, daily thoughts...\nEach line can be sent to Inbox and turned into a task.'
                }
                className="nz-input-field flex-1 w-full min-h-[260px] p-3.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant/80 font-body text-[13.5px] leading-relaxed text-nz-on-surface placeholder:text-nz-on-surface-variant/70 resize-none"
              />
            </div>

            {/* Scratchpad Actions Footer */}
            <div className="shrink-0 px-5 py-3 border-t border-nz-outline-variant/65 bg-nz-surface/65 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-nz-on-surface-variant tabular-nums">
                <span>
                  {isAr
                    ? `${padStats.words} كلمة · ${padStats.chars} حرف`
                    : `${padStats.words} word${padStats.words === 1 ? '' : 's'} · ${padStats.chars} chars`}
                </span>
                <span>{isAr ? 'محفوظة تلقائياً' : 'Auto-saved'}</span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <button
                  type="button"
                  disabled={padStats.lines.length === 0}
                  onClick={handleSendLinesToInbox}
                  className="nz-glow-chip inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[var(--nz-radius-sm)] bg-nz-primary/14 border border-nz-primary/35 font-label text-[11.5px] font-semibold text-nz-primary hover:bg-nz-primary hover:text-nz-on-primary disabled:opacity-40 disabled:pointer-events-none"
                >
                  <Icon name="add_task" size={13} />
                  <span>
                    {isAr
                      ? `نقل الأسطر (${padStats.lines.length})`
                      : `Split to Inbox${padStats.lines.length > 0 ? ` (${padStats.lines.length})` : ''}`}
                  </span>
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={!store.scratchpad.trim()}
                    onClick={() => void handleCopyText(store.scratchpad)}
                    title={isAr ? 'نسخ الكل' : 'Copy all'}
                    aria-label={isAr ? 'نسخ الكل' : 'Copy all'}
                    className="nz-icon-btn w-8 h-8 rounded-[var(--nz-radius-sm)] border border-nz-outline-variant/75 bg-nz-surface flex items-center justify-center text-nz-on-surface-variant disabled:opacity-40 disabled:pointer-events-none"
                  >
                    <Icon name="copy" size={14} />
                  </button>
                  <button
                    type="button"
                    disabled={!store.scratchpad.trim()}
                    onClick={handleExportScratchpad}
                    title={isAr ? 'تصدير كملف نصي' : 'Export .txt'}
                    aria-label={isAr ? 'تصدير كملف نصي' : 'Export .txt'}
                    className="nz-icon-btn w-8 h-8 rounded-[var(--nz-radius-sm)] border border-nz-outline-variant/75 bg-nz-surface flex items-center justify-center text-nz-on-surface-variant disabled:opacity-40 disabled:pointer-events-none"
                  >
                    <Icon name="download" size={14} />
                  </button>
                  {store.scratchpad.trim() && (
                    confirmClearPad ? (
                      <div className="inline-flex items-center gap-1 ms-1">
                        <button
                          type="button"
                          onClick={() => {
                            setStore((prev) => ({ ...prev, scratchpad: '' }));
                            setConfirmClearPad(false);
                          }}
                          className="nz-btn-danger-solid px-2.5 py-1 rounded-[var(--nz-radius-sm)] border border-transparent bg-nz-secondary text-nz-on-secondary font-label text-[11px] font-semibold"
                        >
                          {isAr ? 'مسح' : 'Clear'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearPad(false)}
                          className="nz-btn-ghost px-2 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11px] text-nz-on-surface-variant"
                        >
                          {isAr ? 'إلغاء' : 'Cancel'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmClearPad(true)}
                        title={isAr ? 'مسح المسودة' : 'Clear scratchpad'}
                        aria-label={isAr ? 'مسح المسودة' : 'Clear scratchpad'}
                        className="nz-icon-btn-danger w-8 h-8 rounded-[var(--nz-radius-sm)] border border-nz-outline-variant/75 bg-nz-surface flex items-center justify-center text-nz-on-surface-variant"
                      >
                        <Icon name="delete" size={14} />
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </aside>
    </div>,
    document.body
  );
}
