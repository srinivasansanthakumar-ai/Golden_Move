/* Tiny client for the Apps Script backend. Body is sent as text/plain so the browser makes a simple
   (no-preflight) request, which Apps Script web apps accept from any origin. */
const API = (() => {
  const SKEY = 'gm-session';
  const url = () => (window.GM_CONFIG && window.GM_CONFIG.API_URL || '').trim();
  async function call(action, payload = {}) {
    if (!url()) { const e = new Error('Backend not connected'); e.code = 'OFFLINE'; throw e; }
    let res;
    try { res = await fetch(url(), { method: 'POST', body: JSON.stringify(Object.assign({ action }, payload)) }); }
    catch (err) { const e = new Error('Network problem. Check your internet connection.'); e.code = 'NETWORK'; throw e; }
    let j;
    try { j = await res.json(); } catch (err) { const e = new Error('Server returned an unexpected reply.'); e.code = 'NETWORK'; throw e; }
    if (!j.ok || j.version !== 2) {
      // the game needs backend v2 (member logins); an older Code.gs answers without "version": 2
      if (j.version !== 2) { const e = new Error('The Google Sheet backend needs updating: paste the new Code.gs into Apps Script and deploy a new version (see README).'); e.code = 'OLD_BACKEND'; throw e; }
      const e = new Error(j.error || 'Request failed'); e.code = j.code || 'ERROR'; throw e;
    }
    return j;
  }
  // Login lasts only for the open page: a refresh or a new visit asks for login again.
  // The only exception is the admin's own Game <-> Dashboard buttons, which hand the
  // session to the next page once (sessionStorage, read and deleted on arrival).
  const session = (() => {
    let mem = null;
    try { localStorage.removeItem(SKEY); } catch (e) {}          // drop logins saved by older versions
    try {
      const h = sessionStorage.getItem('gm-handoff');
      sessionStorage.removeItem('gm-handoff');
      if (h) mem = JSON.parse(h);
    } catch (e) {}
    return {
      get() { return mem; },
      set(s) { mem = s; },
      clear() { mem = null; try { sessionStorage.removeItem('gm-handoff'); } catch (e) {} },
      handoff() { try { if (mem) sessionStorage.setItem('gm-handoff', JSON.stringify(mem)); } catch (e) {} },
    };
  })();
  return { call, session, online: () => !!url() };
})();
