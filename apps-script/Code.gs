/**
 * THE GOLDEN MOVE — Google Apps Script backend
 * Google Sheet = database. Deploy as Web App (Execute as: Me, Who has access: Anyone).
 *
 * Tabs (auto-created with headers on first use):
 *   Teams     one row per registered team
 *   LevelLog  one row per finished (or skipped) level
 *   Live      one row per team, refreshed by the game every 10 s
 *   Sessions  login / register / logout history
 */

var SETTINGS = {
  SPREADSHEET_ID: '13ltzhwkqkN82F5kgzWFzwcuNEdtvND3oItLnDVWFgWc',
  ADMIN_ID: 'admin',
  ADMIN_PASSWORD: 'admin@2026',
  DEFAULT_TEAM_PASSWORD: '1234',
  MAX_MEMBERS: 6,
  TEAM_RESETS: 2,          // per team, whole game
  TEAM_SKIPS: 2,           // per team, whole game
  TOKEN_SECONDS: 21600     // 6 hours (CacheService maximum)
};

var HEADERS = {
  Teams: ['TeamName', 'Password', 'MembersCount', 'Members', 'RegisteredAt', 'LastLogin', 'LastSeen',
          'CurrentLevel', 'LevelsCleared', 'Stars', 'TotalMoves', 'TotalTimeSec', 'UndosUsed', 'ResetsUsed', 'SkipsUsed', 'Status'],
  LevelLog: ['Timestamp', 'TeamName', 'MembersCount', 'Level', 'Title', 'Difficulty', 'Par', 'Moves', 'ExtraMoves', 'Efficiency',
             'TimeSec', 'TargetSec', 'FirstMoveSec', 'Undos', 'Resets', 'Skipped', 'Stars', 'BoyMoves', 'PiecesTouched', 'Reversals',
             'StartedAt', 'FinishedAt'],
  Live: ['TeamName', 'Level', 'Moves', 'ElapsedSec', 'Status', 'UpdatedAt'],
  Sessions: ['Timestamp', 'TeamName', 'Role', 'Event', 'Detail']
};

/* ───────────────────────── HTTP entry points ───────────────────────── */

function doGet(e) {
  return out_({ ok: true, service: 'the-golden-move', time: new Date() });
}

function doPost(e) {
  var req;
  try { req = JSON.parse(e && e.postData && e.postData.contents || '{}'); }
  catch (err) { return out_({ ok: false, error: 'Bad request' }); }
  var fn = ACTIONS[req.action];
  if (!fn) return out_({ ok: false, error: 'Unknown action' });
  try {
    var res = fn(req) || {};
    res.ok = true;
    return out_(res);
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err), code: err && err.code || 'ERROR' });
  }
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ───────────────────────── actions ───────────────────────── */

