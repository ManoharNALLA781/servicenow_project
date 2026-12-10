// Polyfill Storage in jsdom when Node 25 experimental localStorage proxy lacks standard methods
function createMemoryStorage(): Storage {
  let store = new Map<string, string>();
  return {
    get length() { return store.size; },
    clear() { store.clear(); },
    getItem(key: string) { return store.has(key) ? store.get(key)! : null; },
    key(index: number) { return Array.from(store.keys())[index] ?? null; },
    removeItem(key: string) { store.delete(key); },
    setItem(key: string, value: string) { store.set(String(key), String(value)); },
  };
}

if (typeof window !== 'undefined') {
  const needsPolyfill =
    typeof window.localStorage === 'undefined' ||
    typeof window.localStorage.getItem !== 'function' ||
    typeof window.localStorage.clear !== 'function';
  if (needsPolyfill) {
    const mem = createMemoryStorage();
    Object.defineProperty(window, 'localStorage', { value: mem, configurable: true, writable: true });
    Object.defineProperty(globalThis, 'localStorage', { value: mem, configurable: true, writable: true });
  }
}
