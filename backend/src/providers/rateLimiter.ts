import type { ProviderId } from '../types/domain.js';

interface RateState {
  remaining: number | null;
  resetAtMs: number;
  lastRequestAt: number;
  minIntervalMs: number;
}

const providerStates: Record<string, RateState> = {
  anilist: { remaining: 90, resetAtMs: 0, lastRequestAt: 0, minIntervalMs: 700 },
  mal: { remaining: 60, resetAtMs: 0, lastRequestAt: 0, minIntervalMs: 350 },
  kitsu: { remaining: 60, resetAtMs: 0, lastRequestAt: 0, minIntervalMs: 250 },
  tmdb: { remaining: 40, resetAtMs: 0, lastRequestAt: 0, minIntervalMs: 250 },
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function rateLimitedFetch(
  provider: ProviderId | 'tmdb',
  url: string,
  init: RequestInit = {},
  maxRetries = 2,
): Promise<Response> {
  const state = providerStates[provider] ?? {
    remaining: null,
    resetAtMs: 0,
    lastRequestAt: 0,
    minIntervalMs: 300,
  };

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const now = Date.now();
    if (state.remaining !== null && state.remaining <= 1 && state.resetAtMs > now) {
      const waitMs = Math.min(state.resetAtMs - now + 200, 15000);
      await sleep(waitMs);
    }

    const sinceLast = Date.now() - state.lastRequestAt;
    if (sinceLast < state.minIntervalMs) {
      await sleep(state.minIntervalMs - sinceLast);
    }

    state.lastRequestAt = Date.now();
    const res = await fetch(url, init);

    const remHeader = res.headers.get('x-ratelimit-remaining');
    const resetHeader = res.headers.get('x-ratelimit-reset');
    const retryAfter = res.headers.get('retry-after');

    if (remHeader !== null) {
      const parsed = Number(remHeader);
      if (!Number.isNaN(parsed)) state.remaining = parsed;
    }
    if (resetHeader !== null) {
      const parsed = Number(resetHeader);
      if (!Number.isNaN(parsed)) {
        state.resetAtMs = parsed > 1e12 ? parsed : parsed * 1000;
      }
    }

    if (res.status === 429 || (res.status >= 500 && res.status < 600)) {
      if (attempt === maxRetries) return res;
      const retrySec = retryAfter ? Number(retryAfter) : NaN;
      const backoff = !Number.isNaN(retrySec)
        ? Math.min(retrySec * 1000, 15000)
        : Math.min(1000 * 2 ** attempt, 8000);
      await sleep(backoff);
      continue;
    }

    return res;
  }

  throw new Error(`Unreachable retry loop for ${provider}`);
}
