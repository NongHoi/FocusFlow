import { Router } from 'express';
import {
  controlSystemMedia,
  getSystemMediaSnapshot,
  seekSystemMedia,
  setSystemVolume,
} from '../utils/systemMedia.js';

const router = Router();
const artworkCache = new Map();
const lyricsCache = new Map();

function cleanTrackText(str) {
  return String(str || '')
    .replace(/\((official|lyric|audio|video|mv|hd|4k|live)[^)]*\)/gi, '')
    .replace(/\[(official|lyric|audio|video|mv|hd|4k|live)[^\]]*\]/gi, '')
    .replace(/\s-\s(official|lyric|mv).*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

async function resolveFallbackArtwork(title, artist) {
  const cleanTitle = cleanTrackText(title);
  const cleanArtist = cleanTrackText(artist);
  if (!cleanTitle) return '';
  const cacheKey = `${cleanTitle.toLowerCase()}|${cleanArtist.toLowerCase()}`;
  if (artworkCache.has(cacheKey)) {
    return artworkCache.get(cacheKey);
  }

  try {
    const term = encodeURIComponent(`${cleanTitle} ${cleanArtist}`.trim());
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2200);
    const res = await fetch(
      `https://itunes.apple.com/search?term=${term}&limit=1&entity=song`,
      { signal: controller.signal }
    );
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      const hit = json?.results?.[0];
      const url = hit?.artworkUrl100
        ? String(hit.artworkUrl100).replace('100x100bb', '300x300bb')
        : '';
      artworkCache.set(cacheKey, url);
      return url;
    }
  } catch {
    // Ignore artwork lookup errors
  }
  artworkCache.set(cacheKey, '');
  return '';
}

async function fetchTrackLyrics(title, artist) {
  const cleanTitle = cleanTrackText(title);
  const cleanArtist = cleanTrackText(artist);
  if (!cleanTitle) {
    return { found: false, syncedLyrics: '', plainLyrics: '' };
  }
  const cacheKey = `${cleanTitle.toLowerCase()}|${cleanArtist.toLowerCase()}`;
  if (lyricsCache.has(cacheKey)) {
    return lyricsCache.get(cacheKey);
  }

  // 1. Thử LRCLIB (hỗ trợ cả lời đồng bộ thời gian thực LRC & lời thuần)
  try {
    const q = encodeURIComponent(`${cleanTitle} ${cleanArtist}`.trim());
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const res = await fetch(`https://lrclib.net/api/search?q=${q}`, {
      signal: controller.signal,
      headers: { 'User-Agent': 'FocusFlow/1.0' },
    });
    clearTimeout(timer);
    if (res.ok) {
      const list = await res.json();
      if (Array.isArray(list) && list.length > 0) {
        const best =
          list.find((item) => item.syncedLyrics) ||
          list.find((item) => item.plainLyrics) ||
          list[0];
        if (best?.syncedLyrics || best?.plainLyrics) {
          const payload = {
            found: true,
            source: 'LRCLIB',
            trackName: best.trackName || cleanTitle,
            artistName: best.artistName || cleanArtist,
            syncedLyrics: best.syncedLyrics || '',
            plainLyrics: best.plainLyrics || '',
          };
          lyricsCache.set(cacheKey, payload);
          return payload;
        }
      }
    }
  } catch {
    // Fall through to lyrics.ovh
  }

  // 2. Fallback sang lyrics.ovh nếu có tên nghệ sĩ
  if (cleanArtist) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(
        `https://api.lyrics.ovh/v1/${encodeURIComponent(cleanArtist)}/${encodeURIComponent(cleanTitle)}`,
        { signal: controller.signal }
      );
      clearTimeout(timer);
      if (res.ok) {
        const json = await res.json();
        if (json?.lyrics) {
          const payload = {
            found: true,
            source: 'Lyrics.ovh',
            trackName: cleanTitle,
            artistName: cleanArtist,
            syncedLyrics: '',
            plainLyrics: String(json.lyrics).trim(),
          };
          lyricsCache.set(cacheKey, payload);
          return payload;
        }
      }
    } catch {
      // Ignore fallback error
    }
  }

  const miss = { found: false, syncedLyrics: '', plainLyrics: '' };
  lyricsCache.set(cacheKey, miss);
  return miss;
}

router.get('/now', async (req, res) => {
  try {
    const snap = await getSystemMediaSnapshot();
    if (snap?.active && !snap.artworkDataUrl && snap.title) {
      const fallbackUrl = await resolveFallbackArtwork(snap.title, snap.artist);
      if (fallbackUrl) {
        snap.artworkDataUrl = fallbackUrl;
      }
    }
    return res.json(snap);
  } catch (err) {
    return res.json({ supported: false, active: false, error: err.message });
  }
});

router.post('/control', async (req, res) => {
  try {
    const action = String(req.body?.action || '').trim();
    const snap = await controlSystemMedia(action);
    if (snap?.active && !snap.artworkDataUrl && snap.title) {
      const fallbackUrl = await resolveFallbackArtwork(snap.title, snap.artist);
      if (fallbackUrl) {
        snap.artworkDataUrl = fallbackUrl;
      }
    }
    return res.json(snap);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/seek', async (req, res) => {
  try {
    const positionSec = Number(req.body?.positionSec);
    const snap = await seekSystemMedia(positionSec);
    if (snap?.active && !snap.artworkDataUrl && snap.title) {
      const fallbackUrl = await resolveFallbackArtwork(snap.title, snap.artist);
      if (fallbackUrl) {
        snap.artworkDataUrl = fallbackUrl;
      }
    }
    return res.json(snap);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.post('/volume', async (req, res) => {
  try {
    const snap = await setSystemVolume({
      volume: req.body?.volume,
      muted: req.body?.muted,
      toggleMute: Boolean(req.body?.toggleMute),
    });
    return res.json(snap);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

router.get('/lyrics', async (req, res) => {
  try {
    const title = String(req.query.title || '').trim();
    const artist = String(req.query.artist || '').trim();
    const data = await fetchTrackLyrics(title, artist);
    return res.json(data);
  } catch (err) {
    return res.status(500).json({ found: false, error: err.message });
  }
});

export default router;
