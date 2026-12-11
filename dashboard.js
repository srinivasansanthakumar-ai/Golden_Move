/* Golden Move — live admin dashboard (team activity).
   Every member plays on their own; the TEAM level is the lowest number of levels any member has completed.
   Reads Teams / Players / LevelLog / Live from the Apps Script backend every few seconds. */
{
  const $ = (id) => document.getElementById(id);
  const CFG = window.GM_CONFIG || {};
  const DEMO = /[?&]demo\b/.test(location.search) || !API.online();
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => (isFinite(+v) && v !== '' && v != null ? +v : 0);
  const key = (s) => String(s || '').trim().toLowerCase();
  const LV = LEVELS.filter((l) => !l.isDemo);
  const TIERS = [
    { name: 'Easy', ids: [1, 2, 3] }, { name: 'Medium', ids: [4, 5, 6, 7] }, { name: 'Hard', ids: [8, 9, 10, 11] },
    { name: 'Expert', ids: [12, 13] }, { name: 'Master', ids: [14, 15] },
  ];
  const tierOf = (id) => (TIERS.find((t) => t.ids.includes(id)) || { name: 'Tutorial' }).name;
  const target = (id) => { const l = LEVELS.find((x) => x.id === id); return l.target || Math.round(30 + l.par * 8); };
  const parOf = (id) => LEVELS.find((x) => x.id === id).par;
  const mmss = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + 'h ' : '') + (h || m ? m + 'm ' : '') + x + 's'; };
  const pct = (x) => Math.round(x * 100) + '%';
  const tfmt = (d) => (d ? new Date(d).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—');
  const ago = (d, now) => { if (!d) return 'never'; const s = Math.max(0, Math.round((now - new Date(d)) / 1000)); return s < 60 ? s + 's ago' : s < 3600 ? Math.round(s / 60) + 'm ago' : Math.round(s / 3600) + 'h ago'; };
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const isSkip = (r) => String(r.Skipped).toUpperCase() === 'TRUE';
  const names = (arr) => arr.length <= 1 ? arr.join('') : arr.slice(0, -1).join(', ') + ' and ' + arr[arr.length - 1];

  // ── auth ──────────────────────────────────────────────────────
  const sess = API.session.get();
  if (!DEMO && (!sess || sess.role !== 'admin')) { location.replace('index.html'); }
  $('logout').addEventListener('click', () => { if (sess && sess.token) API.call('logout', { token: sess.token }).catch(() => {}); API.session.clear(); location.href = 'index.html'; });
  $('to-game').addEventListener('click', () => API.session.handoff());
  if (DEMO) { $('demo-flag').style.display = 'block'; }

  // ── state & routing (#Team  or  #Team~Member) ──────────────────
  let data = null, filter = 'all', query = '', timer = null, lastOk = 0, route = { team: null, member: null };
  const readRoute = () => { const h = location.hash.slice(1); const [t, m] = h.split('~').map((x) => x && decodeURIComponent(x)); route = { team: t || null, member: m || null }; };
  const go = (team, member) => { location.hash = team ? encodeURIComponent(team) + (member ? '~' + encodeURIComponent(member) : '') : ''; };
  readRoute();
  window.addEventListener('hashchange', () => { readRoute(); render(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  $('q').addEventListener('input', (e) => { query = e.target.value.toLowerCase(); renderList(); });
  $('filters').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.f; [...$('filters').children].forEach((x) => x.classList.toggle('on', x === b)); renderList(); });
  $('every').addEventListener('change', schedule);
  try { const v = localStorage.getItem('gm-dash-every'); if (v != null) $('every').value = v; } catch (e) {}
  if (CFG.DASHBOARD_MS && !localStorage.getItem('gm-dash-every')) {
    const v = String(CFG.DASHBOARD_MS);
    if (![...$('every').options].some((o) => o.value === v)) $('every').insertAdjacentHTML('afterbegin', `<option value="${+v}">${Math.round(+v / 1000)} s</option>`);
    $('every').value = v;
  }
  if (!$('every').value) $('every').value = '5000';

  function schedule() {
    clearInterval(timer);
    const ms = +$('every').value;
    try { localStorage.setItem('gm-dash-every', String(ms)); } catch (e) {}
    if (ms > 0) timer = setInterval(load, ms);
  }
  async function load() {
    try {
      const d = DEMO ? demoData() : await API.call('dashboard', { token: sess.token });
      if (!d.players) throw Object.assign(new Error('The Google Sheet backend is still the old version. Paste the new Code.gs into Apps Script and deploy a new version.'), { code: 'OLD' });
      data = d; lastOk = Date.now(); $('err').style.display = 'none';
      $('pulse').className = 'pulse';
      $('updated').textContent = 'Updated ' + new Date().toLocaleTimeString();
      render();
    } catch (err) {
      if (err.code === 'AUTH') { API.session.clear(); location.replace('index.html'); return; }
      $('pulse').className = 'pulse down';
      $('err').style.display = 'block';
      $('err').textContent = 'Could not refresh: ' + err.message + (data ? ' Showing the last data received.' : '');
    }
  }
  setInterval(() => { if (lastOk && Date.now() - lastOk > 30000) $('pulse').className = 'pulse stale'; }, 5000);

  // ── analytics: one player ─────────────────────────────────────
  function analysePlayer(p, now, liveBy) {
    const k = key(p.PlayerName);
    const rows = (data.log || []).filter((r) => key(r.PlayerName) === k && num(r.Level) > 0)
      .sort((a, b) => new Date(a.FinishedAt || a.Timestamp) - new Date(b.FinishedAt || b.Timestamp));
    const tut = (data.log || []).find((r) => key(r.PlayerName) === k && num(r.Level) === 0);
    const first = {}; rows.forEach((r) => { const L = num(r.Level); if (!first[L] || (isSkip(first[L]) && !isSkip(r))) first[L] = r; });
    const lv = LV.map((l) => {
      const r = first[l.id]; if (!r) return { id: l.id, done: false };
      const sk = isSkip(r);
      return { id: l.id, done: true, skipped: sk, moves: num(r.Moves), par: l.par, extra: sk ? 0 : Math.max(0, num(r.Moves) - l.par),
        time: num(r.TimeSec), target: num(r.TargetSec) || target(l.id), first: num(r.FirstMoveSec), undos: num(r.Undos), resets: num(r.Resets),
        stars: num(r.Stars), rev: num(r.Reversals), at: r.FinishedAt || r.Timestamp, started: r.StartedAt };
    });
    const done = lv.filter((x) => x.done), cleared = done.filter((x) => !x.skipped), skipped = done.filter((x) => x.skipped);
    const live = liveBy[k];
    const isLive = !!(live && String(live.Status) !== 'offline' && (now - new Date(live.UpdatedAt)) < 30000);
    const time = done.reduce((a, x) => a + x.time, 0);
    const tgt = cleared.reduce((a, x) => a + x.target, 0), ctime = cleared.reduce((a, x) => a + x.time, 0);
    const moves = cleared.reduce((a, x) => a + x.moves, 0), pars = cleared.reduce((a, x) => a + x.par, 0);
    const lastDone = done.length ? done.reduce((a, x) => (new Date(x.at) > new Date(a.at) ? x : a)) : null;
    const reached = done.length ? Math.max(...done.map((x) => x.id)) : 0;
    const P = {
      name: String(p.PlayerName), k, team: String(p.TeamName), lv, done, cleared, skipped, time, ctime, tgt,
      eff: moves ? pars / moves : 0, plan: ctime ? cleared.reduce((a, x) => a + x.first, 0) / ctime : 0,
      revRate: moves ? cleared.reduce((a, x) => a + x.rev, 0) / moves : 0, undos: done.reduce((a, x) => a + x.undos, 0),
      resets: num(p.ResetsUsed), skips: num(p.SkipsUsed), stars: cleared.reduce((a, x) => a + x.stars, 0) + skipped.length,
      live, isLive, loggedIn: !!p.LastLogin, lastSeen: (live && live.UpdatedAt) || p.LastSeen || p.LastLogin,
      startedAt: (tut && tut.StartedAt) || (rows[0] && rows[0].StartedAt) || p.LastLogin,
      lastDoneAt: lastDone && lastDone.at, current: Math.min(15, isLive ? Math.max(1, num(live.Level)) : reached + 1), finishedAll: done.length === LV.length,
    };
    P.tiers = TIERS.map((T) => {
      const c = lv.filter((x) => T.ids.includes(x.id) && x.done && !x.skipped);
      const mv = c.reduce((a, x) => a + x.moves, 0);
      return { name: T.name, total: T.ids.length, cleared: c.length, time: c.reduce((a, x) => a + x.time, 0), target: c.reduce((a, x) => a + x.target, 0),
        extra: c.reduce((a, x) => a + x.extra, 0), eff: mv ? c.reduce((a, x) => a + x.par, 0) / mv : 0 };
    });
    P.profile = profile(P);
    return P;
  }
  function profile(t) {
    if (!t.cleared.length) return { ico: '🧭', name: 'Getting started', text: 'Not enough finished levels yet to read a strategy.' };
    const fast = t.ctime <= t.tgt;
    if (t.eff >= 0.8 && t.plan >= 0.18) return { ico: '🧠', name: 'Planner', text: `Thinks before moving: about ${pct(t.plan)} of each level is spent before the first move, and moves are ${pct(t.eff)} as efficient as the best solution.` };
    if (t.eff >= 0.75 && fast) return { ico: '⚡', name: 'Sprinter', text: `Fast and accurate: finishes within target time with ${pct(t.eff)} move efficiency.` };
    if (t.eff < 0.6 && t.plan < 0.1) return { ico: '🎲', name: 'Trial & error', text: `Starts moving almost at once (${pct(t.plan)} planning) and corrects as they go; ${pct(t.revRate)} of moves undo an earlier direction.` };
    if (t.revRate > 0.2 || t.undos > t.cleared.length * 1.5) return { ico: '🔁', name: 'Explorer', text: `Tries options on the board and backs out of them often (${pct(t.revRate)} reversals, ${t.undos} undos).` };
    return { ico: '⚖️', name: 'Balanced', text: `Mixes planning (${pct(t.plan)} of the time before first move) with hands-on trying; efficiency ${pct(t.eff)}.` };
  }

  // ── analytics: teams (team level = minimum completed by any member) ──
  function analyse() {
    const now = new Date(data.serverTime || Date.now());
    const liveBy = {}; (data.live || []).forEach((r) => { liveBy[key(r.PlayerName)] = r; });
    const players = (data.players || []).map((p) => analysePlayer(p, now, liveBy));
    const teams = (data.teams || []).map((t) => {
      const mem = players.filter((p) => key(p.team) === key(t.TeamName));
      const counts = mem.map((m) => m.cleared.length);
      const level = counts.length ? Math.min(...counts) : 0, best = counts.length ? Math.max(...counts) : 0;
      const lowest = mem.filter((m) => m.cleared.length === level), top = mem.filter((m) => m.cleared.length === best);
      const teamTime = mem.length ? Math.max(...mem.map((m) => m.time)) : 0;
      return { name: String(t.TeamName), k: key(t.TeamName), size: num(t.MembersCount) || mem.length, members: mem, registered: t.RegisteredAt,
        level, best, gap: best - level, lowest, top, live: mem.filter((m) => m.isLive).length, teamTime,
        eff: avg(mem.filter((m) => m.eff).map((m) => m.eff)), stars: mem.reduce((a, m) => a + m.stars, 0),
        skips: mem.reduce((a, m) => a + m.skips, 0), resets: mem.reduce((a, m) => a + m.resets, 0),
        notStarted: mem.filter((m) => !m.loggedIn), allDone: mem.length && level === LV.length,
        lastSeen: mem.map((m) => m.lastSeen).filter(Boolean).map((d) => new Date(d)).sort((a, b) => a - b).pop(),
        avgDone: avg(counts) };
    });
    teams.sort((a, b) => b.level - a.level || b.avgDone - a.avgDone || a.teamTime - b.teamTime);
    teams.forEach((t, i) => { t.rank = i + 1; });
    return { now, teams, players };
  }
  function levelStats(players) {
    return LV.map((l) => {
      const xs = players.map((p) => p.lv[l.id - 1]).filter((x) => x.done);
      const c = xs.filter((x) => !x.skipped);
      return { id: l.id, title: l.title, par: l.par, target: target(l.id), reached: xs.length, cleared: c.length, skipped: xs.length - c.length,
        time: avg(c.map((x) => x.time)), extra: avg(c.map((x) => x.extra)), first: avg(c.map((x) => x.first)) };
    });
  }

  // ── teamwork moments: someone struggled on a level a teammate had already solved well ──
  function helpMoments(T) {
    const out = [];
    LV.forEach((l) => {
      const solvedWell = T.members.map((m) => ({ m, x: m.lv[l.id - 1] })).filter((o) => o.x.done && !o.x.skipped && o.x.time <= o.x.target * 1.1);
      T.members.forEach((m) => {
        const x = m.lv[l.id - 1];
        if (!x.done) return;
        const hard = x.skipped || x.time > x.target * 1.5 || x.extra > Math.max(2, x.par * 0.5) || x.undos >= 3 || x.resets > 0;
        if (!hard) return;
        const helpers = solvedWell.filter((o) => o.m !== m && new Date(o.x.at) < new Date(x.at));
        out.push({ level: l.id, m, x, helpers });
      });
    });
    return out;
  }
  function teamDebrief(T) {
    const pts = [], help = [], ask = [], soft = [];
    if (!T.members.length) return { pts: ['No members found for this team.'], help, ask, soft };
    if (T.members.every((m) => !m.done.length)) {
      pts.push(T.notStarted.length ? `Waiting for ${names(T.notStarted.map((m) => esc(m.name)))} to log in.` : 'No levels finished yet. Check back after the first few levels.');
      return { pts, help, ask, soft };
    }
    const lowNames = names(T.lowest.map((m) => esc(m.name)));
    pts.push(`Team level is <b>${T.level}/15</b> because ${lowNames} ${T.lowest.length > 1 ? 'have' : 'has'} completed ${T.level}.${T.members.length > 1 ? ` The best member, ${names(T.top.map((m) => esc(m.name)))}, has completed ${T.best}${T.gap ? `, a gap of ${T.gap} level${T.gap > 1 ? 's' : ''}` : ''}.` : ''}`);
    if (!T.allDone) {
      const stuck = T.level + 1;
      const on = T.lowest.map((m) => {
        const x = m.lv[stuck - 1];
        const t = m.isLive && num(m.live.Level) === stuck ? ` (${mmss(num(m.live.ElapsedSec))} on it now)` : !m.loggedIn ? ' (not logged in yet)' : m.lastDoneAt ? ` (last finished a level ${ago(m.lastDoneAt, A.now)})` : '';
        return `${esc(m.name)}${x.skipped ? ' skipped it' : ''}${t}`;
      });
      const solvers = T.members.filter((m) => m.lv[stuck - 1].done && !m.lv[stuck - 1].skipped);
      pts.push(`Where the team is stuck: <b>Level ${stuck}</b> (${tierOf(stuck)}). ${on.join('; ')}.${solvers.length ? ` ${names(solvers.map((m) => esc(m.name)))} already solved it and can guide them.` : T.members.length > 1 ? ' Nobody in the team has solved it yet: this is a level to work out together.' : ''}`);
    } else pts.push('Every member finished all 15 levels: the whole team made it.');
    if (T.gap >= 3 && T.members.length > 1) pts.push(`${names(T.top.map((m) => esc(m.name)))} raced ${T.gap} levels ahead while ${lowNames} ${T.lowest.length > 1 ? 'were' : 'was'} still behind. The team only scores what its last member completes, so pausing to help pays more than finishing alone.`);
    else if (T.members.length > 1 && T.gap <= 1 && T.level >= 3) pts.push('The team moved together: members stayed within one level of each other. That is what good collaboration looks like here.');
    const hm = helpMoments(T);
    hm.filter((o) => o.helpers.length).slice(0, 4).forEach((o) => {
      const h = o.helpers.slice().sort((a, b) => a.x.time - b.x.time)[0];
      help.push(`<b>L${o.level}</b>: ${esc(o.m.name)} ${o.x.skipped ? 'skipped it' : `took ${mmss(o.x.time)} (target ${mmss(o.x.target)}, ${o.x.moves} moves for par ${o.x.par}${o.x.undos ? `, ${o.x.undos} undos` : ''})`}. ${esc(h.m.name)} had already solved it in ${mmss(h.x.time)} with ${h.x.moves} moves, so <b>${esc(h.m.name)} could have helped</b> and <b>${esc(o.m.name)} could have asked</b>.`);
    });
    if (!help.length && hm.length && T.members.length > 1) help.push(`Some members struggled (${names([...new Set(hm.map((o) => 'L' + o.level))].slice(0, 5))}), but no teammate had solved those levels quickly before them. Those were the levels to solve together, talking through the moves.`);
    T.members.forEach((m) => {
      const struggles = hm.filter((o) => o.m === m);
      if (m.skips || struggles.length >= 2 || m.undos >= 6) ask.push(`<b>${esc(m.name)}</b>: ${struggles.length} tough level${struggles.length === 1 ? '' : 's'}${m.skips ? `, ${m.skips} skip${m.skips > 1 ? 's' : ''}` : ''}${m.undos ? `, ${m.undos} undos` : ''}. Should ask for help earlier: a 30-second hint from a teammate beats 3 minutes of trial and error.`);
    });
    const hasHelpGap = hm.some((o) => o.helpers.length);
    if (hasHelpGap || T.gap >= 3) soft.push('Helping: when you finish a level, look at your teammates before starting the next one. Explain the idea ("move the gold counter up first"), not every move.');
    if (ask.length) soft.push('Asking for help: agree a team rule: if you are stuck for more than 2 minutes, say so out loud. Asking early is a strength, not a weakness.');
    if (T.members.length > 1) soft.push('Shared strategy: agree on one way to read the board (work backwards from the EXIT: "what blocks the boy, and what blocks that?") so anyone can coach anyone.');
    if (T.gap <= 1 && !hasHelpGap) soft.push('Keep the rhythm: the team moved together. Next challenge: do it faster, with fewer extra moves on the Hard levels.');
    return { pts, help, ask, soft: soft.slice(0, 3) };
  }
  function overallDebrief(teams, ls) {
    const pts = [], soft = [];
    const playing = teams.filter((t) => t.members.some((m) => m.done.length));
    if (!playing.length) return { pts: ['Waiting for members to finish their first levels.'], soft: [] };
    const stuckCount = {};
    playing.filter((t) => !t.allDone).forEach((t) => { const L = t.level + 1; stuckCount[L] = (stuckCount[L] || 0) + 1; });
    const sc = Object.entries(stuckCount).sort((a, b) => b[1] - a[1]);
    if (sc.length) pts.push('Where teams are stuck right now: ' + sc.slice(0, 3).map(([L, n]) => `Level ${L} (${n} team${n > 1 ? 's' : ''})`).join(', ') + '.');
    const hard = ls.filter((l) => l.cleared || l.skipped).map((l) => ({ l, r: (l.cleared ? l.time / l.target + l.extra / l.par : 0) + l.skipped })).filter((o) => o.r > 1.2).sort((a, b) => b.r - a.r).slice(0, 3);
    if (hard.length) pts.push('Hardest levels for individuals: ' + hard.map((o) => `L${o.l.id} ${esc(o.l.title)}${o.l.cleared ? ` (avg ${mmss(o.l.time)} vs ${mmss(o.l.target)} target)` : ''}${o.l.skipped ? `, ${o.l.skipped} skipped` : ''}`).join('; ') + '.');
    const multi = playing.filter((t) => t.members.length > 1);
    if (multi.length) {
      const g = avg(multi.map((t) => t.gap));
      const together = multi.filter((t) => t.gap <= 1).map((t) => esc(t.name)), apart = multi.filter((t) => t.gap >= 3).map((t) => esc(t.name));
      pts.push(`Average gap between a team's best and last member: ${g.toFixed(1)} levels.${together.length ? ` Moving together: ${names(together)}.` : ''}${apart.length ? ` Spread out: ${names(apart)}, where leaders ran ahead instead of helping.` : ''}`);
      if (g >= 2) soft.push('Across teams, fast members kept going alone. Remind everyone: the team score is its slowest member, so coaching a teammate is the fastest way up.');
    }
    const helpMissed = teams.reduce((a, t) => a + helpMoments(t).filter((o) => o.helpers.length).length, 0);
    if (helpMissed) pts.push(`${helpMissed} time${helpMissed > 1 ? 's' : ''}, a member struggled on a level that a teammate had already solved quickly. Each one was a missed chance to help, or to ask.`);
    const bySize = {};
    playing.forEach((t) => { (bySize[t.members.length] = bySize[t.members.length] || []).push(t); });
    const sizes = Object.keys(bySize).map(Number).sort((a, b) => a - b);
    if (sizes.length > 1) pts.push('Team size: ' + sizes.map((n) => `${n}-member teams reached team level ${avg(bySize[n].map((t) => t.level)).toFixed(1)} on average (gap ${avg(bySize[n].map((t) => t.gap)).toFixed(1)})`).join('; ') + '. Bigger teams have more people who can help, and more people who can fall behind.');
    const best = teams[0];
    if (best && best.level) pts.push(`Leading team: ${esc(best.name)}. Every member completed at least ${best.level} levels.`);
    soft.push('Ask early: the members who skipped or took longest rarely asked a teammate first. Make "I\'m stuck on Level X" a normal thing to say.');
    soft.push('Explain, don\'t take over: the best helpers describe the idea and let the stuck member make the moves, so they learn for the next level.');
    return { pts, soft: soft.slice(0, 3) };
  }
  const BRIEFING = [
    'Goal: every member guides the boy with the jewellery trolley to the EXIT by sliding counters out of the way. 15 levels: Easy (1–3), Medium (4–7), Hard (8–11), Expert (12–13), Master (14–15).',
    'Each member logs in with their own name and password 1234, and plays on their own phone or laptop.',
    '<b>Team score = the lowest number of levels any member has completed.</b> If one member finishes 14 levels and another only 11, the team is at 11.',
    'So finishing alone does not win. When you are ahead, help a teammate. When you are stuck, ask. You can talk and point, but each person makes their own moves.',
    'Counters slide only along their length, purple chairs move in all four directions, and marble pillars never move. One drag = one move. PAR is the fewest moves possible.',
    'Each member has 3 undos per level, plus 2 resets and 2 skips for the whole game. Everything is recorded live and reviewed in the debrief.',
  ];

  // ── rendering ─────────────────────────────────────────────────
  let A = null;
  function render() { if (!data || !data.players) return; A = analyse(); renderKpis(); renderList(); renderMain(); }
  function renderKpis() {
    const ts = A.teams, ps = A.players;
    const played = ps.filter((p) => p.cleared.length);
    const multi = ts.filter((t) => t.members.length > 1 && t.members.some((m) => m.done.length));
    const k = [
      ['Teams', ts.length, `${ps.length} members`],
      ['Members live now', ps.filter((p) => p.isLive).length, `${ps.filter((p) => !p.loggedIn).length} not logged in yet`],
      ['Best team level', ts.length ? Math.max(0, ...ts.map((t) => t.level)) : 0, `${ts.filter((t) => t.allDone).length} team(s) fully finished`],
      ['Average team level', ts.length ? avg(ts.map((t) => t.level)).toFixed(1) : '—', 'lowest member in each team'],
      ['Avg gap in a team', multi.length ? avg(multi.map((t) => t.gap)).toFixed(1) : '—', 'best minus last member'],
      ['Move efficiency', played.length ? pct(avg(played.map((p) => p.eff))) : '—', 'PAR ÷ moves used'],
    ];
    $('kpis').innerHTML = k.map(([a, b, c]) => `<div class="kpi"><small>${a}</small><b>${b}</b><span>${c}</span></div>`).join('');
  }
  function renderList() {
    if (!A) return;
    let ts = A.teams.filter((t) => t.name.toLowerCase().includes(query) || t.members.some((m) => m.name.toLowerCase().includes(query)));
    if (filter === 'live') ts = ts.filter((t) => t.live);
    if (filter === 'done') ts = ts.filter((t) => t.allDone);
    $('team-list').innerHTML = ts.length ? ts.map((t) => {
      const st = t.live ? `<span class="st live">● ${t.live} live</span>` : t.allDone ? '<span class="st done">Finished</span>' : `<span class="st">${ago(t.lastSeen, A.now)}</span>`;
      const pips = t.members.map((m) => `<span class="pip${m.isLive ? ' on' : ''}${t.members.length > 1 && m.cleared.length === t.level ? ' low' : ''}">${esc(m.name)} ${m.cleared.length}</span>`).join('');
      return `<button class="tm${route.team && key(route.team) === t.k ? ' sel' : ''}" data-k="${esc(t.name)}"><b>#${t.rank} ${esc(t.name)}</b>${st}
        <small>Team level <b class="tl">${t.level}</b>/15 · ${t.members.length} member${t.members.length === 1 ? '' : 's'}${t.members.length > 1 ? ` · best ${t.best}` : ''}</small>
        <div class="bar dual"><i class="best" style="width:${(t.best / 15) * 100}%"></i><i style="width:${(t.level / 15) * 100}%"></i></div><div class="pips">${pips}</div></button>`;
    }).join('') : `<div class="empty">${A.teams.length ? 'No team matches.' : 'No teams yet. Teams appear here as soon as they register.'}</div>`;
    $('team-list').querySelectorAll('.tm').forEach((b) => b.addEventListener('click', () => go(b.dataset.k)));
  }
  function bars(rows) {
    const max = Math.max(1, ...rows.map((r) => Math.max(r.time || 0, r.target || 0)));
    return rows.map((r) => {
      const cls = r.skipped ? 'skip' : !r.time ? '' : r.time <= r.target ? 'ok' : r.time <= r.target * 1.5 ? 'over' : 'way';
      const w = r.skipped ? 100 : ((r.time || 0) / max) * 100;
      return `<div class="lvrow"><span class="lbl">${r.label}</span><div class="track">${r.time || r.skipped ? `<i class="${cls}" style="width:${w}%"></i>` : ''}<em style="left:${(r.target / max) * 100}%"></em></div><span class="v">${r.skipped ? 'skipped' : r.time ? mmss(r.time) : '—'}</span></div>`;
    }).join('') + `<div class="legend"><span><i style="background:#4ade80"></i>within target</span><span><i style="background:#fbbf24"></i>up to 1.5× target</span><span><i style="background:#fb7185"></i>over 1.5×</span><span><i style="background:#fff;width:2px;height:12px"></i>target time</span></div>`;
  }
  const list = (arr, cls = '') => arr.length ? `<ol class="points ${cls}">${arr.map((p, i) => `<li data-i="${i + 1}">${p}</li>`).join('')}</ol>` : '<div class="empty">Nothing yet.</div>';

  function renderMain() {
    const T = route.team && A.teams.find((x) => x.k === key(route.team));
    const M = T && route.member && T.members.find((m) => m.k === key(route.member));
    $('main').innerHTML = M ? memberView(T, M) : T ? teamView(T) : overview();
    $('main').querySelectorAll('[data-go]').forEach((el) => el.addEventListener('click', () => { const [t, m] = el.dataset.go.split('~'); go(t, m); }));
  }
  function overview() {
    const ls = levelStats(A.players), od = overallDebrief(A.teams, ls);
    const lb = A.teams.map((t) => `<tr class="click" data-go="${esc(t.name)}"><td>${t.rank}</td><td><b>${esc(t.name)}</b> ${t.live ? `<span class="chip live">${t.live} live</span>` : ''}</td><td class="n">${t.members.length}</td><td class="n"><b class="tl">${t.level}</b></td><td class="n">${t.members.length > 1 ? t.best : '—'}</td><td class="n ${t.gap >= 3 ? 'warn' : ''}">${t.members.length > 1 ? t.gap : '—'}</td><td>${t.members.map((m) => `${esc(m.name)} <b>${m.cleared.length}</b>`).join(' · ')}</td></tr>`).join('');
    const sizes = {}; A.teams.forEach((t) => { (sizes[t.members.length] = sizes[t.members.length] || []).push(t); });
    const sizeCards = Object.keys(sizes).map(Number).sort((a, b) => a - b).map((n) => {
      const ts = sizes[n], cl = ts.flatMap((t) => t.members).flatMap((m) => m.cleared);
      return `<div class="tile"><small>${n}-member teams (${ts.length})</small><b>${avg(ts.map((t) => t.level)).toFixed(1)}</b><span>avg team level · gap ${avg(ts.map((t) => t.gap)).toFixed(1)} · ${cl.length ? mmss(avg(cl.map((x) => x.time))) : '—'} per level</span></div>`;
    }).join('');
    return `
      <div class="card"><div class="card-h"><h2>Team leaderboard</h2><span class="meta">Team level = lowest member · click a team</span></div>
        <div class="scroll">${A.teams.length ? `<table><thead><tr><th>#</th><th>Team</th><th class="n">Members</th><th class="n">Team level</th><th class="n">Best member</th><th class="n">Gap</th><th>Members (levels completed)</th></tr></thead><tbody>${lb}</tbody></table>` : '<div class="empty">No teams yet.</div>'}</div></div>
      <div class="grid2">
        <div class="card"><h2>Debrief: all teams</h2>${list(od.pts)}<h3 style="margin-top:14px">Teamwork skills to build</h3>${list(od.soft, 'soft')}</div>
        <div class="card"><h2>Briefing points</h2><p class="meta">Read out before the game starts</p>${list(BRIEFING)}</div>
      </div>
      <div class="grid2">
        <div class="card"><h2>Where members struggle</h2><p class="meta">Average time per level across all members vs target</p>${bars(ls.map((l) => ({ label: 'L' + l.id, time: l.time, target: l.target })))}
          <div class="scroll" style="margin-top:10px"><table><thead><tr><th>Level</th><th class="n">Reached</th><th class="n">Solved</th><th class="n">Skipped</th><th class="n">Avg extra moves</th></tr></thead><tbody>
          ${ls.map((l) => `<tr><td>L${l.id} ${esc(l.title)}</td><td class="n">${l.reached}</td><td class="n">${l.cleared}</td><td class="n ${l.skipped ? 'bad' : ''}">${l.skipped}</td><td class="n ${l.extra > l.par * 0.5 ? 'warn' : ''}">${l.cleared ? '+' + l.extra.toFixed(1) : '—'}</td></tr>`).join('')}</tbody></table></div></div>
        <div class="card"><h2>Team size comparison</h2><p class="meta">Do bigger teams keep everyone moving?</p><div class="size-cards">${sizeCards || '<div class="empty">No data yet.</div>'}</div></div>
      </div>`;
  }
  function teamView(T) {
    const db = teamDebrief(T);
    const tiles = [
      ['Team level', `${T.level}/15`, `rank #${T.rank} of ${A.teams.length}`], ['Best member', T.members.length > 1 ? T.best : '—', names(T.top.map((m) => esc(m.name)))],
      ['Gap', T.members.length > 1 ? T.gap : '—', 'best minus last member'], ['Live now', `${T.live}/${T.members.length}`, 'members playing'],
      ['Team time', mmss(T.teamTime), 'longest member total'], ['Efficiency', T.eff ? pct(T.eff) : '—', 'members average'],
      ['Stars', T.stars, `of ${T.members.length * 45}`], ['Skips · resets', `${T.skips} · ${T.resets}`, 'used by members'],
    ];
    const memRows = T.members.slice().sort((a, b) => b.cleared.length - a.cleared.length).map((m) => {
      const st = !m.loggedIn ? '<span class="chip">not logged in</span>' : m.isLive ? `<span class="chip live">● L${num(m.live.Level)} · ${num(m.live.Moves)} moves · ${mmss(num(m.live.ElapsedSec))}</span>` : m.finishedAll ? '<span class="chip gold">finished</span>' : `<span class="chip">${ago(m.lastSeen, A.now)}</span>`;
      const low = T.members.length > 1 && m.cleared.length === T.level;
      return `<tr class="click" data-go="${esc(T.name)}~${esc(m.name)}"><td><b>${esc(m.name)}</b> ${low ? '<span class="chip warnc">sets team level</span>' : ''}</td><td>${st}</td>
        <td class="n"><b class="tl">${m.cleared.length}</b></td><td class="n">${m.skipped.length || ''}</td><td class="n">${m.finishedAll ? '—' : 'L' + m.current}</td><td class="n">${m.stars}</td><td class="n">${mmss(m.time)}</td><td class="n">${m.cleared.length ? pct(m.eff) : '—'}</td><td>${m.profile.ico} ${m.profile.name}</td>
        <td style="min-width:120px"><div class="bar"><i style="width:${(m.cleared.length / 15) * 100}%"></i></div></td></tr>`;
    }).join('');
    const head = T.members.map((m) => `<th class="n">${esc(m.name)}</th>`).join('');
    const grid = LV.map((l) => {
      const cells = T.members.map((m) => {
        const x = m.lv[l.id - 1];
        if (!x.done) return `<td class="n meta">${m.isLive && num(m.live.Level) === l.id ? '<span class="good">playing</span>' : '·'}</td>`;
        if (x.skipped) return '<td class="n bad">skipped</td>';
        const c = x.time <= x.target ? 'good' : x.time <= x.target * 1.5 ? 'warn' : 'bad';
        return `<td class="n ${c}">${mmss(x.time)}<small class="meta"> · ${x.moves} moves</small></td>`;
      }).join('');
      return `<tr${l.id === T.level ? ' class="teamline"' : ''}><td>L${l.id} <small class="meta">${tierOf(l.id)} · par ${l.par}</small></td>${cells}</tr>`;
    }).join('');
    return `
      <div class="card">
        <button class="back" data-go="">← All teams</button>
        <div class="head"><div><h2>${esc(T.name)}</h2><div class="meta">${T.members.length} member${T.members.length === 1 ? '' : 's'} · registered ${tfmt(T.registered)}</div></div>
          <div>${T.live ? `<span class="chip live">● ${T.live} member${T.live > 1 ? 's' : ''} live</span>` : ''}${T.allDone ? '<span class="chip gold">Whole team finished</span>' : ''}</div></div>
        <div class="tiles">${tiles.map(([a, b, c]) => `<div class="tile"><small>${a}</small><b>${b}</b><span>${c}</span></div>`).join('')}</div>
      </div>
      <div class="card"><h2>Members</h2><p class="meta">Click a member for their full report. The member with the fewest levels sets the team level.</p>
        <div class="scroll"><table><thead><tr><th>Member</th><th>Status</th><th class="n">Completed</th><th class="n">Skipped</th><th class="n">Now on</th><th class="n">Stars</th><th class="n">Time</th><th class="n">Efficiency</th><th>Strategy</th><th>Progress</th></tr></thead><tbody>${memRows}</tbody></table></div></div>
      <div class="grid2">
        <div class="card"><h2>Teamwork debrief</h2>${list(db.pts)}
          ${db.help.length ? `<h3 style="margin-top:14px">Who could have helped whom</h3>${list(db.help, 'warnl')}` : ''}
          ${db.ask.length ? `<h3 style="margin-top:14px">Who should have asked for help</h3>${list(db.ask)}` : ''}</div>
        <div class="card"><h2>Teamwork skills to improve</h2>${list(db.soft, 'soft')}
          <h3 style="margin-top:14px">Briefing reminder</h3>${list(BRIEFING.slice(2, 4))}</div>
      </div>
      <div class="card"><h2>Level by member</h2><p class="meta">Time and moves per member. Green = within target, amber = up to 1.5×, red = slower. The gold line marks the team level.</p>
        <div class="scroll"><table class="matrix"><thead><tr><th>Level</th>${head}</tr></thead><tbody>${grid}</tbody></table></div></div>`;
  }
  function memberView(T, m) {
    const slow = m.cleared.slice().sort((a, b) => b.time - a.time)[0];
    const tiles = [
      ['Completed', `${m.cleared.length}/15`, `${m.skipped.length} skipped`],
      ['Team level', T.level, T.members.length > 1 && m.cleared.length === T.level ? 'this member sets it' : `${m.cleared.length - T.level} ahead of the team`],
      ['Stars', m.stars, 'of 45'], ['Total time', mmss(m.time), m.tgt ? `target ${mmss(m.tgt)}` : '—'],
      ['Move efficiency', m.cleared.length ? pct(m.eff) : '—', 'PAR ÷ moves'], ['Planning time', m.cleared.length ? pct(m.plan) : '—', 'before first move'],
      ['Longest level', slow ? 'L' + slow.id : '—', slow ? mmss(slow.time) : ''], ['Undo · reset · skip', `${m.undos} · ${m.resets} · ${m.skips}`, 'used'],
    ];
    const rows = m.lv.map((x) => {
      if (!x.done) return `<tr><td>L${x.id}</td><td>${tierOf(x.id)}</td><td colspan="9" class="meta">${m.isLive && num(m.live.Level) === x.id ? 'Playing now' : 'Not reached'}</td></tr>`;
      const tc = x.skipped ? '' : x.time <= x.target ? 'good' : x.time <= x.target * 1.5 ? 'warn' : 'bad';
      return `<tr><td>L${x.id}</td><td>${tierOf(x.id)}</td><td class="n">${x.skipped ? '<span class="bad">skipped</span>' : x.moves}</td><td class="n">${x.par}</td><td class="n ${x.extra ? 'warn' : 'good'}">${x.skipped ? '—' : '+' + x.extra}</td><td class="n ${tc}">${mmss(x.time)}</td><td class="n">${mmss(x.target)}</td><td class="n">${x.skipped ? '—' : mmss(x.first)}</td><td class="n">${x.undos}</td><td class="n">${'★'.repeat(x.stars)}</td><td>${tfmt(x.at)}</td></tr>`;
    }).join('');
    const tierRows = m.tiers.map((t) => `<div class="tier"><b>${t.name}</b><div class="track">${t.time ? `<i class="${t.time <= t.target ? 'ok' : t.time <= t.target * 1.5 ? 'over' : 'way'}" style="width:${Math.min(100, (t.time / Math.max(t.time, t.target, 1)) * 100)}%"></i><em style="left:${Math.min(100, (t.target / Math.max(t.time, t.target, 1)) * 100)}%"></em>` : ''}</div><span class="v">${t.cleared}/${t.total} · ${t.time ? mmss(t.time) : '—'}</span></div>`).join('');
    const hm = helpMoments(T).filter((o) => o.m === m || o.helpers.some((h) => h.m === m));
    const notes = hm.slice(0, 5).map((o) => o.m === m
      ? `L${o.level}: struggled (${o.x.skipped ? 'skipped' : mmss(o.x.time) + ' vs ' + mmss(o.x.target) + ' target'})${o.helpers.length ? `; ${names(o.helpers.map((h) => esc(h.m.name)))} had already solved it and could have helped` : ''}.`
      : `L${o.level}: had solved it quickly and could have helped ${esc(o.m.name)}, who ${o.x.skipped ? 'skipped it' : 'took ' + mmss(o.x.time)}.`);
    return `
      <div class="card">
        <button class="back" data-go="${esc(T.name)}">← ${esc(T.name)}</button>
        <div class="head"><div><h2>${esc(m.name)}</h2><div class="meta">Team ${esc(T.name)} · started ${tfmt(m.startedAt)} · last seen ${ago(m.lastSeen, A.now)}</div></div>
          <div>${m.isLive ? `<span class="chip live">● Live on L${num(m.live.Level)} · ${num(m.live.Moves)} moves · ${mmss(num(m.live.ElapsedSec))}</span>` : ''}${m.finishedAll ? '<span class="chip gold">Finished all levels</span>' : ''}</div></div>
        <div class="tiles">${tiles.map(([a, b, c]) => `<div class="tile"><small>${a}</small><b>${b}</b><span>${c}</span></div>`).join('')}</div>
      </div>
      <div class="grid2">
        <div class="card"><h2>Strategy</h2><div class="profile"><span class="ico">${m.profile.ico}</span><div><b>${m.profile.name}</b><p>${m.profile.text}</p></div></div>
          <h3>Time by difficulty</h3>${tierRows}${notes.length ? `<h3 style="margin-top:14px">Teamwork moments</h3>${list(notes, 'warnl')}` : ''}</div>
        <div class="card"><h2>Time per level</h2>${bars(m.lv.map((x) => ({ label: 'L' + x.id, time: x.time, target: x.target || target(x.id), skipped: x.skipped })))}</div>
      </div>
      <div class="card"><h2>Level by level</h2><div class="scroll"><table><thead><tr><th>Level</th><th>Tier</th><th class="n">Moves</th><th class="n">PAR</th><th class="n">Extra</th><th class="n">Time</th><th class="n">Target</th><th class="n">Planning</th><th class="n">Undos</th><th class="n">Stars</th><th>Finished at</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
  }

  // ── sample data for the preview (no backend) ──────────────────
  function demoData() {
    if (demoData.cache) { demoData.tick(); return demoData.cache; }
    const T = [['Gold Rush', ['Anu', 'Bala', 'Chitra'], [14, 12, 11]], ['Silver Stars', ['Deepa', 'Ezhil'], [9, 9]], ['Platinum Crew', ['Farhan', 'Geetha', 'Hari'], [15, 15, 15]],
      ['Diamond Duo', ['Indu', 'Jai'], [12, 6]], ['Kolusu Kings', ['Kavin', 'Lakshmi', 'Mani'], [10, 8, 9]]];
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const start = Date.now() - 55 * 60000, now = new Date().toISOString();
    const teams = [], players = [], log = [], live = [];
    T.forEach(([n, mem, reach], ti) => {
      teams.push({ TeamName: n, MembersCount: mem.length, Members: mem.join(', '), RegisteredAt: new Date(start + ti * 40000).toISOString() });
      mem.forEach((p, pi) => {
        const skill = 0.7 + rnd() * 0.7; let t = start + ti * 60000 + pi * 20000; let skips = 0;
        for (let L = 0; L <= reach[pi]; L++) {
          const par = parOf(L), tg = target(L), skip = L >= 9 && rnd() < 0.08 && skips < 2; if (skip) skips++;
          const moves = Math.round(par * (1 + rnd() * 0.7 / skill)), time = Math.round(tg * (0.5 + rnd() * 1.2) / skill);
          log.push({ PlayerName: p, TeamName: n, Level: L, Par: par, Moves: skip ? 0 : moves, TimeSec: time, TargetSec: tg, FirstMoveSec: Math.round(time * (0.05 + rnd() * 0.25)),
            Undos: Math.floor(rnd() * 3), Resets: 0, Skipped: skip ? 'TRUE' : 'FALSE', Stars: skip ? 1 : moves <= par ? 3 : 2, Reversals: Math.floor(rnd() * moves * 0.3),
            StartedAt: new Date(t).toISOString(), FinishedAt: new Date(t + time * 1000).toISOString() });
          t += time * 1000 + 10000;
        }
        players.push({ PlayerName: p, TeamName: n, LastLogin: new Date(start).toISOString(), LastSeen: now, ResetsUsed: pi % 2, SkipsUsed: skips });
        if (reach[pi] < 15 && rnd() < 0.8) live.push({ PlayerName: p, TeamName: n, Level: reach[pi] + 1, Moves: Math.floor(rnd() * 8), ElapsedSec: Math.floor(rnd() * 120), Status: 'playing', UpdatedAt: now });
      });
    });
    demoData.cache = { serverTime: now, teams, players, log, live };
    demoData.tick = () => { const d = new Date().toISOString(); demoData.cache.serverTime = d; demoData.cache.live.forEach((l) => { l.Moves++; l.ElapsedSec += 5; l.UpdatedAt = d; }); };
    return demoData.cache;
  }

  load(); schedule();
}
