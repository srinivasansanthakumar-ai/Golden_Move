/* THE GOLDEN MOVE — game engine: drag, collisions, win flow, login, admin mode and live tracking */
(() => {
  const N = 6;
  const $ = (id) => document.getElementById(id);
  const INF = Infinity;
  const CFG = window.GM_CONFIG || {};

  // ── who is playing ─────────────────────────────────────────────
  // mode: 'player' (a team member, tracked in the sheet), 'admin' (unlimited, not tracked), 'guest' (offline practice)
  let mode = 'guest', me = { player: 'Guest', team: '', members: [] };
  let mates = [];   // teammates' progress from the server
  const isAdmin = () => mode === 'admin';
  const isTeam = () => mode === 'player';

  // ── progress (per user, cached locally, server is the source of truth for teams) ──
  const blank = () => ({ unlocked: 1, stars: {}, best: {}, done: {}, resetsLeft: 2, skipsLeft: 2, totalMoves: 0, sound: true });
  let save = blank();
  const saveKey = () => 'golden-move-v3:' + (isAdmin() ? 'admin' : me.player.toLowerCase());
  function loadSave() {
    save = blank();
    try { const s = JSON.parse(localStorage.getItem(saveKey())); if (s) save = Object.assign(blank(), s); } catch (e) {}
    try { const snd = JSON.parse(localStorage.getItem('golden-move-sound')); if (snd != null) save.sound = snd; } catch (e) {}
  }
  const persist = () => { try { localStorage.setItem(saveKey(), JSON.stringify(save)); localStorage.setItem('golden-move-sound', JSON.stringify(save.sound)); } catch (e) {} };
  function applyServerProgress(p) {
    if (!p) return;
    const local = { done: save.done, stars: save.stars, best: save.best };   // may hold results not yet synced
    save.done = {}; save.stars = {}; save.best = {};
    Object.entries(p.levels || {}).forEach(([k, v]) => {
      save.done[k] = true; save.stars[k] = v.stars || 0;
      if (v.best != null) save.best[k] = v.best;
    });
    Object.keys(local.done || {}).forEach((k) => {
      save.done[k] = true;
      save.stars[k] = Math.max(save.stars[k] || 0, (local.stars || {})[k] || 0);
      if ((local.best || {})[k] != null) save.best[k] = Math.min(save.best[k] == null ? 999 : save.best[k], local.best[k]);
    });
    const doneIds = Object.keys(save.done).map(Number);
    save.unlocked = Math.max(1, ...doneIds.map((x) => x + 1));
    save.resetsLeft = p.resetsLeft; save.skipsLeft = p.skipsLeft;
    persist();
  }
  const limit = (v) => (isAdmin() ? INF : v);
  const showN = (v) => (v === INF ? '∞' : v);

  // ── level state ────────────────────────────────────────────────
  let cur = 0, pieces = [], moves = 0, undo = [], undosLeft = 3, resetUsed = false;
  let winTimers = [];
  let solved = false, timer = null, secs = 0, selected = null, lastKeyMove = null;
  // tracking for the dashboard
  let track = null;
  const newTrack = () => ({ startedAt: Date.now(), firstMoveAt: null, undos: 0, resets: 0, boyMoves: 0, touched: new Set(), lastDir: {}, reversals: 0 });

  // ── build static DOM bits ──────────────────────────────────────
  $('defs-host').innerHTML = sharedDefsSVG();
  for (let i = 0; i < 36; i++) $('floor').appendChild(document.createElement('div'));
  const spk = $('bg-sparkles');
  for (let i = 0; i < 40; i++) { const s = document.createElement('i'); s.style.left = Math.random() * 100 + '%'; s.style.top = Math.random() * 100 + '%'; s.style.animationDelay = (Math.random() * 4) + 's'; spk.appendChild(s); }

  const board = $('board'), layer = $('pieces');
  const cellPx = () => board.offsetWidth / N;   // local (untransformed) size
  const cellPxY = () => board.offsetHeight / N;

  // ── audio (tiny synth, no files) ───────────────────────────────
  let actx = null;
  function beep(f = 440, d = 0.08, type = 'sine', v = 0.05) {
    if (!save.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.value = f; g.gain.value = v;
      g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + d);
      o.connect(g); g.connect(actx.destination); o.start(); o.stop(actx.currentTime + d);
    } catch (e) {}
  }
  const sfx = {
    slide: () => beep(320, 0.07, 'triangle', 0.04),
    bump: () => beep(110, 0.12, 'square', 0.03),
    win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, 0.25, 'sine', 0.06), i * 120)),
  };

  // ── helpers ────────────────────────────────────────────────────
  const occupied = (skip) => {
    const g = Array.from({ length: N }, () => Array(N).fill(null));
    for (const p of pieces) if (p !== skip) for (let dx = 0; dx < p.width; dx++) for (let dy = 0; dy < p.height; dy++) g[p.y + dy][p.x + dx] = p;
    return g;
  };
  const canAxis = (p, ax) => p.direction === '4way' || (ax === 'x' ? p.direction === 'horizontal' : p.direction === 'vertical');
  function range(p, ax) {
    const g = occupied(p); let lo = 0, hi = 0;
    const free = (x, y) => { if (x < 0 || y < 0 || x + p.width > N || y + p.height > N) return false;
      for (let dx = 0; dx < p.width; dx++) for (let dy = 0; dy < p.height; dy++) if (g[y + dy][x + dx]) return false; return true; };
    if (ax === 'x') { while (free(p.x + hi + 1, p.y)) hi++; while (free(p.x + lo - 1, p.y)) lo--; }
    else { while (free(p.x, p.y + hi + 1)) hi++; while (free(p.x, p.y + lo - 1)) lo--; }
    return [lo, hi];
  }
  const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const pad = (n) => String(n).padStart(2, '0');
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200); }
  const targetOf = (l) => l.target || Math.round(30 + l.par * 8);

  // ── rendering ──────────────────────────────────────────────────
  function place(el, p, px = null, py = null) {
    const cx = cellPx(), cy = cellPxY();
    el.style.width = `${p.width * 100 / N}%`; el.style.height = `${p.height * 100 / N}%`;
    const x = px != null ? px : p.x * cx, y = py != null ? py : p.y * cy;
    el.style.transform = `translate3d(${x}px,${y}px,0)`;
  }
  function render() {
    layer.innerHTML = '';
    for (const p of pieces) {
      const el = document.createElement('div');
      el.className = 'piece' + (p.isPlayer ? ' player idle' : '') + (p.direction === 'fixed' ? ' fixed' : '');
      el.dataset.id = p.id;
      el.innerHTML = generate3DPieceSVG(p);
      place(el, p);
      el.addEventListener('pointerdown', (e) => startDrag(e, p, el));
      layer.appendChild(el);
      p.el = el;
    }
    const lvl = LEVELS[cur];
    [...$('floor').children].forEach((c, i) => c.classList.toggle('lane', Math.floor(i / N) === lvl.exit.y));
    const door = $('exit-door');
    door.style.top = `calc(var(--wall) + ${lvl.exit.y} * var(--cell))`;
    door.style.height = `var(--cell)`;
  }
  const relayout = () => pieces.forEach((p) => p.el && place(p.el, p));
  window.addEventListener('resize', relayout);

  function difficulty(l) {
    if (l.isDemo) return { name: 'Tutorial' };
    if (l.id <= 3) return { name: 'Easy' };
    if (l.id <= 7) return { name: 'Medium' };
    if (l.id <= 11) return { name: 'Hard' };
    if (l.id <= 13) return { name: 'Expert' };
    return { name: 'Master' };
  }
  function hud() {
    const lvl = LEVELS[cur];
    $('lvl-label').textContent = lvl.isDemo ? 'DEMO' : 'LEVEL';
    $('lvl-num').textContent = lvl.isDemo ? '★' : pad(lvl.id);
    $('lvl-title').textContent = lvl.title;
    $('st-moves').textContent = moves;
    $('st-par').textContent = lvl.par;
    $('st-time').textContent = fmt(secs);
    $('diff-text').textContent = difficulty(lvl).name;
    const maxPar = Math.max(...LEVELS.map((l) => l.par));
    $('diff-fill').style.width = Math.max(8, (lvl.par / maxPar) * 100) + '%';
    $('diff-fill').style.backgroundPosition = `${(lvl.par / maxPar) * 100}% 0`;
    const resets = limit(save.resetsLeft), skips = limit(save.skipsLeft);
    $('c-undo').textContent = showN(undosLeft); $('c-reset').textContent = showN(resets); $('c-skip').textContent = lvl.isDemo ? '∞' : showN(skips);
    $('btn-undo').disabled = !undo.length || undosLeft <= 0 || solved;
    $('btn-reset').disabled = resets <= 0 || solved;
    $('btn-skip').disabled = (!lvl.isDemo && skips <= 0) || (cur === LEVELS.length - 1 && !lvl.isDemo);
    const cleared = Object.keys(save.done).filter((k) => +k > 0).length;
    const stars = Object.entries(save.stars).filter(([k]) => +k > 0).reduce((a, [, v]) => a + v, 0);
    $('pm-fill').style.width = (cleared / (LEVELS.length - 1)) * 100 + '%';
    $('pm-text').textContent = `${cleared} / ${LEVELS.length - 1} cleared · ★ ${stars}`;
    $('snd-ico').textContent = save.sound ? '🔊' : '🔇';
  }

  // ── level lifecycle ────────────────────────────────────────────
  const isLocked = (i) => !isAdmin() && i > save.unlocked && i !== 0;
  function loadLevel(i) {
    i = Math.max(0, Math.min(LEVELS.length - 1, i));
    if (isLocked(i)) return toast('🔒 Clear the previous level first');
    winTimers.forEach(clearTimeout); winTimers = [];
    cur = i; const lvl = LEVELS[i];
    pieces = [Object.assign({}, lvl.player, { isPlayer: true }), ...lvl.pieces.map((p) => Object.assign({}, p))];
    moves = 0; undo = []; undosLeft = limit(3); resetUsed = false; solved = false; selected = null; lastKeyMove = null;
    track = newTrack();
    stopTimer(); secs = 0;
    render(); hud(); closeAll();
    const hb = $('hint-banner');
    hb.textContent = lvl.tip || ''; hb.classList.toggle('show', !!lvl.tip);
    save.last = { level: i }; persist();
    sendHeartbeat();
  }
  // remember the board mid-level so a refresh or re-login continues from the same position
  function rememberBoard() {
    if (solved) return;
    save.last = { level: cur, pos: pieces.map((p) => [p.x, p.y]), moves, secs, undosLeft: isFinite(undosLeft) ? undosLeft : null,
      elapsedMs: Date.now() - track.startedAt, firstMs: track.firstMoveAt ? track.firstMoveAt - track.startedAt : null,
      undos: track.undos, resets: track.resets, boyMoves: track.boyMoves, reversals: track.reversals, touched: [...track.touched] };
    persist();
  }
  function resumeBoard(L) {
    if (!L || !L.pos || L.level !== cur || L.pos.length !== pieces.length) return false;
    L.pos.forEach(([x, y], i) => { pieces[i].x = x; pieces[i].y = y; });
    moves = L.moves || 0; secs = L.secs || 0;
    if (L.undosLeft != null && !isAdmin()) undosLeft = L.undosLeft;
    track.startedAt = Date.now() - (L.elapsedMs || 0);
    track.firstMoveAt = L.firstMs != null ? track.startedAt + L.firstMs : null;
    Object.assign(track, { undos: L.undos || 0, resets: L.resets || 0, boyMoves: L.boyMoves || 0, reversals: L.reversals || 0 });
    track.touched = new Set(L.touched || []);
    relayout(); hud();
    if (moves) startTimer();
    save.last = L; persist();
    return true;
  }
  function snapshot() { return { pos: pieces.map((p) => [p.x, p.y]), moves }; }
  function restore(s) { s.pos.forEach(([x, y], i) => { pieces[i].x = x; pieces[i].y = y; }); moves = s.moves; relayout(); }

  function commitMove(p, dx, dy, fromKey = false) {
    if (!dx && !dy) return false;
    const merge = fromKey && lastKeyMove && lastKeyMove.p === p && Math.sign(lastKeyMove.dx) === Math.sign(dx) && Math.sign(lastKeyMove.dy) === Math.sign(dy);
    if (!merge) {
      undo.push(snapshot()); moves++;
      // tracking
      if (!track.firstMoveAt) track.firstMoveAt = Date.now();
      track.touched.add(p.id);
      if (p.isPlayer) track.boyMoves++;
      const dir = dx > 0 ? 'R' : dx < 0 ? 'L' : dy > 0 ? 'D' : 'U';
      const opp = { R: 'L', L: 'R', U: 'D', D: 'U' }[dir];
      if (track.lastDir[p.id] === opp) track.reversals++;
      track.lastDir[p.id] = dir;
    }
    p.x += dx; p.y += dy;
    lastKeyMove = fromKey ? { p, dx, dy } : null;
    place(p.el, p); sfx.slide(); startTimer(); hud();
    rememberBoard();
    if (p.isPlayer) { p.el.classList.add('walking'); clearTimeout(p._w); p._w = setTimeout(() => p.el.classList.remove('walking'), 350); }
    if (p.isPlayer && p.y === LEVELS[cur].exit.y && p.x === N - p.width) win();
    return true;
  }

  // ── drag handling (mouse + touch via pointer events) ───────────
  let drag = null;
  function startDrag(e, p, el) {
    if (solved || e.button > 0) return;
    e.preventDefault();
    if (p.direction === 'fixed') { el.classList.add('bump'); setTimeout(() => el.classList.remove('bump'), 260); sfx.bump(); toast('🔒 Marble pillars cannot be moved'); return; }
    selectPiece(p);
    drag = { p, el, sx: e.clientX, sy: e.clientY, ax: p.direction === 'horizontal' ? 'x' : p.direction === 'vertical' ? 'y' : null, moved: false };
    if (drag.ax) drag.rg = range(p, drag.ax);
    el.classList.add('dragging');
    if (p.isPlayer) el.classList.add('walking');
    try { el.setPointerCapture(e.pointerId); } catch (_) {}
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
  }
  function onMove(e) {
    if (!drag) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.ax) { if (Math.hypot(dx, dy) < 6) return; drag.ax = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; drag.rg = range(drag.p, drag.ax); }
    drag.moved = true;
    const c = drag.ax === 'x' ? cellPx() : cellPxY();
    const d = drag.ax === 'x' ? dx : dy;
    const [lo, hi] = drag.rg;
    const cl = Math.max(lo * c, Math.min(hi * c, d));
    drag.off = cl / c;
    const p = drag.p;
    place(drag.el, p, p.x * cellPx() + (drag.ax === 'x' ? cl : 0), p.y * cellPxY() + (drag.ax === 'y' ? cl : 0));
    if ((d < lo * c - 12 || d > hi * c + 12) && !drag.bumped) { drag.bumped = true; sfx.bump(); }
  }
  function onUp() {
    if (!drag) return;
    const { p, el } = drag;
    el.classList.remove('dragging');
    el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onUp);
    const cells = Math.round(drag.off || 0);
    const ax = drag.ax; drag = null;
    if (p.isPlayer && !(cells && p.x + cells === N - p.width)) setTimeout(() => el.classList.remove('walking'), 200);
    if (!commitMove(p, ax === 'x' ? cells : 0, ax === 'y' ? cells : 0)) place(el, p);
  }

  // ── keyboard (laptop) ──────────────────────────────────────────
  function selectPiece(p) {
    if (selected && selected.el) selected.el.classList.remove('selected');
    selected = p; if (p && p.el) p.el.classList.add('selected');
  }
  document.addEventListener('keydown', (e) => {
    if (document.querySelector('.auth.open')) return;
    if (document.querySelector('.modal.open')) { if (e.key === 'Escape') closeAll(); return; }
    if (e.key === 'z' || e.key === 'Z') return doUndo();
    if (e.key === 'Tab') { e.preventDefault(); const mv = pieces.filter((q) => q.direction !== 'fixed'); const i = mv.indexOf(selected); selectPiece(mv[(i + 1) % mv.length]); return; }
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!dir || solved) return;
    e.preventDefault();
    if (!selected) selectPiece(pieces[0]);
    const p = selected, ax = dir[0] ? 'x' : 'y';
    if (!canAxis(p, ax)) { p.el.classList.add('bump'); setTimeout(() => p.el.classList.remove('bump'), 260); sfx.bump(); return; }
    const [lo, hi] = range(p, ax); const step = dir[0] || dir[1];
    if ((step < 0 && lo < 0) || (step > 0 && hi > 0)) commitMove(p, dir[0], dir[1], true);
    else { p.el.classList.add('bump'); setTimeout(() => p.el.classList.remove('bump'), 260); sfx.bump(); }
  });

  // ── undo / reset / skip ────────────────────────────────────────
  function doUndo() {
    if (!undo.length || undosLeft <= 0 || solved) return;
    restore(undo.pop()); undosLeft--; track.undos++; lastKeyMove = null; hud(); rememberBoard();
  }
  function doReset() {
    if (limit(save.resetsLeft) <= 0 || solved) return;
    if (!isAdmin()) { save.resetsLeft--; persist(); }
    const keepTrack = track; keepTrack.resets++;
    loadLevel(cur); track = Object.assign(newTrack(), { startedAt: keepTrack.startedAt, resets: keepTrack.resets, undos: keepTrack.undos });
    resetUsed = true; hud();
    if (isTeam()) API.call('useReset', { token: me.token, level: cur }).then((r) => { save.resetsLeft = r.resetsLeft; persist(); hud(); }).catch(handleApiError);
    toast(isAdmin() ? 'Level reset' : `Level reset · ${save.resetsLeft} reset${save.resetsLeft === 1 ? '' : 's'} left`);
  }
  function doSkip() {
    const lvl = LEVELS[cur];
    if (lvl.isDemo) return loadLevel(1);
    if (limit(save.skipsLeft) <= 0 || cur >= LEVELS.length - 1) return;
    if (!isAdmin()) save.skipsLeft--;
    save.done[cur] = true; save.stars[cur] = Math.max(save.stars[cur] || 0, 1);
    save.unlocked = Math.max(save.unlocked, cur + 1); persist();
    report(lvl, { skipped: true, stars: 1 });
    loadLevel(cur + 1); toast(isAdmin() ? 'Skipped' : `Skipped · ${save.skipsLeft} skip${save.skipsLeft === 1 ? '' : 's'} left`);
  }

  // ── win ────────────────────────────────────────────────────────
  function starsFor(lvl, m) {
    let s = m <= lvl.par ? 3 : m <= lvl.par + Math.max(2, Math.ceil(lvl.par * 0.4)) ? 2 : 1;
    if (resetUsed) s = Math.max(1, s - 1);
    return s;
  }
  function win() {
    solved = true; stopTimer(); selectPiece(null);
    const lvl = LEVELS[cur], p = pieces[0], el = p.el;
    const st = starsFor(lvl, moves);
    save.done[cur] = true;
    save.stars[cur] = Math.max(save.stars[cur] || 0, st);
    save.best[cur] = Math.min(save.best[cur] || 999, moves);
    save.totalMoves += moves;
    save.unlocked = Math.max(save.unlocked, cur + 1);
    save.last = { level: Math.min(cur + 1, LEVELS.length - 1) };
    persist(); hud();
    report(lvl, { skipped: false, stars: st });
    el.classList.add('walking'); el.style.transition = 'transform 1s linear';
    winTimers.push(setTimeout(() => place(el, p, (N + 0.4) * cellPx(), p.y * cellPxY()), 30));
    winTimers.push(setTimeout(() => { el.innerHTML = generate3DPieceSVG(p, 'win'); el.classList.remove('walking'); }, 1000));
    sfx.win(); confetti();
    winTimers.push(setTimeout(() => {
      if (cur === LEVELS.length - 1) return finale();
      $('win-title').textContent = lvl.isDemo ? 'Tutorial complete!' : `Level ${pad(lvl.id)} cleared!`;
      $('win-stars').innerHTML = [1, 2, 3].map((i) => `<i class="${i <= st ? 'on' : ''}">★</i>`).join('');
      const behindNames = isTeam() ? mates.filter((m) => m.name.toLowerCase() !== me.player.toLowerCase() && m.completed < cur).map((m) => esc(m.name)) : [];
      $('win-text').innerHTML = `${moves} move${moves === 1 ? '' : 's'} · par ${lvl.par} · ${fmt(secs)}` + (moves <= lvl.par ? '<br><b style="color:#4ade80">Perfect — you matched the best solution!</b>' : '')
        + (behindNames.length ? `<br><span style="color:#ffe7a0">Team tip: ${behindNames.join(', ')} ${behindNames.length > 1 ? 'are' : 'is'} behind you. The team only moves up when everyone clears the level. Go and help!</span>` : '');
      open('m-win');
    }, 1250));
  }
  function finale() {
    const stars = Object.entries(save.stars).filter(([k]) => +k > 0).reduce((a, [, v]) => a + v, 0);
    $('f-stars').textContent = `${stars} / ${(LEVELS.length - 1) * 3}`;
    $('f-moves').textContent = save.totalMoves;
    open('m-final');
  }
  function confetti() {
    const box = $('confetti'); box.innerHTML = '';
    const cols = ['#f5c542', '#ffe7a0', '#ff5b8a', '#7dd3fc', '#ffffff', '#a78bfa'];
    for (let i = 0; i < 90; i++) {
      const c = document.createElement('i');
      c.style.left = Math.random() * 100 + 'vw'; c.style.background = cols[i % cols.length];
      c.style.setProperty('--dx', (Math.random() * 200 - 100) + 'px');
      c.style.animationDelay = Math.random() * 0.6 + 's'; c.style.animationDuration = 1.8 + Math.random() * 1.4 + 's';
      box.appendChild(c);
    }
    setTimeout(() => (box.innerHTML = ''), 3600);
  }

  // ── reporting to the Google Sheet (teams only) ─────────────────
  const OUTBOX = () => 'gm-outbox:' + me.player.toLowerCase();
  function report(lvl, extra) {
    if (!isTeam()) return;
    const now = Date.now();
    const payload = Object.assign({
      level: lvl.id, title: lvl.title, difficulty: difficulty(lvl).name, par: lvl.par, moves,
      timeSec: Math.round((now - track.startedAt) / 1000), targetSec: targetOf(lvl),
      firstMoveSec: track.firstMoveAt ? Math.round((track.firstMoveAt - track.startedAt) / 1000) : 0,
      undos: track.undos, resets: track.resets, boyMoves: track.boyMoves, piecesTouched: track.touched.size,
      reversals: track.reversals, startedAt: new Date(track.startedAt).toISOString(), id: now + '-' + lvl.id,
    }, extra);
    let box = [];
    try { box = JSON.parse(localStorage.getItem(OUTBOX())) || []; } catch (e) {}
    box.push(payload);
    try { localStorage.setItem(OUTBOX(), JSON.stringify(box)); } catch (e) {}
    flushOutbox();
  }
  let flushing = false;
  async function flushOutbox() {
    if (!isTeam() || flushing) return;
    let box = [];
    try { box = JSON.parse(localStorage.getItem(OUTBOX())) || []; } catch (e) {}
    if (!box.length) return;
    flushing = true;
    try {
      while (box.length) {
        const item = box[0];
        try {
          const r = await API.call('levelDone', Object.assign({ token: me.token }, item));
          if (r.progress) { save.resetsLeft = r.progress.resetsLeft; save.skipsLeft = r.progress.skipsLeft; persist(); hud(); }
          if (r.teammates) setMates(r.teammates);
        } catch (err) {
          if (err.code === 'USER') { toast('⚠ ' + err.message); } // e.g. no skips left: drop it
          else { handleApiError(err); break; }                  // network: keep and retry later
        }
        box.shift();
        try { localStorage.setItem(OUTBOX(), JSON.stringify(box)); } catch (e) {}
      }
      setSync(box.length ? `${box.length} result(s) waiting to sync` : 'All results saved to the sheet ✓');
    } finally { flushing = false; }
  }
  function sendHeartbeat() {
    if (!isTeam()) return;
    API.call('heartbeat', { token: me.token, level: cur, moves, elapsed: secs, status: solved ? 'cleared' : 'playing' })
      .then((r) => { if (r && r.teammates) setMates(r.teammates); setSync('Live sync ✓ ' + new Date().toLocaleTimeString()); })
      .catch(handleApiError);
    flushOutbox();
  }
  let hbTimer = null;
  function startHeartbeat() { stopHeartbeat(); if (isTeam()) hbTimer = setInterval(sendHeartbeat, CFG.HEARTBEAT_MS || 10000); }
  function stopHeartbeat() { clearInterval(hbTimer); hbTimer = null; }
  function setSync(t) { const el = $('u-sync'); if (el) el.textContent = t; }
  function handleApiError(err) {
    if (err && err.code === 'AUTH') { toast('Session expired — please log in again'); logout(true); return; }
    setSync('Offline — results will sync when the connection is back');
  }

  // ── timer ──────────────────────────────────────────────────────
  function startTimer() { if (timer) return; timer = setInterval(() => { secs++; $('st-time').textContent = fmt(secs); }, 1000); }
  function stopTimer() { clearInterval(timer); timer = null; }

  // ── modals ─────────────────────────────────────────────────────
  function open(id) { closeAll(); if (id === 'm-levels') buildLevelGrid(); $(id).classList.add('open'); }
  function closeAll() { document.querySelectorAll('.modal.open').forEach((m) => m.classList.remove('open')); }
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closeAll));
  document.querySelectorAll('.modal').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m && m.id !== 'm-win') closeAll(); }));
  function buildLevelGrid() {
    const g = $('level-grid'); g.innerHTML = '';
    LEVELS.forEach((l, i) => {
      const locked = isLocked(i);
      const b = document.createElement('button');
      b.className = 'lv' + (i === cur ? ' current' : '') + (save.done[i] ? ' done' : '') + (locked ? ' locked' : '');
      const s = save.stars[i] || 0;
      b.innerHTML = `<b>${l.isDemo ? '★' : locked ? '🔒' : pad(l.id)}</b><small>${l.isDemo ? 'Tutorial' : difficulty(l).name}</small><span class="st">${[1, 2, 3].map((k) => `<i class="${k <= s ? 'on' : ''}">★</i>`).join('')}</span>`;
      b.addEventListener('click', () => !locked && loadLevel(i));
      g.appendChild(b);
    });
  }

  // ── teammates: the team is only as far as its last member ──────
  function setMates(list) {
    mates = Array.isArray(list) ? list : [];
    const box = $('team-strip');
    if (!box) return;
    box.style.display = isTeam() && mates.length ? '' : 'none';
    box.innerHTML = isTeam() && mates.length ? teamHtml(false) : '';
  }
  function teamHtml(long) {
    if (!mates.length) return '';
    const teamLevel = Math.min(...mates.map((m) => m.completed));
    const behind = mates.filter((m) => m.completed === teamLevel);
    const meKey = me.player.toLowerCase();
    const rows = mates.map((m) => {
      const isMe = m.name.toLowerCase() === meKey;
      const st = m.online ? `<i class="dot on"></i>` : `<i class="dot"></i>`;
      return `<span class="mate${isMe ? ' me' : ''}${m.completed === teamLevel && mates.length > 1 ? ' low' : ''}">${st}${esc(isMe ? 'You' : m.name)} <b>${m.completed}</b></span>`;
    }).join('');
    const meRow = mates.find((m) => m.name.toLowerCase() === meKey);
    let tip = '';
    if (mates.length > 1 && meRow) {
      if (meRow.completed > teamLevel) tip = `You're ahead. Help ${behind.filter((m) => m.name.toLowerCase() !== meKey).map((m) => esc(m.name)).join(', ')} so the team moves up.`;
      else if (mates.some((m) => m.completed > meRow.completed)) tip = 'Stuck? Ask a teammate who has already cleared this level.';
      else tip = 'Team level moves only when every member clears a level.';
    }
    return `<div class="ts-head"><span>👥 ${esc(me.team)}</span><span class="ts-level">Team level <b>${teamLevel}</b>/15</span></div>
      <div class="ts-mates">${rows}</div>${tip ? `<div class="ts-tip">${tip}</div>` : ''}${long ? '<p class="ts-note">Numbers show levels completed. Team score = the lowest number in the team.</p>' : ''}`;
  }

  // ── login / register / admin ───────────────────────────────────
  const authEl = $('auth'), msg = $('auth-msg');
  function showAuth(tab = 'login') {
    stopHeartbeat();
    authEl.classList.add('open'); $('admin-choice').classList.remove('open');
    switchTab(tab);
    $('offline-note').classList.toggle('show', !API.online());
  }
  function switchTab(tab) {
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === tab));
    document.querySelectorAll('.pane').forEach((p) => p.classList.toggle('on', p.dataset.pane === tab));
    msg.textContent = ''; msg.className = 'auth-msg';
  }
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => switchTab(t.dataset.tab)));
  function buildMemberInputs() {
    const n = +$('r-count').value, box = $('r-members');
    const old = [...box.querySelectorAll('input')].map((i) => i.value);
    box.innerHTML = '';
    for (let i = 0; i < n; i++) {
      const lab = document.createElement('label');
      lab.innerHTML = `Member ${i + 1}<input required maxlength="40" placeholder="Name ${i + 1}">`;
      lab.querySelector('input').value = old[i] || '';
      box.appendChild(lab);
    }
  }
  $('r-count').addEventListener('change', buildMemberInputs);
  buildMemberInputs();

  async function busy(btn, fn) {
    btn.disabled = true; const t = btn.textContent; btn.textContent = 'Please wait…';
    try { await fn(); } catch (err) { msg.className = 'auth-msg'; msg.textContent = err.code === 'OFFLINE' ? 'Backend not connected yet. Use “Practice offline” or add the Apps Script URL in config.js.' : err.message; }
    finally { btn.disabled = false; btn.textContent = t; }
  }
  $('f-login').addEventListener('submit', (e) => {
    e.preventDefault();
    busy($('l-go'), async () => {
      const r = await API.call('login', { id: $('l-id').value.trim(), password: $('l-pw').value });
      enter(r);
    });
  });
  $('f-register').addEventListener('submit', (e) => {
    e.preventDefault();
    const members = [...$('r-members').querySelectorAll('input')].map((i) => i.value.trim());
    if (members.some((m) => !m)) { msg.textContent = 'Please enter every member\'s name.'; return; }
    busy($('r-go'), async () => {
      const r = await API.call('register', { team: $('r-team').value.trim(), count: members.length, members });
      $('f-register').reset(); buildMemberInputs();
      switchTab('login');
      $('l-id').value = r.members[0] || ''; $('l-pw').value = '';
      msg.className = 'auth-msg ok';
      msg.innerHTML = `Team <b>${esc(r.team)}</b> is registered! Each member now logs in on their own phone or laptop with <b>their own name</b> (${r.members.map(esc).join(', ')}) and password <b>${esc(r.password || '1234')}</b>.`;
    });
  });
  $('btn-offline').addEventListener('click', () => { API.session.clear(); enter({ role: 'guest', team: 'Guest' }); });

  function enter(r, fresh) {
    mode = r.role; me = { player: r.player || 'Guest', team: r.team || '', token: r.token, members: r.members || [] };
    if (mode !== 'guest') API.session.set({ token: r.token, role: r.role, player: me.player, team: me.team, members: me.members });
    document.body.classList.toggle('is-admin', isAdmin());
    document.body.classList.toggle('is-player', isTeam());
    $('user-name').innerHTML = isAdmin() ? 'Admin<span class="role-badge">∞</span>' : esc(me.player);
    setMates(r.teammates || []);
    loadSave();
    if (isTeam()) applyServerProgress(r.progress);
    authEl.classList.remove('open');
    if (isAdmin()) { $('admin-choice').classList.add('open'); return; }
    startGame(fresh);
  }
  function startGame(fresh) {
    $('admin-choice').classList.remove('open');
    const first = !Object.keys(save.done).length && !(save.last && save.last.moves);
    const last = save.last;
    const frontier = first ? 0 : Math.min(save.unlocked, LEVELS.length - 1);
    // Admin: the level it was last on. Team: the furthest level it has reached (its last level).
    let target = frontier;
    if (last && last.level != null && (isAdmin() || last.level === frontier)) target = last.level;
    loadLevel(target);
    const resumed = resumeBoard(last);
    if (!first && !fresh) toast(resumed ? `Welcome back! Continuing Level ${pad(target)} from move ${moves}` : `Welcome back! Continuing from Level ${pad(target)}`);
    if (first && !isAdmin()) setTimeout(() => open('m-help'), 300);
    startHeartbeat(); flushOutbox();
  }
  $('go-game').addEventListener('click', () => startGame());
  // admin's Dashboard buttons: carry the login to the dashboard page once
  [$('btn-dash'), document.querySelector('#admin-choice a.choice-btn')].forEach((a) => a && a.addEventListener('click', () => API.session.handoff()));
  async function logout(silent) {
    const s = API.session.get();
    stopHeartbeat(); stopTimer();
    if (s && s.token && !silent) API.call('logout', { token: s.token }).catch(() => {});
    API.session.clear();
    mode = 'guest'; me = { player: 'Guest', team: '', members: [] }; setMates([]);
    document.body.classList.remove('is-admin', 'is-player');
    closeAll(); showAuth('login');
  }
  $('btn-logout').addEventListener('click', () => logout());
  $('admin-logout').addEventListener('click', () => logout());
  $('btn-user').addEventListener('click', () => {
    $('u-title').textContent = isAdmin() ? 'Admin' : me.player;
    $('u-members').innerHTML = isAdmin() ? 'All levels unlocked · unlimited undo, reset and skip. Admin play is not recorded.'
      : mode === 'guest' ? 'Offline practice — nothing is saved to the sheet.'
      : `<b>Team:</b> ${esc(me.team)}<br>${teamHtml(true)}`;
    if (mode === 'guest') $('btn-logout').textContent = 'Back to login'; else $('btn-logout').textContent = 'Log out';
    open('m-user');
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sendHeartbeat(); });

  // ── wire buttons ───────────────────────────────────────────────
  $('btn-undo').addEventListener('click', doUndo);
  $('btn-reset').addEventListener('click', doReset);
  $('btn-skip').addEventListener('click', doSkip);
  $('btn-levels').addEventListener('click', () => open('m-levels'));
  $('btn-help').addEventListener('click', () => open('m-help'));
  $('btn-sound').addEventListener('click', () => { save.sound = !save.sound; persist(); hud(); });
  $('btn-next').addEventListener('click', () => loadLevel(cur + 1));
  $('btn-replay').addEventListener('click', () => loadLevel(cur));
  $('btn-restart').addEventListener('click', () => { if (isTeam()) { loadLevel(1); return; } const snd = save.sound; save = blank(); save.sound = snd; persist(); loadLevel(0); });
  $('btn-final-levels').addEventListener('click', () => open('m-levels'));

  // ── boot ───────────────────────────────────────────────────────
  loadSave(); loadLevel(0);
  (async () => {
    const s = API.session.get();
    if (!s || !s.token || !API.online()) return showAuth('login');
    try {
      const r = await API.call('state', { token: s.token });
      enter(Object.assign({}, r, { token: s.token, members: r.members || s.members }));
    } catch (err) {
      if (err.code === 'AUTH') { API.session.clear(); showAuth('login'); }
      else { // network down: continue with the cached session, sync later
        enter({ role: s.role, player: s.player, team: s.team, token: s.token, members: s.members });
        setSync('Offline — results will sync when the connection is back');
      }
    }
  })();

  // test / automation hook
  window.TGM = {
    get level() { return cur; }, get moves() { return moves; }, get solved() { return solved; }, get mode() { return mode; },
    pieces: () => pieces.map(({ id, x, y, width, height, direction, type }) => ({ id, x, y, width, height, direction, type })),
    load: (i) => { if (!isAdmin()) save.unlocked = Math.max(save.unlocked, i); loadLevel(i); },
    closeModals: closeAll, heartbeat: sendHeartbeat,
  };
})();
