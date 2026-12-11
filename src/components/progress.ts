import {useSyncExternalStore} from 'react';

const key = 'fullstack-handbook:read-courses:v1';
const eventName = 'handbook-progress';
const empty: readonly string[] = [];
let cached: readonly string[] = empty;
let serialized: string | null = null;

function read() {
  try {
    const stored = localStorage.getItem(key);
    if (stored === serialized) return cached;
    const parsed: unknown = stored === null ? empty : JSON.parse(stored);
    cached = Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : empty;
    serialized = stored;
  } catch {
    // Keep the current in-memory session when storage is unavailable.
  }
  return cached;
}

function subscribe(listener: () => void) {
  window.addEventListener(eventName, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(eventName, listener);
    window.removeEventListener('storage', listener);
  };
}

function save(next: readonly string[]) {
  cached = next;
  try {
    serialized = JSON.stringify(next);
    localStorage.setItem(key, serialized);
  } catch {
    // The current page can still track the session.
  }
  window.dispatchEvent(new Event(eventName));
}

export function useProgress() {
  const ids = useSyncExternalStore(subscribe, read, () => empty);
  return {
    ids,
    toggle(id: string) {
      const current = read();
      save(current.includes(id) ? current.filter(item => item !== id) : [...current, id]);
    },
    reset() {save(empty);},
  };
}
