export function formatDurationMMSS(totalSec) {
  const s = Math.max(0, Math.floor(Number(totalSec) || 0));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function buildTimedWords(rawBody, lineStartSec) {
  const inlineTagRe = /<(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?>/g;
  if (inlineTagRe.test(rawBody)) {
    inlineTagRe.lastIndex = 0;
    const parts = rawBody.split(/(<\d{1,2}:\d{2}(?:\.\d{1,3})?>)/);
    let cursorSec = lineStartSec;
    const timed = [];
    for (const part of parts) {
      const tm = part.match(/^<(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?>$/);
      if (tm) {
        const mins = Number(tm[1]) || 0;
        const secs = Number(tm[2]) || 0;
        const frac = tm[3] ? Number(tm[3].padEnd(3, '0')) / 1000 : 0;
        cursorSec = mins * 60 + secs + frac;
      } else {
        const chunkWords = part.trim().split(/\s+/).filter(Boolean);
        chunkWords.forEach((w) => {
          timed.push({ text: w, startSec: cursorSec });
        });
      }
    }
    if (timed.length > 0) {
      return {
        text: timed.map((w) => w.text).join(' '),
        words: timed,
        hasWordTimestamps: true,
      };
    }
  }

  const cleanText = rawBody.replace(/<\d{1,2}:\d{2}(?:\.\d{1,3})?>/g, '').trim();
  const tokens = cleanText.split(/\s+/).filter(Boolean);
  const weights = tokens.map((w) => Math.max(1.2, w.length + 0.7));
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
  let acc = 0;
  const words = tokens.map((w, idx) => {
    const startFrac = acc / totalWeight;
    acc += weights[idx];
    const endFrac = acc / totalWeight;
    return { text: w, startFrac, endFrac };
  });
  return { text: cleanText, words, hasWordTimestamps: false };
}

export function parseLrcLyrics(lrcText) {
  if (!lrcText) return [];
  const rows = [];
  const lineRe = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\](.*)/;
  for (const rawLine of String(lrcText).split(/\r?\n/)) {
    const m = rawLine.match(lineRe);
    if (!m) continue;
    const mins = Number(m[1]) || 0;
    const secs = Number(m[2]) || 0;
    const frac = m[3] ? Number(m[3].padEnd(3, '0')) / 1000 : 0;
    const timeSec = mins * 60 + secs + frac;
    const parsed = buildTimedWords(m[4], timeSec);
    if (parsed.text) {
      rows.push({ timeSec, ...parsed });
    }
  }
  return rows.sort((a, b) => a.timeSec - b.timeSec);
}

