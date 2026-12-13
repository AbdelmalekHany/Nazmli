import type { AppLanguage, TextSize, ThemeMode } from '@/domain/models/settings';

export type DomainEventMap = {
  'settings:languageChanged': { language: AppLanguage };
  'settings:themeChanged': { themeMode: ThemeMode };
  'settings:textSizeChanged': { textSize: TextSize };
  'settings:reset': { timestamp: number };
};

export type DomainEventName = keyof DomainEventMap;
export type DomainEventHandler<K extends DomainEventName> = (
  payload: DomainEventMap[K],
) => void;

export class DomainEventBus {
  private listeners = new Map<DomainEventName, Set<DomainEventHandler<never>>>();

  on<K extends DomainEventName>(
    eventName: K,
    handler: DomainEventHandler<K>,
  ): () => void {
    let bucket = this.listeners.get(eventName);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(eventName, bucket);
    }
    bucket.add(handler as DomainEventHandler<never>);

    return () => {
      bucket.delete(handler as DomainEventHandler<never>);
      if (bucket.size === 0) {
        this.listeners.delete(eventName);
      }
    };
  }

  emit<K extends DomainEventName>(eventName: K, payload: DomainEventMap[K]): void {
    const bucket = this.listeners.get(eventName);
    if (!bucket) return;

    for (const handler of bucket) {
      (handler as DomainEventHandler<K>)(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}

export const domainEventBus = new DomainEventBus();
