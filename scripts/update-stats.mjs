// Refreshes stats.json with live follower counts. Run hourly by .github/workflows/update-stats.yml.
// Any count that can't be fetched keeps its last known value, so the site never shows a blank.
import { readFile, writeFile, appendFile } from 'node:fs/promises';

const FILE = 'stats.json';
const old = JSON.parse(await readFile(FILE, 'utf8'));
const next = { ...old };
const warn = (m) => console.log(`::warning::${m}`);

async function getJSON(url) {
  const r = await fetch(url);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j?.error?.message || `HTTP ${r.status}`);
  return j;
}

// Instagram: official Graph API. IG_TOKEN is a long-lived token from Dom's Meta app.
// With an Instagram Login token leave IG_USER_ID empty; with a Facebook Login token set IG_USER_ID.
const igToken = process.env.IG_TOKEN, igUser = process.env.IG_USER_ID;
if (igToken) {
  try {
    const url = igUser
      ? `https://graph.facebook.com/v21.0/${igUser}?fields=followers_count&access_token=${igToken}`
      : `https://graph.instagram.com/v21.0/me?fields=followers_count&access_token=${igToken}`;
    const j = await getJSON(url);
    if (Number.isFinite(j.followers_count)) next.instagram = j.followers_count;
  } catch (e) { warn(`Instagram count not updated: ${e.message}`); }

  // Instagram Login tokens last 60 days; refresh once a day so it keeps working.
  if (!igUser && new Date().getUTCHours() === 6) {
    try {
      const j = await getJSON(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${igToken}`);
      if (j.access_token && j.access_token !== igToken) {
        warn('Instagram gave a new token. Paste it into the IG_TOKEN secret, or counts will stop when the old one expires.');
        if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, 'Update the IG_TOKEN secret: Instagram issued a new token.\n');
        process.exitCode = 1; // makes GitHub email Dom; stats.json is still written below
      }
    } catch (e) { warn(`Instagram token refresh failed: ${e.message}`); }
  }
}

// YouTube: free Data API key (YT_API_KEY). One call costs 1 of 10,000 free daily units.
const ytKey = process.env.YT_API_KEY, ytHandle = process.env.YT_HANDLE || '@DomoBJJ';
if (ytKey) {
  try {
    const j = await getJSON(`https://www.googleapis.com/youtube/v3/channels?part=statistics&forHandle=${encodeURIComponent(ytHandle)}&key=${ytKey}`);
    const n = Number(j.items?.[0]?.statistics?.subscriberCount);
    if (Number.isFinite(n) && n > 0) next.youtube = n;
  } catch (e) { warn(`YouTube count not updated: ${e.message}`); }
}

// Facebook and TikTok: no free public API without extra app review, so they keep the last value.

const changed = ['instagram', 'youtube', 'facebook', 'tiktok'].some((k) => next[k] !== old[k]);
if (changed) {
  next.updated = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  await writeFile(FILE, JSON.stringify(next, null, 2) + '\n');
  console.log('stats.json updated', next);
} else console.log('No change');
