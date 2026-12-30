const STORAGE_KEY = 'nazmli_quick_notes_v1';
const QUICK_NOTES_EVENT = 'nazmli:quick-notes-changed';

export interface QuickNoteItem {
  id: string;
  text: string;
  createdAt: string;
  updatedAt?: string;
  pinned: boolean;
}

export interface QuickNotesStore {
  items: QuickNoteItem[];
  scratchpad: string;
}

export function loadQuickNotesStore(): QuickNotesStore {
  if (typeof window === 'undefined') return { items: [], scratchpad: '' };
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

export function saveQuickNotesStore(store: QuickNotesStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent(QUICK_NOTES_EVENT));
}

export function subscribeQuickNotes(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handleCustom = () => onChange();
  const handleStorage = (event: StorageEvent) => {
    if (!event.key || event.key === STORAGE_KEY) {
      onChange();
    }
  };
  window.addEventListener(QUICK_NOTES_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(QUICK_NOTES_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
}

export function getQuickNotesCount(): number {
  return loadQuickNotesStore().items.length;
}

export function sortQuickNotes<T extends { pinned: boolean; createdAt: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });
}

export function makeNoteId(): string {
  return `qn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function addQuickNoteItem(rawText: string): QuickNoteItem | null {
  const clean = rawText.trim();
  if (!clean) return null;
  const store = loadQuickNotesStore();
  const newItem: QuickNoteItem = {
    id: makeNoteId(),
    text: clean,
    createdAt: new Date().toISOString(),
    pinned: false,
  };
  saveQuickNotesStore({ ...store, items: [newItem, ...store.items] });
  return newItem;
}

export function toggleQuickNotePinItem(id: string): void {
  const store = loadQuickNotesStore();
  let changed = false;
  const items = store.items.map((item) => {
    if (item.id !== id) return item;
    changed = true;
    return { ...item, pinned: !item.pinned };
  });
  if (changed) {
    saveQuickNotesStore({ ...store, items });
  }
}

export function deleteQuickNoteItem(id: string): QuickNoteItem | null {
  const store = loadQuickNotesStore();
  const removed = store.items.find((item) => item.id === id) ?? null;
  if (!removed) return null;
  saveQuickNotesStore({
    ...store,
    items: store.items.filter((item) => item.id !== id),
  });
  return removed;
}

export function computeTextareaRows(
  text: string,
  minRows = 1,
  maxRows = 4,
  charsPerLine = 40
): number {
  if (!text) return minRows;
  const rawLines = text.split(/\r?\n/);
  const wrappedLines = rawLines.reduce(
    (sum, line) => sum + Math.max(1, Math.ceil(line.length / charsPerLine)),
    0
  );
  return Math.min(maxRows, Math.max(minRows, wrappedLines));
}

export function extractFirstUrl(text: string): string | null {
  const match = text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/i);
  if (!match) return null;
  return match[0].replace(/[.,;:!?)]+$/, '');
}

export function buildTaskFromNoteText(rawText: string): { title: string; notes?: string } {
  const clean = rawText.trim();
  const lines = clean
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const firstLine = lines[0] ?? clean;
  if (lines.length === 1 && firstLine.length <= 76) {
    return { title: firstLine };
  }
  const title = firstLine.length > 76 ? `${firstLine.slice(0, 75).trimEnd()}…` : firstLine;
  return {
    title,
    notes: clean,
  };
}

export function formatArabicCount(
  count: number,
  singular: string,
  dual: string,
  plural: string,
  accusative: string
): string {
  if (count === 1) return singular;
  if (count === 2) return dual;
  if (count >= 3 && count <= 10) return `${count} ${plural}`;
  return `${count} ${accusative}`;
}

export function formatNoteTimestamp(iso: string, isAr: boolean): { short: string; full: string } {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return { short: '', full: '' };
  const locale = isAr ? 'ar-EG' : 'en-US';
  const full = date.toLocaleString(locale, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const now = new Date();
  const diffMs = Math.max(0, now.getTime() - date.getTime());
  const diffMin = Math.floor(diffMs / 60_000);

  if (diffMin < 1) {
    return { short: isAr ? 'الآن' : 'Just now', full };
  }
  if (diffMin < 60) {
    return {
      short: isAr ? `منذ ${diffMin} د` : `${diffMin}m ago`,
      full,
    };
  }

  const timeLabel = date.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
  });

  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  if (sameDay) {
    return {
      short: isAr ? `اليوم · ${timeLabel}` : `Today · ${timeLabel}`,
      full,
    };
  }

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();
  if (isYesterday) {
    return {
      short: isAr ? `أمس · ${timeLabel}` : `Yesterday · ${timeLabel}`,
      full,
    };
  }

  return {
    short: date.toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
    }),
    full,
  };
}
