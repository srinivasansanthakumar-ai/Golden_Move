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
    if (!j.ok) { const e = new Error(j.error || 'Request failed'); e.code = j.code || 'ERROR'; throw e; }
    return j;
  }
  const session = {
    get() { try { return JSON.parse(localStorage.getItem(SKEY)); } catch (e) { return null; } },
    set(s) { try { localStorage.setItem(SKEY, JSON.stringify(s)); } catch (e) {} },
    clear() { try { localStorage.removeItem(SKEY); } catch (e) {} },
  };
  return { call, session, online: () => !!url() };
})();
