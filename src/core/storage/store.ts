import type { StorageLike } from './types';

export const STORAGE_ROOT = 'colline';
export const GLOBAL_STORAGE_DIR = `${STORAGE_ROOT}/global`;
export const GAMES_STORAGE_DIR = `${STORAGE_ROOT}/games`;

function sanitizeSegment(segment: string): string {
  if (
    segment.length === 0 ||
    segment.trim().length === 0 ||
    segment.includes('/') ||
    segment.includes('\\') ||
    segment.includes('..')
  ) {
    throw new Error(`Invalid storage path segment: "${segment}"`);
  }
  return segment;
}

/**
 * In-memory StorageLike implementation used when Web Storage is unavailable.
 */
export class MemoryStorage implements StorageLike {
  private readonly data = new Map<string, string>();

  get length(): number {
    return this.data.size;
  }

  key(index: number): string | null {
    if (index < 0 || index >= this.data.size) {
      return null;
    }
    let current = 0;
    for (const k of this.data.keys()) {
      if (current === index) {
        return k;
      }
      current++;
    }
    return null;
  }

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.data.set(key, String(value));
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }
}

/**
 * Hierarchical key-value store separating global UI/app settings under
 * `colline/global/<name>` and per-game settings under `colline/games/<gameId>/<name>`.
 */
export class SettingsStore {
  constructor(private readonly storage: StorageLike) {}

  globalKey(name: string): string {
    return `${GLOBAL_STORAGE_DIR}/${sanitizeSegment(name)}`;
  }

  gameDir(gameId: string): string {
    return `${GAMES_STORAGE_DIR}/${sanitizeSegment(gameId)}`;
  }

  gameKey(gameId: string, name: string): string {
    return `${this.gameDir(gameId)}/${sanitizeSegment(name)}`;
  }

  readGlobal<T>(name: string, sanitize: (raw: unknown) => T): T {
    return this.readByKey(this.globalKey(name), sanitize);
  }

  writeGlobal<T>(name: string, value: T): boolean {
    return this.writeByKey(this.globalKey(name), value);
  }

  removeGlobal(name: string): boolean {
    return this.removeByKey(this.globalKey(name));
  }

  readGame<T>(gameId: string, name: string, sanitize: (raw: unknown) => T): T {
    return this.readByKey(this.gameKey(gameId, name), sanitize);
  }

  writeGame<T>(gameId: string, name: string, value: T): boolean {
    return this.writeByKey(this.gameKey(gameId, name), value);
  }

  removeGame(gameId: string, name: string): boolean {
    return this.removeByKey(this.gameKey(gameId, name));
  }

  listGameKeys(gameId: string): string[] {
    const prefix = `${this.gameDir(gameId)}/`;
    const matches: string[] = [];
    try {
      const count = this.storage.length ?? 0;
      const keyFn = this.storage.key?.bind(this.storage);
      if (!keyFn || count <= 0) {
        return matches;
      }
      for (let i = 0; i < count; i++) {
        const k = keyFn(i);
        if (k && k.startsWith(prefix)) {
          matches.push(k.slice(prefix.length));
        }
      }
    } catch {
      return [];
    }
    return matches;
  }

  clearGame(gameId: string): void {
    const keys = this.listGameKeys(gameId);
    for (const rel of keys) {
      this.removeByKey(`${this.gameDir(gameId)}/${rel}`);
    }
  }

  private readByKey<T>(fullKey: string, sanitize: (raw: unknown) => T): T {
    try {
      const raw = this.storage.getItem(fullKey);
      if (raw === null) {
        return sanitize(undefined);
      }
      const parsed: unknown = JSON.parse(raw);
      return sanitize(parsed);
    } catch {
      return sanitize(undefined);
    }
  }

  private writeByKey<T>(fullKey: string, value: T): boolean {
    try {
      const encoded = JSON.stringify(value);
      this.storage.setItem(fullKey, encoded);
      return true;
    } catch {
      return false;
    }
  }

  private removeByKey(fullKey: string): boolean {
    try {
      this.storage.removeItem(fullKey);
      return true;
    } catch {
      return false;
    }
  }
}

export function createSettingsStore(storage: StorageLike | null): SettingsStore {
  return new SettingsStore(storage ?? new MemoryStorage());
}
