/**
 * THE GOLDEN MOVE — Google Apps Script backend (v2: team activity, every member plays)
 * Google Sheet = database. Deploy as Web App (Execute as: Me, Who has access: Anyone).
 *
 * How it works
 *   - A team registers once: team name + every member's name.
 *   - Each member logs in with THEIR OWN NAME and the password 1234, and plays on their own device.
 *   - Team score = the fewest levels completed by any member (the team is only as far as its last member).
 *
 * Tabs (auto-created with headers on first use)
 *   Teams     one row per team (TeamLevel = minimum levels completed by any member)
 *   Players   one row per member
 *   LevelLog  one row per finished (or skipped) level, per member
 *   Live      one row per member, refreshed by the game every 10 s
 *   Sessions  register / login / logout history
 */

var SETTINGS = {
  SPREADSHEET_ID: '13ltzhwkqkN82F5kgzWFzwcuNEdtvND3oItLnDVWFgWc',
  ADMIN_ID: 'admin',
  ADMIN_PASSWORD: 'admin@2026',
  DEFAULT_PASSWORD: '1234',
  MAX_MEMBERS: 6,
  PLAYER_RESETS: 2,        // per member, whole game
  PLAYER_SKIPS: 2,         // per member, whole game
  TOTAL_LEVELS: 15,
  TOKEN_SECONDS: 21600     // 6 hours (CacheService maximum)
};

var HEADERS = {
  Teams: ['TeamName', 'MembersCount', 'Members', 'RegisteredAt', 'TeamLevel', 'BestMemberLevel', 'LastSeen'],
  Players: ['PlayerName', 'TeamName', 'Password', 'RegisteredAt', 'LastLogin', 'LastSeen', 'CurrentLevel', 'LevelsCompleted',
            'LevelsSkipped', 'Stars', 'TotalMoves', 'TotalTimeSec', 'UndosUsed', 'ResetsUsed', 'SkipsUsed', 'Status'],
  LevelLog: ['Timestamp', 'PlayerName', 'TeamName', 'MembersCount', 'Level', 'Title', 'Difficulty', 'Par', 'Moves', 'ExtraMoves',
             'Efficiency', 'TimeSec', 'TargetSec', 'FirstMoveSec', 'Undos', 'Resets', 'Skipped', 'Stars', 'BoyMoves',
             'PiecesTouched', 'Reversals', 'StartedAt', 'FinishedAt'],
  Live: ['PlayerName', 'TeamName', 'Level', 'Moves', 'ElapsedSec', 'Status', 'UpdatedAt'],
  Sessions: ['Timestamp', 'PlayerName', 'TeamName', 'Role', 'Event', 'Detail']
};

/* ───────────────────────── HTTP entry points ───────────────────────── */

function doGet(e) {
  return out_({ ok: true, service: 'the-golden-move', version: 2, time: new Date() });
}

function doPost(e) {
  var req;
  try { req = JSON.parse(e && e.postData && e.postData.contents || '{}'); }
  catch (err) { return out_({ ok: false, error: 'Bad request' }); }
  var fn = ACTIONS[req.action];
  if (!fn) return out_({ ok: false, error: 'Unknown action' });
  try {
    var res = fn(req) || {};
    res.ok = true; res.version = 2;
    return out_(res);
  } catch (err) {
    return out_({ ok: false, error: String(err && err.message || err), code: err && err.code || 'ERROR', version: 2 });
  }
}

function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/* ───────────────────────── actions ───────────────────────── */

