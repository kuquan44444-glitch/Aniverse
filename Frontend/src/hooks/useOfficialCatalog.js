import { useCallback, useEffect, useState } from 'react';
import { getOfficialSeries, validVideoId, verifiedEpisodes } from '../../../Backend/services/official-episode-catalog.js';

// The detail and watch routes share the same bounded catalog. The Worker owns
// provider verification; no new provider or arbitrary video IDs are fetched here.
const cache = new Map();
const inflight = new Map();
const TTL = 60_000;
const seed = id => ({ episodes: verifiedEpisodes(id), automatic: false });
function initial(id) {
  const cached = cache.get(id);
  return { id, ...(cached?.data || seed(id)), status: cached && cached.expires > Date.now() ? 'ready' : 'loading' };
}

async function requestCatalog(id) {
  const series = getOfficialSeries(id);
  if (!series) return seed(id);
  if (inflight.has(id)) return inflight.get(id);
  const promise = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const response = await fetch('/api/anime/official-episodes/' + encodeURIComponent(id) + '?catalog=playlist-v2',
        { signal: controller.signal, cache: 'no-cache' });
      if (!response.ok) throw Error('catalog unavailable');
      const data = await response.json();
      if (!Array.isArray(data?.episodes)) throw Error('invalid catalog');
      const numbers = new Set(), videos = new Set();
      const episodes = data.episodes.map(e => {
        if (!validVideoId(e?.videoId) || !Number.isInteger(e.number) || e.number < 1 ||
            e.number > series.totalEpisodes || numbers.has(e.number) || videos.has(e.videoId)) {
          throw Error('invalid catalog entry');
        }
        numbers.add(e.number); videos.add(e.videoId);
        return { number: e.number, videoId: e.videoId, title: `${series.title} - Tập ${e.number}`,
          publisher: series.publisher, language: series.language };
      }).sort((a, b) => a.number - b.number);
      const result = { episodes, automatic: data.automatic === true };
      cache.set(id, { data: result, expires: Date.now() + TTL });
      return result;
    } finally { clearTimeout(timer); }
  })();
  inflight.set(id, promise);
  try { return await promise; } finally { inflight.delete(id); }
}

export function useOfficialCatalog(id) {
  const series = getOfficialSeries(id);
  const [state, setState] = useState(() => initial(id));
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    const cached = cache.get(id);
    if (cached) cached.expires = 0;
    setAttempt(n => n + 1);
  }, [id]);
  useEffect(() => {
    if (!series) return;
    const start = initial(id);
    setState(start);
    if (start.status === 'ready') return;
    let active = true;
    requestCatalog(id).then(data => {
      if (active) setState({ id, ...data, status: 'ready' });
    }).catch(() => {
      if (active) setState(previous => ({ ...previous, status: 'error' }));
    });
    return () => { active = false; };
  }, [id, series, attempt]);
  const current = state.id === id ? state : initial(id);
  return { ...current, series, retry, total: series?.totalEpisodes || 0, loading: current.status === 'loading' };
}
