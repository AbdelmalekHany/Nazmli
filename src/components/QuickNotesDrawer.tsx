import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNazmli } from '../context/NazmliContext';
import { Icon } from './Icon';

import {
  buildTaskFromNoteText,
  computeTextareaRows,
  extractFirstUrl,
  formatArabicCount,
  formatNoteTimestamp,
  getQuickNotesCount,
  loadQuickNotesStore,
  makeNoteId,
  saveQuickNotesStore,
  sortQuickNotes,
  subscribeQuickNotes,
  type QuickNoteItem,
  type QuickNotesStore,
} from '../utils/quickNotes';

export { getQuickNotesCount };
export type { QuickNoteItem };

interface QuickNotesDrawerProps {
  open: boolean;
  onClose: () => void;
  onCountChange?: (count: number) => void;
}

export function QuickNotesDrawer({ open, onClose, onCountChange }: QuickNotesDrawerProps) {
  const { data, todayISO, addTask, deleteTask, showToast } = useNazmli();
  const isAr = data.preferences.language === 'ar';

  const [store, setStore] = useState<QuickNotesStore>(() => loadQuickNotesStore());
  const [tab, setTab] = useState<'notes' | 'pad'>('notes');
  const [draft, setDraft] = useState('');
  const [filter, setFilter] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [confirmClearNotes, setConfirmClearNotes] = useState(false);
  const [confirmClearPad, setConfirmClearPad] = useState(false);

  const captureInputRef = useRef<HTMLTextAreaElement>(null);
  const padTextareaRef = useRef<HTMLTextAreaElement>(null);
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const storeRef = useRef<QuickNotesStore>(store);
  storeRef.current = store;
  const lastSavedJsonRef = useRef<string>(JSON.stringify(store));

  const updateStore = (updater: (prev: QuickNotesStore) => QuickNotesStore) => {
    const next = updater(storeRef.current);
    storeRef.current = next;
    lastSavedJsonRef.current = JSON.stringify(next);
    setStore(next);
    saveQuickNotesStore(next);
  };

  useEffect(() => {
    onCountChange?.(store.items.length);
  }, [store.items.length, onCountChange]);

  useEffect(() => {
    return subscribeQuickNotes(() => {
      const latest = loadQuickNotesStore();
      const serialized = JSON.stringify(latest);
      if (serialized === lastSavedJsonRef.current) return;
      storeRef.current = latest;
      lastSavedJsonRef.current = serialized;
      setStore(latest);
    });
  }, []);

  useEffect(() => {
    if (open) {
      if (!previouslyFocusedRef.current && document.activeElement instanceof HTMLElement) {
        previouslyFocusedRef.current = document.activeElement;
      }
      const timer = window.setTimeout(() => {
        if (tab === 'notes') captureInputRef.current?.focus();
        else padTextareaRef.current?.focus();
      }, 60);
      return () => window.clearTimeout(timer);
    }

    setConfirmClearNotes(false);
    setConfirmClearPad(false);
    setEditingId(null);
    setEditingText('');

    const target = previouslyFocusedRef.current;
    previouslyFocusedRef.current = null;
    if (target && target.isConnected) {
      target.focus();
    }
  }, [open, tab]);

  useEffect(() => {
    if (!editingId) return;
    const timer = window.setTimeout(() => {
      const el = editTextareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    }, 10);
    return () => window.clearTimeout(timer);
  }, [editingId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      if (editingId) {
        setEditingId(null);
        setEditingText('');
        return;
      }
      if (filter.trim()) {
        setFilter('');
        return;
      }
      onClose();
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [open, editingId, filter, onClose]);

  const sortedItems = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return sortQuickNotes(
      store.items.filter((item) => (!q ? true : item.text.toLowerCase().includes(q)))
    );
  }, [store.items, filter]);

  const { pinnedItems, regularItems, showSectionHeaders } = useMemo(() => {
    const pinned = sortedItems.filter((item) => item.pinned);
    const regular = sortedItems.filter((item) => !item.pinned);
    return {
      pinnedItems: pinned,
      regularItems: regular,
      showSectionHeaders: !filter.trim() && pinned.length > 0 && regular.length > 0,
    };
  }, [sortedItems, filter]);

  const padStats = useMemo(() => {
    const trimmed = store.scratchpad.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const lines = store.scratchpad
      .split(/\r?\n/)
      .map((line) => line.replace(/^[-*•]\s*/, '').trim())
      .filter(Boolean);
    return { words, chars: store.scratchpad.length, lines };
  }, [store.scratchpad]);

  const submitDraft = () => {
    const clean = draft.trim();
    if (!clean) return;
    const newItem: QuickNoteItem = {
      id: makeNoteId(),
      text: clean,
      createdAt: new Date().toISOString(),
      pinned: false,
    };
    updateStore((prev) => ({ ...prev, items: [newItem, ...prev.items] }));
    setDraft('');
    captureInputRef.current?.focus();
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    submitDraft();
  };

  const handleTogglePin = (id: string) => {
    updateStore((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.id === id ? { ...item, pinned: !item.pinned } : item
      ),
    }));
  };

  const handleDeleteNote = (item: QuickNoteItem) => {
    updateStore((prev) => ({
      ...prev,
      items: prev.items.filter((entry) => entry.id !== item.id),
    }));
    showToast(isAr ? 'تم حذف الملاحظة' : 'Note removed', 'info', {
      undoLabel: isAr ? 'تراجع' : 'Undo',
      onUndo: () => {
        updateStore((prev) =>
          prev.items.some((entry) => entry.id === item.id)
            ? prev
            : { ...prev, items: [item, ...prev.items] }
        );
      },
    });
  };

  const handleConvertToTask = (item: QuickNoteItem) => {
    const taskFields = buildTaskFromNoteText(item.text);
    const createdTask = addTask({
      ...taskFields,
      dueDate: todayISO,
      durationMin: 30,
      priority: 'medium',
      category: 'personal',
    });
    updateStore((prev) => ({
      ...prev,
      items: prev.items.filter((entry) => entry.id !== item.id),
    }));
    showToast(
      isAr ? 'تم نقل الملاحظة إلى مهام اليوم' : 'Moved note to today’s tasks',
      'success',
      {
        undoLabel: isAr ? 'تراجع' : 'Undo',
        onUndo: () => {
          deleteTask(createdTask.id);
          updateStore((prev) =>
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

  const cancelEdit = () => {
    setEditingId(null);
    setEditingText('');
  };

  const commitEdit = () => {
    if (!editingId) return;
    const clean = editingText.trim();
    if (!clean) {
      cancelEdit();
      return;
    }
    const existing = store.items.find((item) => item.id === editingId);
    if (existing && clean !== existing.text) {
      const nowISO = new Date().toISOString();
      updateStore((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === editingId ? { ...item, text: clean, updatedAt: nowISO } : item
        ),
      }));
    }
    setEditingId(null);
    setEditingText('');
  };

  const handleCopyText = async (text: string, customMessage?: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(
        customMessage ?? (isAr ? 'تم النسخ إلى الحافظة' : 'Copied to clipboard'),
        'success'
      );
    } catch {
      showToast(isAr ? 'تعذر النسخ إلى الحافظة' : 'Could not copy text', 'warning');
    }
  };

  const handleCopyAllNotes = () => {
    if (store.items.length === 0) return;
    const compiled = sortedItems.map((item) => item.text).join('\n\n');
    void handleCopyText(
      compiled,
      isAr ? 'تم نسخ الملاحظات إلى الحافظة' : 'Copied notes to clipboard'
    );
  };

  const handleMoveLinesToNotes = () => {
    if (padStats.lines.length === 0) return;
    const now = Date.now();
    const added: QuickNoteItem[] = padStats.lines.map((line, index) => ({
      id: `qn_${now}_${index}_${Math.random().toString(36).slice(2, 6)}`,
      text: line,
      createdAt: new Date(now + index).toISOString(),
      pinned: false,
    }));
    updateStore((prev) => ({
      items: [...added, ...prev.items],
      scratchpad: '',
    }));
    setTab('notes');
    showToast(
      isAr
        ? `تم نقل ${formatArabicCount(
            added.length,
            'ملاحظة واحدة',
            'ملاحظتين',
            'ملاحظات',
            'ملاحظة'
          )} إلى الملاحظات`
        : `Moved ${added.length} line${added.length === 1 ? '' : 's'} to Notes`,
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
    showToast(isAr ? 'تم تصدير المسودة كملف نصي' : 'Scratchpad exported as .txt', 'success');
  };

  if (!open) return null;

  const draftRows = computeTextareaRows(draft, 1, 4, 38);
  const editRows = computeTextareaRows(editingText, 2, 6, 42);

  const renderNoteCard = (item: QuickNoteItem) => {
    const isEditing = editingId === item.id;
    const timeInfo = formatNoteTimestamp(item.createdAt, isAr);
    const detectedUrl = !isEditing ? extractFirstUrl(item.text) : null;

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
            className="flex flex-col gap-2"
          >
            <textarea
              ref={editTextareaRef}
              rows={editRows}
              value={editingText}
              onChange={(e) => setEditingText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  commitEdit();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  e.stopPropagation();
                  cancelEdit();
                }
              }}
              aria-label={isAr ? 'تعديل نص الملاحظة' : 'Edit note text'}
              className="nz-input-field w-full px-2.5 py-1.5 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-primary font-body text-[13px] leading-snug text-nz-on-surface resize-none"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="font-body text-[11px] text-nz-on-surface-variant">
                {isAr ? 'Enter للحفظ · Shift+Enter لسطر جديد' : 'Enter to save · Shift+Enter for new line'}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="nz-btn-ghost px-2.5 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11px] text-nz-on-surface-variant"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={!editingText.trim()}
                  className="nz-btn-glow px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-primary text-nz-on-primary font-label text-[11px] font-semibold disabled:opacity-40 disabled:pointer-events-none"
                >
                  {isAr ? 'حفظ' : 'Save'}
                </button>
              </div>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => startEditing(item)}
            title={isAr ? 'اضغط لتعديل الملاحظة' : 'Click to edit note'}
            className="nz-link-pill text-start font-body text-[13.5px] leading-snug text-nz-on-surface px-1.5 py-0.5 -mx-1.5 rounded-[var(--nz-radius-sm)] whitespace-pre-wrap break-words"
          >
            {item.text}
          </button>
        )}

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            {item.pinned && (
              <span className="inline-flex items-center gap-1 font-label text-[11px] font-medium text-gold">
                <Icon name="star" size={11} />
                {isAr ? 'مثبتة' : 'Pinned'}
              </span>
            )}
            <span
              title={timeInfo.full}
              className="font-mono text-[11px] text-nz-on-surface-variant/85 tabular-nums"
            >
              {timeInfo.short}
              {item.updatedAt ? (isAr ? ' · معدّلة' : ' · edited') : ''}
            </span>
            {detectedUrl && (
              <button
                type="button"
                onClick={() =>
                  void handleCopyText(
                    detectedUrl,
                    isAr ? 'تم نسخ الرابط' : 'Link copied'
                  )
                }
                title={detectedUrl}
                className="nz-link-pill inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant/65 font-label text-[10.5px] text-nz-primary"
              >
                <Icon name="copy" size={10} />
                <span>{isAr ? 'نسخ الرابط' : 'Copy link'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => handleConvertToTask(item)}
              title={isAr ? 'تحويل إلى مهمة لليوم' : 'Move into today’s tasks'}
              className="nz-glow-chip inline-flex items-center gap-1 px-2 py-1 rounded-[var(--nz-radius-sm)] bg-nz-primary/12 border border-nz-primary/30 font-label text-[11px] font-semibold text-nz-primary hover:bg-nz-primary hover:text-nz-on-primary"
            >
              <Icon name="add_task" size={12} />
              <span>{isAr ? 'لليوم' : 'To Today'}</span>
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
              aria-label={isAr ? 'نسخ الملاحظة' : 'Copy note'}
              title={isAr ? 'نسخ' : 'Copy'}
              className="nz-icon-btn w-7 h-7 rounded-[var(--nz-radius-sm)] border border-transparent flex items-center justify-center text-nz-on-surface-variant"
            >
              <Icon name="copy" size={13} />
            </button>
            <button
              type="button"
              onClick={() => handleDeleteNote(item)}
              aria-label={isAr ? 'حذف الملاحظة' : 'Delete note'}
              title={isAr ? 'حذف' : 'Delete'}
              className="nz-icon-btn-danger w-7 h-7 rounded-[var(--nz-radius-sm)] border border-transparent flex items-center justify-center text-nz-on-surface-variant"
            >
              <Icon name="delete" size={13} />
            </button>
          </div>
        </div>
      </div>
    );
  };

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
        className="absolute inset-0 bg-black/42 dark:bg-black/62 transition-opacity"
      />

      {/* Slide-over drawer anchored to inline-end (right in LTR, left in RTL) */}
      <aside className="nz-drawer-in relative z-10 w-full max-w-[412px] h-full bg-nz-surface-low border-s border-nz-outline-variant shadow-[0_0_48px_-12px_rgba(0,0,0,0.28)] dark:shadow-[0_0_48px_-10px_rgba(0,0,0,0.65)] flex flex-col">
        {/* Header */}
        <div className="shrink-0 px-5 pt-4 pb-3 border-b border-nz-outline-variant/65 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-[19px] font-bold text-nz-on-surface leading-tight">
              {isAr ? 'الملاحظات السريعة' : 'Quick Notes'}
            </h2>
            <p className="font-body text-[12px] text-nz-on-surface-variant mt-0.5 leading-snug">
              {isAr
                ? 'احفظ أفكارك السريعة، ثبّت المهم منها، أو حوّلها إلى مهام اليوم.'
                : 'Save quick thoughts, pin priorities, or turn them into today’s tasks.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق الملاحظات السريعة' : 'Close quick notes'}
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
              aria-pressed={tab === 'notes'}
              onClick={() => setTab('notes')}
              className={`nz-seg-btn py-1.5 px-3 rounded-[var(--nz-radius-sm)] font-label text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 ${
                tab === 'notes'
                  ? 'text-nz-primary font-semibold'
                  : 'text-nz-on-surface-variant'
              }`}
            >
              <span>{isAr ? 'الملاحظات' : 'Notes'}</span>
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

        {tab === 'notes' ? (
          <>
            {/* Quick Capture Form */}
            <div className="shrink-0 px-5 pb-3 flex flex-col gap-2 border-b border-nz-outline-variant/55">
              <form onSubmit={handleAddNote} className="flex items-end gap-2">
                <textarea
                  ref={captureInputRef}
                  rows={draftRows}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      submitDraft();
                    }
                  }}
                  placeholder={
                    isAr
                      ? 'اكتب ملاحظة أو رابطاً أو تذكيراً سريعاً...'
                      : 'Write a note, link, or quick reminder...'
                  }
                  aria-label={isAr ? 'كتابة ملاحظة جديدة' : 'Write a new note'}
                  className="nz-input-field flex-1 min-w-0 px-3 py-2 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-body text-[13px] leading-snug text-nz-on-surface placeholder:text-nz-on-surface-variant/75 resize-none"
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

              {draft.trim().length > 0 && (
                <p className="font-body text-[11px] text-nz-on-surface-variant/85">
                  {isAr
                    ? 'اضغط Enter للحفظ · Shift+Enter لسطر جديد'
                    : 'Press Enter to save · Shift+Enter for a new line'}
                </p>
              )}

              {store.items.length >= 2 && (
                <div className="relative flex items-center">
                  <Icon
                    name="search"
                    size={13}
                    className="text-nz-on-surface-variant absolute start-2.5 pointer-events-none"
                  />
                  <input
                    type="text"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    placeholder={isAr ? 'ابحث في الملاحظات المحفوظة...' : 'Search saved notes...'}
                    aria-label={isAr ? 'البحث في الملاحظات' : 'Search saved notes'}
                    className="nz-input-field w-full ps-8 pe-8 py-1.5 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant/75 font-body text-[12px] text-nz-on-surface placeholder:text-nz-on-surface-variant/75"
                  />
                  {filter && (
                    <button
                      type="button"
                      onClick={() => setFilter('')}
                      aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                      className="nz-icon-btn w-5 h-5 rounded-[var(--nz-radius-sm)] absolute end-1.5 flex items-center justify-center text-nz-on-surface-variant"
                    >
                      <Icon name="close" size={12} />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Notes List */}
            <div className="flex-1 min-h-0 overflow-y-auto px-5 py-2">
              {sortedItems.length === 0 ? (
                <div className="h-full min-h-[210px] flex flex-col items-center justify-center text-center gap-2 px-4">
                  <span className="w-10 h-10 rounded-full bg-nz-surface border border-nz-outline-variant/75 flex items-center justify-center text-nz-on-surface-variant">
                    <Icon name={filter.trim() ? 'search' : 'edit'} size={17} />
                  </span>
                  <p className="font-display text-[15px] text-nz-on-surface">
                    {filter.trim()
                      ? isAr
                        ? 'لا توجد ملاحظات مطابقة'
                        : 'No matching notes'
                      : isAr
                        ? 'لا توجد ملاحظات بعد'
                        : 'Nothing saved yet'}
                  </p>
                  <p className="font-body text-[12.5px] text-nz-on-surface-variant max-w-[270px] leading-relaxed">
                    {filter.trim()
                      ? isAr
                        ? 'جرّب كلمة بحث أخرى أو امسح مربع البحث.'
                        : 'Try a different keyword or clear your search filter.'
                      : isAr
                        ? 'أضف تذكيراً أو رابطاً أو فكرة بالأعلى. يمكنك تثبيت المهم منها أو تحويله إلى مهمة اليوم.'
                        : 'Write a reminder, link, or quick thought above. Pin key notes or convert any of them into a task for today.'}
                  </p>
                  {filter.trim() && (
                    <button
                      type="button"
                      onClick={() => setFilter('')}
                      className="mt-1 nz-link-pill px-3 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant font-label text-[11.5px] font-medium text-nz-primary"
                    >
                      {isAr ? 'مسح البحث' : 'Clear search'}
                    </button>
                  )}
                </div>
              ) : showSectionHeaders ? (
                <div className="flex flex-col gap-3 py-1">
                  <div>
                    <div className="pb-1 font-label text-[11px] font-semibold uppercase tracking-wider text-gold flex items-center justify-between">
                      <span>{isAr ? 'المثبتة' : 'Pinned'}</span>
                      <span className="font-mono tabular-nums">{pinnedItems.length}</span>
                    </div>
                    <div className="divide-y divide-nz-outline-variant/55">
                      {pinnedItems.map(renderNoteCard)}
                    </div>
                  </div>
                  <div>
                    <div className="pb-1 font-label text-[11px] font-semibold uppercase tracking-wider text-nz-on-surface-variant flex items-center justify-between">
                      <span>{isAr ? 'بقية الملاحظات' : 'Notes'}</span>
                      <span className="font-mono tabular-nums">{regularItems.length}</span>
                    </div>
                    <div className="divide-y divide-nz-outline-variant/55">
                      {regularItems.map(renderNoteCard)}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="divide-y divide-nz-outline-variant/55">
                  {sortedItems.map(renderNoteCard)}
                </div>
              )}
            </div>

            {/* Footer */}
            {store.items.length > 0 && (
              <div className="shrink-0 px-5 py-2.5 border-t border-nz-outline-variant/65 bg-nz-surface/65 flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] text-nz-on-surface-variant tabular-nums">
                  {isAr
                    ? `${formatArabicCount(
                        store.items.length,
                        'ملاحظة واحدة',
                        'ملاحظتان',
                        'ملاحظات',
                        'ملاحظة'
                      )} · محفوظة تلقائياً`
                    : `${store.items.length} note${store.items.length === 1 ? '' : 's'} · saved locally`}
                </span>
                {confirmClearNotes ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        updateStore((prev) => ({ ...prev, items: [] }));
                        setConfirmClearNotes(false);
                        setFilter('');
                        showToast(isAr ? 'تم مسح جميع الملاحظات' : 'All notes cleared', 'info');
                      }}
                      className="nz-btn-danger-solid px-2.5 py-0.5 rounded-[var(--nz-radius-sm)] border border-transparent bg-nz-secondary text-nz-on-secondary font-label text-[11px] font-semibold"
                    >
                      {isAr ? 'تأكيد المسح' : 'Clear all'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearNotes(false)}
                      className="nz-btn-ghost px-2 py-0.5 rounded-[var(--nz-radius-sm)] font-label text-[11px] text-nz-on-surface-variant"
                    >
                      {isAr ? 'إلغاء' : 'Cancel'}
                    </button>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleCopyAllNotes}
                      title={isAr ? 'نسخ جميع الملاحظات' : 'Copy all notes'}
                      className="nz-link-pill px-2 py-0.5 rounded-[var(--nz-radius-sm)] font-label text-[11.5px] text-nz-on-surface-variant hover:text-nz-primary"
                    >
                      {isAr ? 'نسخ الكل' : 'Copy all'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearNotes(true)}
                      className="nz-btn-danger px-2 py-0.5 rounded-[var(--nz-radius-sm)] border border-transparent font-label text-[11.5px] text-nz-on-surface-variant"
                    >
                      {isAr ? 'مسح الكل' : 'Clear all'}
                    </button>
                  </div>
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
                onChange={(e) => updateStore((prev) => ({ ...prev, scratchpad: e.target.value }))}
                placeholder={
                  isAr
                    ? 'اكتب بحرية هنا — نقاط اجتماع، روابط، مسودات، أو أفكار لليوم.\nيمكنك نقل الأسطر إلى الملاحظات في أي وقت أو تصديرها كملف نصي.'
                    : 'Write freely here — meeting bullets, links, drafts, or daily thoughts.\nMove lines to Notes anytime, or export everything as a text file.'
                }
                aria-label={isAr ? 'المسودة الحرة' : 'Freeform scratchpad'}
                className="nz-input-field flex-1 w-full min-h-[260px] p-3.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant/80 font-body text-[13.5px] leading-relaxed text-nz-on-surface placeholder:text-nz-on-surface-variant/70 resize-none"
              />
            </div>

            {/* Scratchpad Actions Footer */}
            <div className="shrink-0 px-5 py-3 border-t border-nz-outline-variant/65 bg-nz-surface/65 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-nz-on-surface-variant tabular-nums">
                <span>
                  {isAr
                    ? `${padStats.words} كلمة · ${padStats.lines.length} سطر`
                    : `${padStats.words} word${padStats.words === 1 ? '' : 's'} · ${padStats.lines.length} line${padStats.lines.length === 1 ? '' : 's'}`}
                </span>
                <span>{isAr ? 'حفظ تلقائي' : 'Auto-saved'}</span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <button
                  type="button"
                  disabled={padStats.lines.length === 0}
                  onClick={handleMoveLinesToNotes}
                  className="nz-glow-chip inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[var(--nz-radius-sm)] bg-nz-primary/14 border border-nz-primary/35 font-label text-[11.5px] font-semibold text-nz-primary hover:bg-nz-primary hover:text-nz-on-primary disabled:opacity-40 disabled:pointer-events-none"
                >
                  <Icon name="add_task" size={13} />
                  <span>
                    {isAr
                      ? `نقل للملاحظات${padStats.lines.length > 0 ? ` (${padStats.lines.length})` : ''}`
                      : `Move to Notes${padStats.lines.length > 0 ? ` (${padStats.lines.length})` : ''}`}
                  </span>
                </button>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={!store.scratchpad.trim()}
                    onClick={() => void handleCopyText(store.scratchpad)}
                    title={isAr ? 'نسخ المسودة' : 'Copy scratchpad'}
                    aria-label={isAr ? 'نسخ المسودة' : 'Copy scratchpad'}
                    className="nz-icon-btn w-8 h-8 rounded-[var(--nz-radius-sm)] border border-nz-outline-variant/75 bg-nz-surface flex items-center justify-center text-nz-on-surface-variant disabled:opacity-40 disabled:pointer-events-none"
                  >
                    <Icon name="copy" size={14} />
                  </button>
                  <button
                    type="button"
                    disabled={!store.scratchpad.trim()}
                    onClick={handleExportScratchpad}
                    title={isAr ? 'تصدير كملف نصي (.txt)' : 'Export as .txt'}
                    aria-label={isAr ? 'تصدير كملف نصي (.txt)' : 'Export as .txt'}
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
                            updateStore((prev) => ({ ...prev, scratchpad: '' }));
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