var ACTIONS = {
  register: function (req) {
    var team = cleanName_(req.team);
    if (!team) throw fail_('Enter a team name.');
    if (team.toLowerCase() === SETTINGS.ADMIN_ID) throw fail_('That team name is reserved.');
    var members = (req.members || []).map(cleanName_);
    var count = Number(req.count || members.length);
    if (count < 1 || count > SETTINGS.MAX_MEMBERS) throw fail_('Members must be between 1 and ' + SETTINGS.MAX_MEMBERS + '.');
    if (members.length !== count || members.some(function (m) { return !m; })) throw fail_('Enter the name of every member.');
    var seen = {};
    members.forEach(function (m) {
      var k = m.toLowerCase();
      if (k === SETTINGS.ADMIN_ID) throw fail_('"' + m + '" cannot be used as a member name.');
      if (seen[k]) throw fail_('Two members have the same name "' + m + '". Add an initial to tell them apart.');
      seen[k] = true;
    });
    return withLock_(function () {
      if (findTeam_(team)) throw fail_('Team "' + team + '" is already registered. Members can log in with their own names.');
      members.forEach(function (m) {
        var p = findPlayer_(m);
        if (p) throw fail_('The name "' + m + '" is already used by a member of team "' + p.obj.TeamName + '". Add an initial or surname.');
      });
      var now = new Date();
      sheet_('Teams').appendRow([safe_(team), count, safe_(members.join(', ')), now, 0, 0, '']);
      members.forEach(function (m) {
        sheet_('Players').appendRow([safe_(m), safe_(team), "'" + SETTINGS.DEFAULT_PASSWORD, now, '', '', 1, 0, 0, 0, 0, 0, 0, 0, 0, 'registered']);
      });
      logSession_('', team, 'team', 'register', count + ' members: ' + members.join(', '));
      return { team: team, members: members, password: SETTINGS.DEFAULT_PASSWORD };
    });
  },

  login: function (req) {
    var id = cleanName_(req.id);
    var pw = String(req.password || '');
    if (id.toLowerCase() === SETTINGS.ADMIN_ID) {
      if (pw !== SETTINGS.ADMIN_PASSWORD) throw fail_('Wrong admin password.');
      logSession_('admin', '', 'admin', 'login', '');
      return session_('admin', '', 'admin');
    }
    var p = findPlayer_(id);
    if (!p) {
      if (findTeam_(id)) throw fail_('Please log in with your own name, not the team name.');
      throw fail_('Name not found. Ask your team to register you, or check the spelling.');
    }
    if (String(p.obj.Password).replace(/^'/, '') !== pw) throw fail_('Wrong password.');
    return withLock_(function () {
      var p2 = findPlayer_(id), now = new Date();
      setCells_('Players', p2.row, { LastLogin: now, LastSeen: now, Status: 'online' });
      logSession_(p2.obj.PlayerName, p2.obj.TeamName, 'player', 'login', '');
      return session_(String(p2.obj.PlayerName), String(p2.obj.TeamName), 'player');
    });
  },

  state: function (req) {
    var s = auth_(req);
    return s.role === 'admin' ? { role: 'admin', player: 'admin' } : session_(s.player, s.team, 'player', req.token);
  },

  logout: function (req) {
    var s = auth_(req);
    CacheService.getScriptCache().remove('tok_' + req.token);
    if (s.role === 'player') withLock_(function () {
      upsertLive_(s.player, s.team, { Status: 'offline', UpdatedAt: new Date() });
      var p = findPlayer_(s.player); if (p) setCells_('Players', p.row, { Status: 'offline' });
      logSession_(s.player, s.team, 'player', 'logout', '');
    });
    return {};
  },

  heartbeat: function (req) {
    var s = auth_(req);
    if (s.role !== 'player') return {};
    return withLock_(function () {
      var now = new Date();
      upsertLive_(s.player, s.team, { Level: num_(req.level), Moves: num_(req.moves), ElapsedSec: num_(req.elapsed),
                                      Status: String(req.status || 'playing').slice(0, 20), UpdatedAt: now });
      var p = findPlayer_(s.player);
      if (p) setCells_('Players', p.row, { LastSeen: now, CurrentLevel: num_(req.level), Status: 'online' });
      var t = findTeam_(s.team); if (t) setCells_('Teams', t.row, { LastSeen: now });
      return { teammates: teammates_(s.team) };
    });
  },

  useReset: function (req) {
    var s = auth_(req);
    if (s.role === 'admin') return { resetsLeft: -1 };
    return withLock_(function () {
      var p = findPlayer_(s.player);
      var used = num_(p.obj.ResetsUsed);
      if (used >= SETTINGS.PLAYER_RESETS) throw fail_('No resets left.');
      setCells_('Players', p.row, { ResetsUsed: used + 1 });
      return { resetsLeft: SETTINGS.PLAYER_RESETS - used - 1 };
    });
  },

  levelDone: function (req) {
    var s = auth_(req);
    if (s.role === 'admin') return { saved: false };
    return withLock_(function () {
      var p = findPlayer_(s.player);
      var t = findTeam_(s.team);
      var skipped = !!req.skipped;
      if (skipped) {
        var su = num_(p.obj.SkipsUsed);
        if (su >= SETTINGS.PLAYER_SKIPS) throw fail_('No skips left.');
        setCells_('Players', p.row, { SkipsUsed: su + 1 });
      }
      var par = num_(req.par), moves = num_(req.moves), now = new Date();
      sheet_('LevelLog').appendRow([
        now, p.obj.PlayerName, p.obj.TeamName, t ? num_(t.obj.MembersCount) : 0, num_(req.level), safe_(String(req.title || '')),
        safe_(String(req.difficulty || '')), par, moves, skipped ? '' : Math.max(0, moves - par),
        skipped || !moves ? '' : Math.round(par / moves * 1000) / 1000,
        num_(req.timeSec), num_(req.targetSec), num_(req.firstMoveSec), num_(req.undos), num_(req.resets),
        skipped ? 'TRUE' : 'FALSE', num_(req.stars), num_(req.boyMoves), num_(req.piecesTouched), num_(req.reversals),
        req.startedAt ? new Date(req.startedAt) : '', now
      ]);
      recomputePlayer_(String(p.obj.PlayerName));
      recomputeTeam_(String(p.obj.TeamName));
      upsertLive_(s.player, s.team, { Level: num_(req.level) + 1, Moves: 0, ElapsedSec: 0, Status: skipped ? 'skipped' : 'cleared', UpdatedAt: now });
      return { saved: true, progress: progress_(s.player), teammates: teammates_(s.team) };
    });
  },

  dashboard: function (req) {
    var s = auth_(req);
    if (s.role !== 'admin') throw fail_('Admin only.');
    var players = rows_('Players').map(function (r) { delete r.Password; return r; });
    return { serverTime: new Date(), teams: rows_('Teams'), players: players, log: rows_('LevelLog'), live: rows_('Live'),
             limits: { resets: SETTINGS.PLAYER_RESETS, skips: SETTINGS.PLAYER_SKIPS } };
  }
};

/* ───────────────────────── sessions & progress ───────────────────────── */

function session_(player, team, role, existingToken) {
  var token = existingToken || Utilities.getUuid();
  CacheService.getScriptCache().put('tok_' + token, JSON.stringify({ player: player, team: team, role: role }), SETTINGS.TOKEN_SECONDS);
  var res = { token: token, role: role, player: player, team: team };
  if (role === 'player') {
    var t = findTeam_(team);
    res.members = t ? String(t.obj.Members || '').split(/\s*,\s*/).filter(String) : [];
    res.progress = progress_(player);
    res.teammates = teammates_(team);
  }
  return res;
}

function auth_(req) {
  var raw = req.token && CacheService.getScriptCache().get('tok_' + req.token);
  if (!raw) { var e = fail_('Session expired. Please log in again.'); e.code = 'AUTH'; throw e; }
  return JSON.parse(raw);
}

function progress_(player) {
  var p = findPlayer_(player);
  var levels = {}, key = String(player).toLowerCase();
  rows_('LevelLog').forEach(function (r) {
    if (String(r.PlayerName).toLowerCase() !== key) return;
    var L = num_(r.Level), sk = String(r.Skipped).toUpperCase() === 'TRUE';
    var cur = levels[L] || { stars: 0, best: null, skipped: sk };
    cur.stars = Math.max(cur.stars, num_(r.Stars));
    if (!sk) { cur.best = cur.best == null ? num_(r.Moves) : Math.min(cur.best, num_(r.Moves)); cur.skipped = false; }
    levels[L] = cur;
  });
  return {
    levels: levels,
    resetsLeft: Math.max(0, SETTINGS.PLAYER_RESETS - num_(p && p.obj.ResetsUsed)),
    skipsLeft: Math.max(0, SETTINGS.PLAYER_SKIPS - num_(p && p.obj.SkipsUsed))
  };
}

/** Every member of a team with their progress, so players can see who needs help. */
function teammates_(team) {
  var key = String(team).toLowerCase(), now = new Date();
  var live = {};
  rows_('Live').forEach(function (r) { live[String(r.PlayerName).toLowerCase()] = r; });
  return rows_('Players').filter(function (r) { return String(r.TeamName).toLowerCase() === key; }).map(function (r) {
    var l = live[String(r.PlayerName).toLowerCase()];
    var on = l && String(l.Status) !== 'offline' && (now - new Date(l.UpdatedAt)) < 30000;
    return { name: String(r.PlayerName), completed: num_(r.LevelsCompleted), skipped: num_(r.LevelsSkipped),
             level: on ? num_(l.Level) : num_(r.CurrentLevel), online: !!on, loggedIn: !!r.LastLogin };
  });
}

function recomputePlayer_(player) {
  var p = findPlayer_(player);
  var done = {}, skipped = {}, stars = {}, moves = 0, time = 0, undos = 0, key = String(player).toLowerCase();
  rows_('LevelLog').forEach(function (r) {
    if (String(r.PlayerName).toLowerCase() !== key) return;
    var L = num_(r.Level); if (L < 1) return;
    var sk = String(r.Skipped).toUpperCase() === 'TRUE';
    if (sk) skipped[L] = true; else done[L] = true;
    stars[L] = Math.max(stars[L] || 0, num_(r.Stars));
    moves += num_(r.Moves); time += num_(r.TimeSec); undos += num_(r.Undos);
  });
  var completed = Object.keys(done);
  var sk = Object.keys(skipped).filter(function (k) { return !done[k]; });
  var reached = completed.concat(sk).map(Number);
  var st = Object.keys(stars).reduce(function (a, k) { return a + stars[k]; }, 0);
  setCells_('Players', p.row, { LevelsCompleted: completed.length, LevelsSkipped: sk.length, Stars: st, TotalMoves: moves,
                                TotalTimeSec: time, UndosUsed: undos,
                                CurrentLevel: Math.min(SETTINGS.TOTAL_LEVELS, (reached.length ? Math.max.apply(null, reached) : 0) + 1) });
}

function recomputeTeam_(team) {
  var t = findTeam_(team); if (!t) return;
  var key = String(team).toLowerCase();
  var list = rows_('Players').filter(function (r) { return String(r.TeamName).toLowerCase() === key; })
    .map(function (r) { return num_(r.LevelsCompleted); });
  if (!list.length) return;
  setCells_('Teams', t.row, { TeamLevel: Math.min.apply(null, list), BestMemberLevel: Math.max.apply(null, list) });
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

function findIn_(name, col, value) {
  var key = String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!key) return null;
  var list = rows_(name);
  for (var i = 0; i < list.length; i++) {
    if (String(list[i][col]).replace(/^'/, '').trim().toLowerCase() === key) return { row: i + 2, obj: list[i] };
  }
  return null;
}
function findTeam_(name) { return findIn_('Teams', 'TeamName', name); }
function findPlayer_(name) { return findIn_('Players', 'PlayerName', name); }

function setCells_(name, row, values) {
  var sh = sheet_(name), h = HEADERS[name];
  Object.keys(values).forEach(function (k) {
    var c = h.indexOf(k);
    if (c >= 0) sh.getRange(row, c + 1).setValue(values[k]);
  });
}

function upsertLive_(player, team, values) {
  var sh = sheet_('Live'), list = rows_('Live'), key = String(player).toLowerCase();
  for (var i = 0; i < list.length; i++) {
    if (String(list[i].PlayerName).toLowerCase() === key) { setCells_('Live', i + 2, values); return; }
  }
  var h = HEADERS.Live;
  sh.appendRow(h.map(function (k) { return k === 'PlayerName' ? player : k === 'TeamName' ? team : (values[k] != null ? values[k] : ''); }));
}

function logSession_(player, team, role, event, detail) {
  sheet_('Sessions').appendRow([new Date(), player, team, role, event, detail]);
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
