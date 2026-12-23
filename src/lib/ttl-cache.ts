type CacheEntry<T> = { at: number; value: T };

export function createTtlCache<T>(ttlMs: number) {
  const cache = new Map<string, CacheEntry<T>>();
  const inflight = new Map<string, Promise<T>>();

  return {
    async getOrLoad(key: string, loader: () => Promise<T>): Promise<T> {
      const cached = cache.get(key);
      if (cached && Date.now() - cached.at < ttlMs) {
        return cached.value;
      }

      const pending = inflight.get(key);
      if (pending) {
        return pending;
      }

      const request = loader()
        .then((value) => {
          cache.set(key, { at: Date.now(), value });
          return value;
        })
        .finally(() => {
          inflight.delete(key);
        });

      inflight.set(key, request);
      return request;
    },
    clear() {
      cache.clear();
      inflight.clear();
    },
  };
}