var ACTIONS = {
  register: function (req) {
    var name = cleanName_(req.team);
    if (!name) throw fail_('Enter a team name.');
    if (name.toLowerCase() === SETTINGS.ADMIN_ID) throw fail_('That team name is reserved.');
    var members = (req.members || []).map(cleanName_).filter(function (m) { return m; });
    var count = Number(req.count || members.length);
    if (count < 1 || count > SETTINGS.MAX_MEMBERS) throw fail_('Members must be between 1 and ' + SETTINGS.MAX_MEMBERS + '.');
    if (members.length !== count) throw fail_('Enter the name of every member.');
    return withLock_(function () {
      if (findTeam_(name)) throw fail_('Team "' + name + '" is already registered. Please log in.');
      var now = new Date();
      sheet_('Teams').appendRow([safe_(name), "'" + SETTINGS.DEFAULT_TEAM_PASSWORD, count, safe_(members.join(', ')), now, now, now,
                                 1, 0, 0, 0, 0, 0, 0, 0, 'online']);
      logSession_(name, 'team', 'register', count + ' members');
      return session_(name, 'team');
    });
  },

  login: function (req) {
    var id = String(req.id || '').trim();
    var pw = String(req.password || '');
    if (id.toLowerCase() === SETTINGS.ADMIN_ID) {
      if (pw !== SETTINGS.ADMIN_PASSWORD) throw fail_('Wrong admin password.');
      logSession_('admin', 'admin', 'login', '');
      return session_('admin', 'admin');
    }
    var t = findTeam_(id);
    if (!t) throw fail_('Team not found. Please register first.');
    if (String(t.obj.Password).replace(/^'/, '') !== pw) throw fail_('Wrong password.');
    return withLock_(function () {
      var t2 = findTeam_(id);
      setCells_('Teams', t2.row, { LastLogin: new Date(), LastSeen: new Date(), Status: 'online' });
      logSession_(t2.obj.TeamName, 'team', 'login', '');
      return session_(t2.obj.TeamName, 'team');
    });
  },

  state: function (req) {
    var s = auth_(req);
    return s.role === 'admin' ? { role: 'admin', team: 'admin' } : session_(s.team, 'team', req.token);
  },

  logout: function (req) {
    var s = auth_(req);
    CacheService.getScriptCache().remove('tok_' + req.token);
    if (s.role === 'team') withLock_(function () {
      upsertLive_(s.team, { Status: 'offline', UpdatedAt: new Date() });
      var t = findTeam_(s.team); if (t) setCells_('Teams', t.row, { Status: 'offline' });
      logSession_(s.team, 'team', 'logout', '');
    });
    return {};
  },

  heartbeat: function (req) {
    var s = auth_(req);
    if (s.role !== 'team') return {};
    return withLock_(function () {
      var now = new Date();
      upsertLive_(s.team, { Level: num_(req.level), Moves: num_(req.moves), ElapsedSec: num_(req.elapsed),
                            Status: String(req.status || 'playing').slice(0, 20), UpdatedAt: now });
      var t = findTeam_(s.team);
      if (t) setCells_('Teams', t.row, { LastSeen: now, CurrentLevel: num_(req.level), Status: 'online' });
      return {};
    });
  },

  useReset: function (req) {
    var s = auth_(req);
    if (s.role === 'admin') return { resetsLeft: -1 };
    return withLock_(function () {
      var t = findTeam_(s.team);
      var used = num_(t.obj.ResetsUsed);
      if (used >= SETTINGS.TEAM_RESETS) throw fail_('No resets left.');
      setCells_('Teams', t.row, { ResetsUsed: used + 1 });
      return { resetsLeft: SETTINGS.TEAM_RESETS - used - 1 };
    });
  },

  levelDone: function (req) {
    var s = auth_(req);
    if (s.role === 'admin') return { saved: false };
    return withLock_(function () {
      var t = findTeam_(s.team);
      var skipped = !!req.skipped;
      if (skipped) {
        var su = num_(t.obj.SkipsUsed);
        if (su >= SETTINGS.TEAM_SKIPS) throw fail_('No skips left.');
        setCells_('Teams', t.row, { SkipsUsed: su + 1 });
      }
      var par = num_(req.par), moves = num_(req.moves);
      var now = new Date();
      sheet_('LevelLog').appendRow([
        now, t.obj.TeamName, num_(t.obj.MembersCount), num_(req.level), safe_(String(req.title || '')),
        safe_(String(req.difficulty || '')), par, moves, skipped ? '' : Math.max(0, moves - par),
        skipped || !moves ? '' : Math.round(par / moves * 1000) / 1000,
        num_(req.timeSec), num_(req.targetSec), num_(req.firstMoveSec), num_(req.undos), num_(req.resets),
        skipped ? 'TRUE' : 'FALSE', num_(req.stars), num_(req.boyMoves), num_(req.piecesTouched), num_(req.reversals),
        req.startedAt ? new Date(req.startedAt) : '', now
      ]);
      recomputeTeam_(t.obj.TeamName);
      upsertLive_(t.obj.TeamName, { Level: num_(req.level) + 1, Moves: 0, ElapsedSec: 0, Status: skipped ? 'skipped' : 'cleared', UpdatedAt: now });
      return { saved: true, progress: progress_(t.obj.TeamName) };
    });
  },

  dashboard: function (req) {
    var s = auth_(req);
    if (s.role !== 'admin') throw fail_('Admin only.');
    var teams = rows_('Teams').map(function (r) { delete r.Password; return r; });
    return { serverTime: new Date(), teams: teams, log: rows_('LevelLog'), live: rows_('Live'),
             limits: { resets: SETTINGS.TEAM_RESETS, skips: SETTINGS.TEAM_SKIPS } };
  }
};

/* ───────────────────────── sessions ───────────────────────── */

function session_(team, role, existingToken) {
  var token = existingToken || Utilities.getUuid();
  CacheService.getScriptCache().put('tok_' + token, JSON.stringify({ team: team, role: role }), SETTINGS.TOKEN_SECONDS);
  var res = { token: token, role: role, team: team };
  if (role === 'team') {
    var t = findTeam_(team);
    res.members = String(t.obj.Members || '').split(/\s*,\s*/).filter(String);
    res.progress = progress_(team);
  }
  return res;
}

function auth_(req) {
  var raw = req.token && CacheService.getScriptCache().get('tok_' + req.token);
  if (!raw) { var e = fail_('Session expired. Please log in again.'); e.code = 'AUTH'; throw e; }
  return JSON.parse(raw);
}

function progress_(team) {
  var t = findTeam_(team);
  var levels = {};
  rows_('LevelLog').forEach(function (r) {
    if (String(r.TeamName).toLowerCase() !== String(team).toLowerCase()) return;
    var L = num_(r.Level), sk = String(r.Skipped).toUpperCase() === 'TRUE';
    var cur = levels[L] || { stars: 0, best: null, skipped: sk };
    cur.stars = Math.max(cur.stars, num_(r.Stars));
    if (!sk) { cur.best = cur.best == null ? num_(r.Moves) : Math.min(cur.best, num_(r.Moves)); cur.skipped = false; }
    levels[L] = cur;
  });
  return {
    levels: levels,
    resetsLeft: Math.max(0, SETTINGS.TEAM_RESETS - num_(t && t.obj.ResetsUsed)),
    skipsLeft: Math.max(0, SETTINGS.TEAM_SKIPS - num_(t && t.obj.SkipsUsed))
  };
}

function recomputeTeam_(team) {
  var t = findTeam_(team);
  var cleared = {}, stars = {}, moves = 0, time = 0, undos = 0;
  rows_('LevelLog').forEach(function (r) {
    if (String(r.TeamName).toLowerCase() !== String(team).toLowerCase()) return;
    var L = num_(r.Level);
    cleared[L] = true;
    stars[L] = Math.max(stars[L] || 0, num_(r.Stars));
    moves += num_(r.Moves); time += num_(r.TimeSec); undos += num_(r.Undos);
  });
  var lv = Object.keys(cleared).filter(function (k) { return Number(k) > 0; });
  var st = lv.reduce(function (a, k) { return a + stars[k]; }, 0);
  setCells_('Teams', t.row, { LevelsCleared: lv.length, Stars: st, TotalMoves: moves, TotalTimeSec: time, UndosUsed: undos,
                              CurrentLevel: Math.min(15, (lv.length ? Math.max.apply(null, lv.map(Number)) : 0) + 1) });
}

/* ───────────────────────── sheet helpers ───────────────────────── */

function ss_() { return SpreadsheetApp.openById(SETTINGS.SPREADSHEET_ID); }

function sheet_(name) {
  var ss = ss_();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, HEADERS[name].length).setValues([HEADERS[name]]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function rows_(name) {
  var sh = sheet_(name);
  var last = sh.getLastRow();
  if (last < 2) return [];
  var h = HEADERS[name];
  return sh.getRange(2, 1, last - 1, h.length).getValues().map(function (v) {
    var o = {}; h.forEach(function (k, i) { o[k] = v[i]; }); return o;
  });
}

function findTeam_(name) {
  var key = String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!key) return null;
  var list = rows_('Teams');
  for (var i = 0; i < list.length; i++) {
    if (String(list[i].TeamName).replace(/^'/, '').trim().toLowerCase() === key) return { row: i + 2, obj: list[i] };
  }
  return null;
}

function setCells_(name, row, values) {
  var sh = sheet_(name), h = HEADERS[name];
  Object.keys(values).forEach(function (k) {
    var c = h.indexOf(k);
    if (c >= 0) sh.getRange(row, c + 1).setValue(values[k]);
  });
}

function upsertLive_(team, values) {
  var sh = sheet_('Live'), list = rows_('Live'), key = String(team).toLowerCase();
  for (var i = 0; i < list.length; i++) {
    if (String(list[i].TeamName).toLowerCase() === key) { setCells_('Live', i + 2, values); return; }
  }
  var h = HEADERS.Live;
  sh.appendRow(h.map(function (k) { return k === 'TeamName' ? team : (values[k] != null ? values[k] : ''); }));
}

function logSession_(team, role, event, detail) {
  sheet_('Sessions').appendRow([new Date(), team, role, event, detail]);
}

function withLock_(fn) {
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function cleanName_(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, 40); }
function safe_(s) { s = String(s); return /^[=+\-@]/.test(s) ? "'" + s : s; }   // never let a name become a formula
function num_(v) { var n = Number(v); return isFinite(n) ? n : 0; }
function fail_(msg) { var e = new Error(msg); e.code = 'USER'; return e; }

/** Run once from the editor to create all tabs with headers. */
function setup() { Object.keys(HEADERS).forEach(sheet_); }
