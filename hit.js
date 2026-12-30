// Counts visits and link taps on domobjj.com: one number per day and source, nothing about the person.
// Adds to the table site_counts through count_hit(), which can only add. Seen on the "Link Clicks" page.
(() => {
  if (navigator.webdriver || location.hostname !== 'domobjj.com') return;
  const store = (s, k, v) => { try { return v === undefined ? s().getItem(k) : s().setItem(k, v); } catch { return null; } }; // private windows can refuse storage
  const ls = () => localStorage, ss = () => sessionStorage;
  const named = t => [['Instagram', /instagram|\big\b/], ['YouTube', /youtube|youtu\.be/], ['TikTok', /tiktok|musical_ly|bytedance/], ['Facebook', /facebook|\bfb/], ['DM', /^dm\b/], ['Email', /email|gumroad|mail\./], ['Google', /google/]].find(([, r]) => r.test(t.toLowerCase()))?.[0];
  const source = () => {
    const tag = new URLSearchParams(location.search).get('utm_source') || '';
    let host = ''; try { host = new URL(document.referrer).hostname; } catch {}
    const own = /(^|\.)domobjj\.com$/.test(host);
    // the apps open links in their own browser and often send no referrer, but they name themselves
    return named(tag) || (own ? store(ss, 'hit-source') : null) || (own ? null : named(host)) || named((navigator.userAgent.match(/Instagram|FBAN|FBAV|musical_ly|BytedanceWebview|TikTok/) || [''])[0]) || (host && !own ? 'Other site' : 'Direct');
  };
  const src = source(); store(ss, 'hit-source', src);
  const hit = what => {
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }), first = store(ls, 'hit ' + what) !== today;
    store(ls, 'hit ' + what, today);
    fetch('https://iwmzwgtgvrbfyfbekler.supabase.co/rest/v1/rpc/count_hit', { method: 'POST', keepalive: true, headers: { apikey: 'sb_publishable_ThrYdHVE8BRvHxLw3WUfeA_loTnkPi0', 'Content-Type': 'application/json' }, body: JSON.stringify({ what, source: src, first }) }).catch(() => {});
  };
  hit('visit ' + (location.pathname.split('/')[1].replace('index.html', '') || 'home'));
  for (const kind of ['click', 'auxclick']) addEventListener(kind, e => { const a = e.button < 2 && e.target.closest?.('a[data-hit]'); if (a) hit('click ' + a.dataset.hit); }, true);
})();
