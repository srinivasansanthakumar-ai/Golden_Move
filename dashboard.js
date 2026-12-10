/* Golden Move — live admin dashboard. Reads Teams / LevelLog / Live from the Apps Script backend
   every few seconds and turns them into progress, strategy, team-size comparison, briefing and debrief. */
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
  const tierOf = (id) => TIERS.find((t) => t.ids.includes(id)).name;
  const target = (id) => { const l = LEVELS.find((x) => x.id === id); return l.target || Math.round(30 + l.par * 8); };
  const parOf = (id) => LEVELS.find((x) => x.id === id).par;
  const mmss = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + 'h ' : '') + (h || m ? m + 'm ' : '') + x + 's'; };
  const pct = (x) => Math.round(x * 100) + '%';
  const tfmt = (d) => (d ? new Date(d).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—');
  const ago = (d, now) => { if (!d) return 'never'; const s = Math.max(0, Math.round((now - new Date(d)) / 1000)); return s < 60 ? s + 's ago' : s < 3600 ? Math.round(s / 60) + 'm ago' : Math.round(s / 3600) + 'h ago'; };
  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const isSkip = (r) => String(r.Skipped).toUpperCase() === 'TRUE';

  // ── auth ──────────────────────────────────────────────────────
  const sess = API.session.get();
  if (!DEMO && (!sess || sess.role !== 'admin')) { location.replace('index.html'); }
  $('logout').addEventListener('click', () => { if (sess && sess.token) API.call('logout', { token: sess.token }).catch(() => {}); API.session.clear(); location.href = 'index.html'; });
  if (DEMO) { $('demo-flag').style.display = 'block'; }
  $('to-game').addEventListener('click', () => API.session.handoff());

  // ── state ─────────────────────────────────────────────────────
  let data = null, selected = null, filter = 'all', query = '', timer = null, lastOk = 0;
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
  window.addEventListener('hashchange', () => { selected = decodeURIComponent(location.hash.slice(1)) || null; render(); });
  selected = decodeURIComponent(location.hash.slice(1)) || null;

  function schedule() {
    clearInterval(timer);
    const ms = +$('every').value;
    try { localStorage.setItem('gm-dash-every', String(ms)); } catch (e) {}
    if (ms > 0) timer = setInterval(load, ms);
  }
  async function load() {
    try {
      data = DEMO ? demoData() : await API.call('dashboard', { token: sess.token });
      lastOk = Date.now(); $('err').style.display = 'none';
      $('pulse').className = 'pulse';
      $('updated').textContent = 'Updated ' + new Date().toLocaleTimeString();
      render();
    } catch (err) {
      if (err.code === 'AUTH') { API.session.clear(); location.replace('index.html'); return; }
      $('pulse').className = 'pulse down';
      $('err').style.display = 'block';
      $('err').textContent = 'Could not refresh: ' + err.message + ' Showing the last data received.';
    }
  }
  setInterval(() => { if (lastOk && Date.now() - lastOk > 30000) $('pulse').className = 'pulse stale'; }, 5000);

  // ── analytics ─────────────────────────────────────────────────
  function analyse() {
    const now = new Date(data.serverTime || Date.now());
    const liveBy = {}; (data.live || []).forEach((r) => { liveBy[key(r.TeamName)] = r; });
    const teams = (data.teams || []).map((t) => {
      const k = key(t.TeamName);
      const rows = (data.log || []).filter((r) => key(r.TeamName) === k && num(r.Level) > 0)
        .sort((a, b) => new Date(a.FinishedAt || a.Timestamp) - new Date(b.FinishedAt || b.Timestamp));
      const tut = (data.log || []).find((r) => key(r.TeamName) === k && num(r.Level) === 0);
      const first = {}; rows.forEach((r) => { const L = num(r.Level); if (!first[L]) first[L] = r; });
      const lv = LV.map((l) => {
        const r = first[l.id]; if (!r) return { id: l.id, done: false };
        const sk = isSkip(r);
        return { id: l.id, done: true, skipped: sk, moves: num(r.Moves), par: l.par, extra: sk ? 0 : Math.max(0, num(r.Moves) - l.par),
          time: num(r.TimeSec), target: num(r.TargetSec) || target(l.id), first: num(r.FirstMoveSec), undos: num(r.Undos), resets: num(r.Resets),
          stars: num(r.Stars), boy: num(r.BoyMoves), touched: num(r.PiecesTouched), rev: num(r.Reversals), at: r.FinishedAt || r.Timestamp, started: r.StartedAt };
      });
      const done = lv.filter((x) => x.done), cleared = done.filter((x) => !x.skipped), skipped = done.filter((x) => x.skipped);
      const live = liveBy[k];
      const isLive = live && String(live.Status) !== 'offline' && (now - new Date(live.UpdatedAt)) < 30000;
      const time = done.reduce((a, x) => a + x.time, 0);
      const tgt = cleared.reduce((a, x) => a + x.target, 0), ctime = cleared.reduce((a, x) => a + x.time, 0);
      const moves = cleared.reduce((a, x) => a + x.moves, 0), pars = cleared.reduce((a, x) => a + x.par, 0);
      const eff = moves ? pars / moves : 0;
      const plan = ctime ? cleared.reduce((a, x) => a + x.first, 0) / ctime : 0;
      const revRate = moves ? cleared.reduce((a, x) => a + x.rev, 0) / moves : 0;
      const undos = done.reduce((a, x) => a + x.undos, 0);
      const startedAt = (tut && tut.StartedAt) || (rows[0] && rows[0].StartedAt) || t.RegisteredAt;
      const finishedAll = done.length === LV.length;
      const tiers = TIERS.map((T) => {
        const xs = lv.filter((x) => T.ids.includes(x.id));
        const c = xs.filter((x) => x.done && !x.skipped);
        return { name: T.name, total: T.ids.length, cleared: c.length, skipped: xs.filter((x) => x.skipped).length,
          time: c.reduce((a, x) => a + x.time, 0), target: c.reduce((a, x) => a + x.target, 0), extra: c.reduce((a, x) => a + x.extra, 0),
          eff: c.reduce((a, x) => a + x.moves, 0) ? c.reduce((a, x) => a + x.par, 0) / c.reduce((a, x) => a + x.moves, 0) : 0 };
      });
      return { name: String(t.TeamName), k, members: num(t.MembersCount), memberNames: String(t.Members || ''), registered: t.RegisteredAt,
        lastSeen: (live && live.UpdatedAt) || t.LastSeen, live, isLive, lv, done, cleared, skipped, time, ctime, tgt, eff, plan, revRate, undos,
        resets: num(t.ResetsUsed), skips: num(t.SkipsUsed), stars: num(t.Stars), startedAt, finishedAll, tiers,
        currentLevel: isLive ? num(live.Level) : Math.min(15, done.length + 1) };
    });
    teams.sort((a, b) => b.cleared.length - a.cleared.length || b.stars - a.stars || a.time - b.time);
    teams.forEach((t, i) => { t.rank = i + 1; t.profile = profile(t); });
    return { now, teams };
  }

  function profile(t) {
    if (!t.cleared.length) return { ico: '🧭', name: 'Getting started', text: 'Not enough finished levels yet to read a strategy.' };
    const fast = t.ctime <= t.tgt;
    if (t.eff >= 0.8 && t.plan >= 0.18) return { ico: '🧠', name: 'Planner', text: `Thinks before moving: about ${pct(t.plan)} of each level is spent before the first move, and moves are ${pct(t.eff)} as efficient as the best solution.` };
    if (t.eff >= 0.75 && fast) return { ico: '⚡', name: 'Sprinter', text: `Fast and accurate: finishes within target time with ${pct(t.eff)} move efficiency.` };
    if (t.eff < 0.6 && t.plan < 0.1) return { ico: '🎲', name: 'Trial & error', text: `Starts moving almost at once (${pct(t.plan)} planning) and corrects as it goes; ${pct(t.revRate)} of moves undo an earlier direction.` };
    if (t.revRate > 0.2 || t.undos > t.cleared.length * 1.5) return { ico: '🔁', name: 'Explorer', text: `Tries options on the board and backs out of them often (${pct(t.revRate)} reversals, ${t.undos} undos).` };
    return { ico: '⚖️', name: 'Balanced', text: `Mixes planning (${pct(t.plan)} of the time before first move) with hands-on trying; efficiency ${pct(t.eff)}.` };
  }

  function levelStats(teams) {
    return LV.map((l) => {
      const xs = teams.map((t) => t.lv[l.id - 1]).filter((x) => x.done);
      const c = xs.filter((x) => !x.skipped);
      return { id: l.id, title: l.title, par: l.par, target: target(l.id), reached: xs.length, cleared: c.length, skipped: xs.length - c.length,
        time: avg(c.map((x) => x.time)), extra: avg(c.map((x) => x.extra)), first: avg(c.map((x) => x.first)) };
    });
  }
  function sizeStats(teams) {
    const by = {};
    teams.forEach((t) => { (by[t.members] = by[t.members] || []).push(t); });
    return Object.keys(by).map(Number).sort((a, b) => a - b).map((n) => {
      const ts = by[n], cl = ts.flatMap((t) => t.cleared);
      return { n, teams: ts.length, avgCleared: avg(ts.map((t) => t.cleared.length)), perLevel: avg(cl.map((x) => x.time)),
        eff: cl.reduce((a, x) => a + x.moves, 0) ? cl.reduce((a, x) => a + x.par, 0) / cl.reduce((a, x) => a + x.moves, 0) : 0,
        plan: avg(cl.map((x) => (x.time ? x.first / x.time : 0))), overTarget: avg(cl.map((x) => x.time / x.target)),
        tiers: TIERS.map((T) => avg(cl.filter((x) => T.ids.includes(x.id)).map((x) => x.time))) };
    });
  }

  // ── debrief generators ────────────────────────────────────────
  function teamDebrief(t, ls) {
    const pts = [], soft = [], struggle = [], strong = [];
    const c = t.cleared;
    if (!t.done.length) return { pts: ['No levels finished yet. Check in after the first few levels.'], soft: [], struggle, strong };
    const scored = t.done.map((x) => ({ x, s: x.skipped ? 99 : x.time / x.target + x.extra / Math.max(1, x.par) }));
    scored.sort((a, b) => b.s - a.s);
    scored.filter((o) => o.s > 1.3).slice(0, 3).forEach((o) => struggle.push(o.x));
    c.filter((x) => x.moves <= x.par && x.time <= x.target).forEach((x) => strong.push(x));
    const slow = c.slice().sort((a, b) => b.time - a.time)[0];
    if (slow) pts.push(`Longest level: L${slow.id} (${tierOf(slow.id)}) took ${mmss(slow.time)} against a ${mmss(slow.target)} target, using ${slow.moves} moves for a par of ${slow.par}.`);
    const easy = t.tiers[0], hardish = t.tiers.slice(2);
    if (easy.cleared) pts.push(`Easy levels: ${easy.cleared}/${easy.total} cleared in ${mmss(easy.time)} (target ${mmss(easy.target)}), ${easy.extra} extra moves. ${easy.time <= easy.target ? 'A confident start.' : 'The warm-up took longer than expected; the team was still agreeing how to work together.'}`);
    const med = t.tiers[1];
    if (med.cleared) pts.push(`Medium levels: ${mmss(med.time)} for ${med.cleared} level(s), ${pct(med.eff)} move efficiency.`);
    const hc = hardish.reduce((a, x) => a + x.cleared, 0);
    if (hc) { const ht = hardish.reduce((a, x) => a + x.time, 0), hg = hardish.reduce((a, x) => a + x.target, 0); pts.push(`Hard, Expert and Master levels: ${hc} cleared in ${mmss(ht)} against ${mmss(hg)} target (${ht <= hg ? 'ahead of' : pct(ht / hg - 1) + ' over'} target).`); }
    if (t.skipped.length) pts.push(`Skipped ${t.skipped.map((x) => 'L' + x.id).join(', ')}. Ask what made the team give up there and what they would try first now.`);
    if (strong.length) pts.push(`Solved ${strong.map((x) => 'L' + x.id).join(', ')} at par and inside target time: use these as examples of what worked.`);
    // soft skills
    if (t.plan < 0.12 && c.length) soft.push('Planning: the team starts moving within seconds. Before touching the board, agree aloud on which pieces block the boy and the first 2 or 3 moves.');
    if (t.revRate > 0.15 || t.undos > c.length) soft.push(`Decision making: ${pct(t.revRate)} of moves reverse an earlier move and ${t.undos} undos were used. Try "call and confirm": one person proposes a move, another checks it before it is made.`);
    if (t.members >= 3) soft.push('Role clarity: with 3 or more people, give each a role: a navigator who works backwards from the EXIT, a mover who drags, and a checker who watches free spaces.');
    if (t.members <= 2) soft.push('Shared thinking: in a pair, alternate who drives the mouse each level so both people stay involved and the quieter partner speaks up.');
    if (hardish.some((x) => x.target && x.time > x.target * 1.5)) soft.push('Persistence under pressure: harder levels ran well over target. Encourage short resets: pause, restate the goal, then work backwards from the piece directly in front of the boy.');
    if (!soft.length) soft.push('Keep the habits that worked: clear communication and agreeing a plan before moving. Next challenge: hit par on the Master levels.');
    return { pts, soft: soft.slice(0, 3), struggle, strong };
  }
  function overallDebrief(teams, ls, sizes) {
    const pts = [], soft = [];
    const played = teams.filter((t) => t.done.length);
    if (!played.length) return { pts: ['Waiting for teams to finish their first levels.'], soft: [] };
    const hard = ls.filter((l) => l.cleared || l.skipped).map((l) => ({ l, r: (l.cleared ? l.time / l.target + l.extra / l.par : 0) + l.skipped })).filter((o) => o.r > 1.2).sort((a, b) => b.r - a.r).slice(0, 3);
    if (!hard.length) pts.push('No level is causing trouble yet: every level played so far was finished close to its target time and par.');
    if (hard.length) pts.push('Where teams struggled most: ' + hard.map((o) => `L${o.l.id} ${esc(o.l.title)} (${o.l.cleared ? `avg ${mmss(o.l.time)} vs ${mmss(o.l.target)} target, +${o.l.extra.toFixed(1)} moves` : ''}${o.l.skipped ? `${o.l.cleared ? ', ' : ''}${o.l.skipped} skipped` : ''})`).join('; ') + '.');
    const easy = ls.filter((l) => l.cleared && l.time <= l.target && l.extra <= 1).map((l) => 'L' + l.id);
    if (easy.length) pts.push(`Solved comfortably by most teams: ${easy.join(', ')}.`);
    const sk = ls.filter((l) => l.skipped).sort((a, b) => b.skipped - a.skipped);
    if (sk.length) pts.push(`Most skipped: L${sk[0].id} (${sk[0].skipped} team${sk[0].skipped > 1 ? 's' : ''}).`);
    const two = sizes.find((s) => s.n === 2), three = sizes.find((s) => s.n === 3);
    if (two && three && two.perLevel && three.perLevel) {
      const d = three.perLevel / two.perLevel - 1;
      pts.push(`Team size: 3-member teams averaged ${mmss(three.perLevel)} per level and 2-member teams ${mmss(two.perLevel)} (${Math.abs(Math.round(d * 100))}% ${d > 0 ? 'slower' : 'faster'}). Efficiency ${pct(three.eff)} vs ${pct(two.eff)}.`);
      if (d > 0.1) soft.push('Bigger teams were slower: more voices means more discussion. Nominate one decision-maker per level and keep discussion to the next move.');
      else if (d < -0.1) soft.push('Bigger teams were faster: splitting the thinking (one tracks the boy, one tracks blockers) paid off. Share this with the pairs.');
    }
    const avgPlan = avg(played.map((t) => t.plan));
    if (avgPlan < 0.12) soft.push('Most teams jumped straight in. A 20-second "silent look" before the first move usually saves several moves on Hard levels.');
    const avgRev = avg(played.map((t) => t.revRate));
    if (avgRev > 0.12) soft.push('Many moves were undone or reversed. Practise listening fully to a teammate\'s idea before acting on your own.');
    soft.push('Work backwards: ask "what must move for the boy to pass?" and keep asking until you reach a piece that can move now. This applies to customer problems in the showroom too.');
    const best = teams[0];
    if (best && best.cleared.length) pts.push(`Leading team: ${esc(best.name)} with ${best.cleared.length} levels and ${best.stars} stars in ${mmss(best.time)}.`);
    return { pts, soft: soft.slice(0, 3) };
  }
  const BRIEFING = [
    'Goal: guide the boy with the jewellery trolley to the EXIT by sliding counters out of his way. 15 levels, getting harder: Easy (1–3), Medium (4–7), Hard (8–11), Expert (12–13), Master (14–15).',
    'Counters slide only along their length. Purple chairs move in all four directions. Gold-rimmed marble pillars never move.',
    'One drag is one move. PAR is the fewest moves possible; matching it earns 3 stars. Target time per level is 30 seconds plus 8 seconds per PAR move.',
    'Each team has 2 resets and 2 skips for the whole game, and 3 undos per level. Use them wisely: they show up in the debrief.',
    'Before you start, agree on roles: who reads the board, who drags, who checks. Talk before you move.',
    'Everything is recorded live: time, moves, planning time before the first move, undos and skips. We will review it together at the end.',
  ];

  // ── rendering ─────────────────────────────────────────────────
  let A = null;
  function render() { if (!data) return; A = analyse(); renderKpis(); renderList(); renderMain(); }
  function renderKpis() {
    const ts = A.teams, played = ts.filter((t) => t.done.length);
    const live = ts.filter((t) => t.isLive).length, cleared = ts.reduce((a, t) => a + t.cleared.length, 0);
    const eff = avg(played.filter((t) => t.eff).map((t) => t.eff));
    const tt = played.reduce((a, t) => a + t.ctime, 0), tg = played.reduce((a, t) => a + t.tgt, 0);
    const finished = ts.filter((t) => t.finishedAll).length;
    const k = [
      ['Teams registered', ts.length, `${ts.reduce((a, t) => a + t.members, 0)} players`],
      ['Live now', live, 'active in the last 30 s'],
      ['Levels cleared', cleared, `${finished} team${finished === 1 ? '' : 's'} finished all 15`],
      ['Move efficiency', played.length ? pct(eff) : '—', 'PAR ÷ moves used'],
      ['Time used vs target', tg ? pct(tt / tg) : '—', tg ? (tt <= tg ? 'of the target time (faster)' : 'of the target time (slower)') : 'no clears yet'],
      ['Skips · resets', `${ts.reduce((a, t) => a + t.skips, 0)} · ${ts.reduce((a, t) => a + t.resets, 0)}`, 'used across teams'],
    ];
    $('kpis').innerHTML = k.map(([a, b, c]) => `<div class="kpi"><small>${a}</small><b>${b}</b><span>${c}</span></div>`).join('');
  }
  function renderList() {
    if (!A) return;
    let ts = A.teams.filter((t) => t.name.toLowerCase().includes(query));
    if (filter === 'live') ts = ts.filter((t) => t.isLive);
    if (filter === 'done') ts = ts.filter((t) => t.finishedAll);
    $('team-list').innerHTML = ts.length ? ts.map((t) => {
      const st = t.isLive ? `<span class="st live">● Live · L${t.currentLevel}</span>` : t.finishedAll ? '<span class="st done">Finished</span>' : `<span class="st">${ago(t.lastSeen, A.now)}</span>`;
      return `<button class="tm${selected && key(selected) === t.k ? ' sel' : ''}" data-k="${esc(t.name)}"><b>#${t.rank} ${esc(t.name)}</b>${st}
        <small>${t.members} member${t.members === 1 ? '' : 's'} · ${t.cleared.length}/15 cleared · ★ ${t.stars}${t.skipped.length ? ' · ' + t.skipped.length + ' skipped' : ''}</small>
        <div class="bar"><i style="width:${(t.done.length / 15) * 100}%"></i></div></button>`;
    }).join('') : `<div class="empty">${A.teams.length ? 'No team matches.' : 'No teams yet. Teams appear here as soon as they register.'}</div>`;
    $('team-list').querySelectorAll('.tm').forEach((b) => b.addEventListener('click', () => { location.hash = encodeURIComponent(b.dataset.k); }));
  }
  function bars(rows) { // rows: {label, time, target, skipped, note}
    const max = Math.max(1, ...rows.map((r) => Math.max(r.time || 0, r.target || 0)));
    return rows.map((r) => {
      const cls = r.skipped ? 'skip' : !r.time ? '' : r.time <= r.target ? 'ok' : r.time <= r.target * 1.5 ? 'over' : 'way';
      const w = r.skipped ? 100 : ((r.time || 0) / max) * 100;
      return `<div class="lvrow"><span class="lbl">${r.label}</span><div class="track">${r.time || r.skipped ? `<i class="${cls}" style="width:${w}%"></i>` : ''}<em style="left:${(r.target / max) * 100}%"></em></div><span class="v">${r.skipped ? 'skipped' : r.time ? mmss(r.time) : '—'}</span></div>`;
    }).join('') + `<div class="legend"><span><i style="background:#4ade80"></i>within target</span><span><i style="background:#fbbf24"></i>up to 1.5× target</span><span><i style="background:#fb7185"></i>over 1.5×</span><span><i style="background:#fff;width:2px;height:12px"></i>target time</span></div>`;
  }
  const list = (arr, cls = '') => arr.length ? `<ol class="points ${cls}">${arr.map((p, i) => `<li data-i="${i + 1}">${p}</li>`).join('')}</ol>` : '<div class="empty">Nothing yet.</div>';

  function renderMain() {
    const t = selected && A.teams.find((x) => x.k === key(selected));
    $('main').innerHTML = t ? teamView(t) : overview();
    const back = $('main').querySelector('[data-back]'); if (back) back.addEventListener('click', () => { location.hash = ''; });
    $('main').querySelectorAll('tr.click').forEach((r) => r.addEventListener('click', () => { location.hash = encodeURIComponent(r.dataset.k); }));
  }
  function overview() {
    const ls = levelStats(A.teams), sizes = sizeStats(A.teams), od = overallDebrief(A.teams, ls, sizes);
    const lb = A.teams.map((t) => `<tr class="click" data-k="${esc(t.name)}"><td>${t.rank}</td><td><b>${esc(t.name)}</b> ${t.isLive ? '<span class="chip live">live</span>' : ''}</td><td class="n">${t.members}</td><td class="n">${t.cleared.length}</td><td class="n">${t.stars}</td><td class="n">${t.cleared.length ? pct(t.eff) : '—'}</td><td class="n">${mmss(t.time)}</td><td>${t.profile.ico} ${t.profile.name}</td></tr>`).join('');
    const sizeCards = sizes.map((s) => `<div class="tile"><small>${s.n}-member teams (${s.teams})</small><b>${s.perLevel ? mmss(s.perLevel) : '—'}</b><span> per level · ${s.eff ? pct(s.eff) : '—'} efficiency · ${s.avgCleared.toFixed(1)} levels avg</span></div>`).join('');
    const sizeTiers = sizes.length ? `<div class="scroll"><table><thead><tr><th>Team size</th>${TIERS.map((T) => `<th class="n">${T.name}</th>`).join('')}<th class="n">Planning</th><th class="n">vs target</th></tr></thead><tbody>${sizes.map((s) => `<tr><td>${s.n} members</td>${s.tiers.map((v) => `<td class="n">${v ? mmss(v) : '—'}</td>`).join('')}<td class="n">${pct(s.plan)}</td><td class="n ${s.overTarget > 1 ? 'warn' : 'good'}">${s.overTarget ? pct(s.overTarget) : '—'}</td></tr>`).join('')}</tbody></table></div><p class="meta">Average time per cleared level in each tier.</p>` : '';
    return `
      <div class="card"><div class="card-h"><h2>Leaderboard</h2><span class="meta">Click a team for its full report</span></div>
        <div class="scroll">${A.teams.length ? `<table><thead><tr><th>#</th><th>Team</th><th class="n">Members</th><th class="n">Cleared</th><th class="n">Stars</th><th class="n">Efficiency</th><th class="n">Time</th><th>Strategy</th></tr></thead><tbody>${lb}</tbody></table>` : '<div class="empty">No teams yet.</div>'}</div></div>
      <div class="grid2">
        <div class="card"><h2>Where teams struggle</h2><p class="meta">Average time per level across teams vs target</p>${bars(ls.map((l) => ({ label: 'L' + l.id, time: l.time, target: l.target })))}
          <div class="scroll" style="margin-top:10px"><table><thead><tr><th>Level</th><th class="n">Reached</th><th class="n">Cleared</th><th class="n">Skipped</th><th class="n">Avg extra moves</th><th class="n">Avg planning</th></tr></thead><tbody>
          ${ls.map((l) => `<tr><td>L${l.id} ${esc(l.title)}</td><td class="n">${l.reached}</td><td class="n">${l.cleared}</td><td class="n ${l.skipped ? 'bad' : ''}">${l.skipped}</td><td class="n ${l.extra > l.par * 0.5 ? 'warn' : ''}">${l.cleared ? '+' + l.extra.toFixed(1) : '—'}</td><td class="n">${l.cleared ? mmss(l.first) : '—'}</td></tr>`).join('')}</tbody></table></div></div>
        <div class="card"><h2>Team size comparison</h2><p class="meta">Do 3-member teams beat pairs?</p><div class="size-cards">${sizeCards || '<div class="empty">No data yet.</div>'}</div>${sizeTiers}</div>
      </div>
      <div class="grid2">
        <div class="card"><h2>Briefing points</h2><p class="meta">Read out before the game starts</p>${list(BRIEFING)}</div>
        <div class="card"><h2>Debrief: all teams</h2>${list(od.pts)}<h3 style="margin-top:14px">Soft skills to build</h3>${list(od.soft, 'soft')}</div>
      </div>`;
  }
  function teamView(t) {
    const ls = levelStats(A.teams), db = teamDebrief(t, ls);
    const liveTxt = t.isLive ? `<span class="chip live">● Live on L${num(t.live.Level)} · ${num(t.live.Moves)} moves · ${mmss(num(t.live.ElapsedSec))}</span>` : `<span class="chip">Last seen ${ago(t.lastSeen, A.now)}</span>`;
    const slow = t.cleared.slice().sort((a, b) => b.time - a.time)[0];
    const tiles = [
      ['Rank', '#' + t.rank, `of ${A.teams.length} teams`], ['Levels cleared', `${t.cleared.length}/15`, `${t.skipped.length} skipped`],
      ['Stars', t.stars, 'of 45'], ['Total time', mmss(t.time), t.tgt ? `target ${mmss(t.tgt)}` : '—'],
      ['Move efficiency', t.cleared.length ? pct(t.eff) : '—', 'PAR ÷ moves'], ['Planning time', t.cleared.length ? pct(t.plan) : '—', 'before first move'],
      ['Longest level', slow ? 'L' + slow.id : '—', slow ? mmss(slow.time) : ''], ['Undo · reset · skip', `${t.undos} · ${t.resets} · ${t.skips}`, 'used'],
    ];
    const rows = t.lv.map((x) => {
      if (!x.done) return `<tr><td>L${x.id}</td><td>${tierOf(x.id)}</td><td colspan="9" class="meta">${x.id === t.currentLevel && t.isLive ? 'Playing now' : 'Not reached'}</td></tr>`;
      const tc = x.skipped ? '' : x.time <= x.target ? 'good' : x.time <= x.target * 1.5 ? 'warn' : 'bad';
      return `<tr><td>L${x.id}</td><td>${tierOf(x.id)}</td><td class="n">${x.skipped ? '<span class="bad">skipped</span>' : x.moves}</td><td class="n">${x.par}</td><td class="n ${x.extra ? 'warn' : 'good'}">${x.skipped ? '—' : '+' + x.extra}</td><td class="n ${tc}">${mmss(x.time)}</td><td class="n">${mmss(x.target)}</td><td class="n">${x.skipped ? '—' : mmss(x.first)}</td><td class="n">${x.undos}</td><td class="n">${'★'.repeat(x.stars)}</td><td>${tfmt(x.at)}</td></tr>`;
    }).join('');
    const tierRows = t.tiers.map((T) => `<div class="tier"><b>${T.name}</b><div class="track">${T.time ? `<i class="${T.time <= T.target ? 'ok' : T.time <= T.target * 1.5 ? 'over' : 'way'}" style="width:${Math.min(100, (T.time / Math.max(T.time, T.target, 1)) * 100)}%"></i><em style="left:${Math.min(100, (T.target / Math.max(T.time, T.target, 1)) * 100)}%"></em>` : ''}</div><span class="v">${T.cleared}/${T.total} · ${T.time ? mmss(T.time) : '—'}</span></div>`).join('');
    return `
      <div class="card">
        <button class="back" data-back>← All teams</button>
        <div class="head"><div><h2>${esc(t.name)}</h2><div class="meta">${t.members} member${t.members === 1 ? '' : 's'}: ${esc(t.memberNames) || '—'}</div>
          <div class="meta">Registered ${tfmt(t.registered)} · Started playing ${tfmt(t.startedAt)}</div></div><div>${liveTxt}${t.finishedAll ? '<span class="chip gold">Finished all levels</span>' : ''}</div></div>
        <div class="tiles">${tiles.map(([a, b, c]) => `<div class="tile"><small>${a}</small><b>${b}</b><span> ${c}</span></div>`).join('')}</div>
      </div>
      <div class="grid2">
        <div class="card"><h2>Strategy</h2><div class="profile"><span class="ico">${t.profile.ico}</span><div><b>${t.profile.name}</b><p>${t.profile.text}</p></div></div>
          <h3>Time by difficulty</h3>${tierRows}
          <p class="meta" style="margin-top:6px">Bar = time taken, white line = target for the levels cleared.</p></div>
        <div class="card"><h2>Time per level</h2>${bars(t.lv.map((x) => ({ label: 'L' + x.id, time: x.time, target: x.target || target(x.id), skipped: x.skipped })))}</div>
      </div>
      <div class="card"><h2>Level by level</h2><div class="scroll"><table><thead><tr><th>Level</th><th>Tier</th><th class="n">Moves</th><th class="n">PAR</th><th class="n">Extra</th><th class="n">Time</th><th class="n">Target</th><th class="n">Planning</th><th class="n">Undos</th><th class="n">Stars</th><th>Finished at</th></tr></thead><tbody>${rows}</tbody></table></div></div>
      <div class="grid2">
        <div class="card"><h2>Debrief points</h2>${list(db.pts)}
          ${db.struggle.length ? `<h3 style="margin-top:14px">Where they struggled</h3>${list(db.struggle.map((x) => x.skipped ? `L${x.id} (${tierOf(x.id)}): skipped.` : `L${x.id} (${tierOf(x.id)}): ${mmss(x.time)} vs ${mmss(x.target)} target, ${x.moves} moves for par ${x.par}, ${x.undos} undos.`), 'warnl')}` : ''}</div>
        <div class="card"><h2>Soft skills to improve</h2>${list(db.soft, 'soft')}<h3 style="margin-top:14px">Briefing reminder</h3>${list(BRIEFING.slice(4, 5))}</div>
      </div>`;
  }

  // ── sample data for the preview (no backend) ──────────────────
  function demoData() {
    if (demoData.cache) { demoData.tick(); return demoData.cache; }
    const names = [['Gold Rush', 3, 'Anu, Bala, Chitra'], ['Silver Stars', 2, 'Deepa, Ezhil'], ['Platinum Crew', 3, 'Farhan, Geetha, Hari'],
      ['Diamond Duo', 2, 'Indu, Jai'], ['Kolusu Kings', 3, 'Kavin, Lakshmi, Mani'], ['Necklace Ninjas', 2, 'Nila, Om']];
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const start = Date.now() - 50 * 60000;
    const teams = [], log = [], live = [];
    names.forEach(([n, m, mem], ti) => {
      const skill = 0.75 + rnd() * 0.6, reach = [15, 12, 15, 9, 11, 6][ti];
      let t = start + ti * 60000;
      for (let L = 0; L <= reach; L++) {
        const par = parOf(L), tg = target(L), skip = L >= 10 && rnd() < 0.12;
        const moves = Math.round(par * (1 + rnd() * 0.8 / skill)), time = Math.round(tg * (0.55 + rnd() * 1.1) / skill * (m === 3 ? 1.08 : 1));
        const first = Math.round(time * (0.05 + rnd() * 0.25));
        log.push({ TeamName: n, MembersCount: m, Level: L, Par: par, Moves: skip ? 0 : moves, TimeSec: time, TargetSec: tg, FirstMoveSec: first,
          Undos: Math.floor(rnd() * 3), Resets: 0, Skipped: skip ? 'TRUE' : 'FALSE', Stars: skip ? 1 : moves <= par ? 3 : 2, BoyMoves: 1 + Math.floor(rnd() * 3),
          PiecesTouched: 3, Reversals: Math.floor(rnd() * moves * 0.3), StartedAt: new Date(t).toISOString(), FinishedAt: new Date(t + time * 1000).toISOString() });
        t += time * 1000 + 15000;
      }
      const sk = log.filter((r) => r.TeamName === n && r.Skipped === 'TRUE').length;
      teams.push({ TeamName: n, MembersCount: m, Members: mem, RegisteredAt: new Date(start + ti * 50000).toISOString(), LastSeen: new Date().toISOString(),
        Stars: log.filter((r) => r.TeamName === n && r.Level > 0).reduce((a, r) => a + r.Stars, 0), ResetsUsed: ti % 2, SkipsUsed: sk });
      if (reach < 15) live.push({ TeamName: n, Level: reach + 1, Moves: Math.floor(rnd() * 8), ElapsedSec: Math.floor(rnd() * 90), Status: 'playing', UpdatedAt: new Date().toISOString() });
    });
    demoData.cache = { serverTime: new Date().toISOString(), teams, log, live };
    demoData.tick = () => { demoData.cache.serverTime = new Date().toISOString(); demoData.cache.live.forEach((l) => { l.Moves++; l.ElapsedSec += 5; l.UpdatedAt = new Date().toISOString(); }); };
    return demoData.cache;
  }

  load(); schedule();
}
