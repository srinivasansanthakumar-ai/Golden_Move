/* THE GOLDEN MOVE — 2.5D SVG graphics library
 * Every piece is drawn in a viewBox of (cells*100) units with a visible
 * front face so the showroom looks raised / 3D from a top-down camera. */

let __gid = 0;
const uid = (p) => `${p}${++__gid}`;

function generate3DPieceSVG(piece, state) {
    if (piece.isPlayer) return boySVG(state);
    switch (piece.type) {
        case 'chair':  return chairSVG();
        case 'pillar': return pillarSVG();
        case 'sofa': case 'sofa-long': return sofaSVG(piece);
        case 'plant':  return plantSVG();
        default:       return counterSVG(piece);
    }
}

/* ── Shared 3D block shell: top face + front face + soft floor shadow ── */
function shell(w, h, top0, top1, front0, front1, rim, id, radius = 12) {
    const depth = 14;
    return `
  <defs>
    <linearGradient id="${id}t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${top0}"/><stop offset="1" stop-color="${top1}"/></linearGradient>
    <linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${front0}"/><stop offset="1" stop-color="${front1}"/></linearGradient>
    <linearGradient id="${id}g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="rgba(255,255,255,.55)"/><stop offset=".45" stop-color="rgba(255,255,255,.08)"/><stop offset="1" stop-color="rgba(255,255,255,.18)"/></linearGradient>
  </defs>
  <rect x="7" y="${10}" width="${w - 14}" height="${h - 12}" rx="${radius}" fill="rgba(0,0,0,.35)" filter="url(#softShadow)"/>
  <rect x="5" y="${5 + depth}" width="${w - 10}" height="${h - 10 - depth}" rx="${radius}" fill="url(#${id}f)"/>
  <rect x="5" y="5" width="${w - 10}" height="${h - 10 - depth}" rx="${radius}" fill="url(#${id}t)" stroke="${rim}" stroke-width="2.5"/>`;
}

/* ── Glass display panel on top of a counter ── */
function glass(w, h, id) {
    const depth = 14;
    return `<rect x="14" y="13" width="${w - 28}" height="${h - 28 - depth}" rx="8" fill="rgba(10,14,30,.55)" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/>
  <rect x="14" y="13" width="${w - 28}" height="${h - 28 - depth}" rx="8" fill="url(#${id}g)" opacity=".35"/>`;
}

/* ── Jewellery items (drawn centred at cx,cy inside a ~70 unit box) ── */
function necklace(cx, cy) {
    let beads = '';
    for (let i = 0; i <= 10; i++) {
        const a = Math.PI * (0.1 + 0.8 * i / 10);
        beads += `<circle cx="${cx + Math.cos(a) * 24}" cy="${cy - 10 + Math.sin(a) * 22}" r="3.1" fill="url(#goldBead)"/>`;
    }
    return `<path d="M${cx - 25},${cy - 12} Q${cx},${cy + 30} ${cx + 25},${cy - 12}" stroke="#f7d774" stroke-width="2" fill="none"/>
  ${beads}
  <path d="M${cx},${cy + 12} l7,9 -7,9 -7,-9z" fill="#e53950" stroke="#ffd76a" stroke-width="2"/>
  <circle cx="${cx}" cy="${cy + 21}" r="2" fill="#fff" opacity=".8"/>`;
}
function chain(cx, cy, color = '#f6cf55', dark = '#9c7412') {
    let links = '';
    for (let i = -3; i <= 3; i++) {
        const x = cx + i * 8, y = cy + Math.sin(i / 1.4) * 6;
        links += `<ellipse cx="${x}" cy="${y}" rx="5" ry="3.2" fill="none" stroke="${color}" stroke-width="2.4" transform="rotate(${i % 2 ? 60 : -10} ${x} ${y})"/>`;
    }
    return `<g stroke-linecap="round">${links}</g><circle cx="${cx - 29}" cy="${cy - 2}" r="2.6" fill="${dark}"/>`;
}
function kolusu(cx, cy) { // silver anklet with ghungroo bells
    let bells = '';
    for (let i = 0; i < 9; i++) {
        const a = Math.PI * (0.05 + 0.9 * i / 8);
        const x = cx + Math.cos(a) * 26, y = cy + Math.sin(a) * 13;
        bells += `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 4}" stroke="#cfd8e3" stroke-width="1.2"/><circle cx="${x}" cy="${y + 6.5}" r="3" fill="url(#silverBead)" stroke="#7d8a99" stroke-width=".6"/>`;
    }
    return `<ellipse cx="${cx}" cy="${cy}" rx="27" ry="14" fill="none" stroke="#e9eef5" stroke-width="3.2"/>
  <ellipse cx="${cx}" cy="${cy}" rx="27" ry="14" fill="none" stroke="#8d9aab" stroke-width="1" stroke-dasharray="2 3"/>
  ${bells}`;
}
function bracelet(cx, cy) {
    let gems = '';
    for (let i = 0; i < 10; i++) {
        const a = 2 * Math.PI * i / 10;
        gems += `<circle cx="${cx + Math.cos(a) * 19}" cy="${cy + Math.sin(a) * 15}" r="2.8" fill="${i % 2 ? '#e9f3ff' : '#9ad8ff'}" stroke="#6b7c8f" stroke-width=".6"/>`;
    }
    return `<ellipse cx="${cx}" cy="${cy}" rx="19" ry="15" fill="none" stroke="#dfe6ee" stroke-width="5"/>
  <ellipse cx="${cx}" cy="${cy}" rx="19" ry="15" fill="none" stroke="#7f8fa1" stroke-width="1.2"/>${gems}`;
}
function ring(cx, cy) {
    return `<circle cx="${cx}" cy="${cy + 6}" r="13" fill="none" stroke="#f3d27a" stroke-width="4.5"/>
  <path d="M${cx - 9},${cy - 9} l9,-10 9,10 -9,9z" fill="#dff8ff" stroke="#59c6e6" stroke-width="1.6"/>
  <path d="M${cx - 9},${cy - 9} l9,-10 9,10z" fill="#fff" opacity=".85"/>
  <circle cx="${cx + 13}" cy="${cy - 16}" r="1.6" fill="#fff"/>`;
}

const COUNTER_STYLE = {
    'counter-gold':     { label: 'GOLD',     top: ['#ffe9a3', '#c9971c'], front: ['#9a6d07', '#5c3f02'], rim: '#fff1b8', items: [necklace, (x, y) => chain(x, y)] },
    'counter-silver':   { label: 'SILVER',   top: ['#f4f7fb', '#9aa6b5'], front: ['#717d8c', '#3f4855'], rim: '#ffffff', items: [kolusu] },
    'counter-platinum': { label: 'PLATINUM', top: ['#c9d3de', '#5d6b7c'], front: ['#3c4756', '#1d242e'], rim: '#e5ecf4', items: [(x, y) => chain(x, y, '#e4ebf3', '#6d7a8a'), bracelet] },
    'counter-diamond':  { label: 'DIAMOND',  top: ['#c8f4ff', '#2f8fb0'], front: ['#1f6680', '#0d3444'], rim: '#e9fbff', items: [ring] },
    'counter-billing':  { label: 'BILLING',  top: ['#d9b48f', '#7a4f2b'], front: ['#5a3618', '#2e1a09'], rim: '#f6dfc4', items: [billingItem] },
};
function billingItem(cx, cy) {
    return `<rect x="${cx - 20}" y="${cy - 15}" width="40" height="28" rx="4" fill="#26323f" stroke="#0e151d"/>
  <rect x="${cx - 15}" y="${cy - 11}" width="30" height="10" rx="2" fill="#7ee0a1"/>
  <text x="${cx}" y="${cy - 3}" font-size="8" text-anchor="middle" font-family="monospace" fill="#0c3d22">₹ 0.00</text>
  <g fill="#cfd8dc">${[0, 1, 2, 3].map(i => `<rect x="${cx - 15 + i * 8}" y="${cy + 3}" width="6" height="5" rx="1"/>`).join('')}</g>`;
}

function counterSVG(piece) {
    const st = COUNTER_STYLE[piece.type] || COUNTER_STYLE['counter-gold'];
    const W = piece.width * 100, H = piece.height * 100, id = uid('c');
    const n = Math.max(piece.width, piece.height);
    const vertical = piece.height > piece.width;
    let items = '';
    for (let i = 0; i < n; i++) {
        const cx = vertical ? W / 2 : 50 + i * 100;
        const cy = vertical ? 44 + i * 100 - (i === n - 1 ? 6 : 0) : 42;
        const fn = st.items[i % st.items.length];
        items += fn(cx, cy);
    }
    const lx = W / 2, ly = H - 10;
    return `<svg class="piece-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  ${shell(W, H, st.top[0], st.top[1], st.front[0], st.front[1], st.rim, id)}
  ${glass(W, H, id)}
  ${items}
  <rect x="${lx - 28}" y="${ly - 9}" width="56" height="12" rx="6" fill="rgba(0,0,0,.35)"/>
  <text x="${lx}" y="${ly}" font-size="9" font-weight="800" letter-spacing="1.5" text-anchor="middle" fill="#fff" font-family="system-ui,sans-serif">${st.label}</text>
  <path d="M18,16 L${Math.min(W - 40, 60)},16" stroke="rgba(255,255,255,.7)" stroke-width="3" stroke-linecap="round"/>
</svg>`;
}

/* ── Customer sofa (2 or 3 seats) ── */
function sofaSVG(piece) {
    const W = piece.width * 100, H = piece.height * 100, id = uid('s');
    const vertical = piece.height > piece.width;
    const n = Math.max(piece.width, piece.height);
    const long = n === 3;
    const c = long ? ['#ff9c6b', '#c4452a', '#8b2a14', '#5b1606', '#ffc2a4'] : ['#7c8cff', '#3a3fbf', '#262a8a', '#14175a', '#b8c0ff'];
    let cushions = '';
    for (let i = 0; i < n; i++) {
        const x = vertical ? 26 : 16 + i * 100, y = vertical ? 16 + i * 100 : 24;
        const cw = vertical ? W - 40 : 68, ch = vertical ? 68 : H - 50;
        cushions += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="12" fill="${c[0]}" stroke="${c[2]}" stroke-width="1.5"/>
        <ellipse cx="${x + cw / 2}" cy="${y + ch * .32}" rx="${cw * .32}" ry="${ch * .14}" fill="rgba(255,255,255,.25)"/>`;
    }
    const back = vertical ? `<rect x="8" y="6" width="16" height="${H - 26}" rx="8" fill="${c[2]}"/>` : `<rect x="8" y="6" width="${W - 16}" height="16" rx="8" fill="${c[2]}"/>`;
    return `<svg class="piece-svg" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  ${shell(W, H, c[1], c[2], c[2], c[3], c[4], id, 18)}
  ${back}${cushions}
</svg>`;
}

/* ── Velvet chair 1×1 — moves in all 4 directions ── */
function chairSVG() {
    const id = uid('ch');
    return `<svg class="piece-svg" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  ${shell(100, 100, '#d77bff', '#7b1fa2', '#5a1078', '#2e0742', '#f2c8ff', id, 22)}
  <rect x="12" y="9" width="76" height="16" rx="8" fill="#5a1078"/>
  <rect x="24" y="26" width="52" height="46" rx="12" fill="#c25ee8" stroke="#f2c8ff" stroke-width="1.5"/>
  <ellipse cx="50" cy="38" rx="17" ry="6" fill="rgba(255,255,255,.3)"/>
  <g fill="#fff" opacity=".9"><path d="M50 44 l3 5 -3 5 -3 -5z"/><path d="M38 49 h6 M56 49 h6" stroke="#fff" stroke-width="2"/></g>
</svg>`;
}

/* ── Marble pillar (fixed — cannot be moved) ── */
function pillarSVG() {
    return `<svg class="piece-svg" viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="plr" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".55" stop-color="#d9d4cc"/><stop offset="1" stop-color="#8f877c"/></radialGradient>
  </defs>
  <ellipse cx="52" cy="60" rx="40" ry="34" fill="rgba(0,0,0,.4)" filter="url(#softShadow)"/>
  <rect x="10" y="12" width="80" height="80" rx="10" fill="#6d5a2c"/>
  <rect x="10" y="8" width="80" height="74" rx="10" fill="url(#goldBead)" stroke="#fff1b8" stroke-width="2"/>
  <circle cx="50" cy="45" r="27" fill="url(#plr)" stroke="#bfb6a8" stroke-width="2"/>
  <path d="M33 34 q10 8 18 2 q8 -6 16 6" stroke="#b7aea2" stroke-width="1.4" fill="none" opacity=".8"/>
  <circle cx="50" cy="45" r="27" fill="none" stroke="#f7e3a1" stroke-width="2.5" stroke-dasharray="3 4"/>
  <text x="50" y="94" font-size="9" font-weight="800" text-anchor="middle" fill="#fff6d6" font-family="system-ui,sans-serif" letter-spacing="1">🔒 FIXED</text>
</svg>`;
}

function plantSVG() { return pillarSVG(); }

/* ── The boy (player, 2×1) walking right, pushing a jewellery trolley ── */
function boySVG(state) {
    const happy = state === 'win';
    return `<svg class="piece-svg boy ${happy ? 'happy' : ''}" viewBox="0 0 200 100" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="shirt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5b7f"/><stop offset="1" stop-color="#c2185b"/></linearGradient>
    <linearGradient id="pants" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c3e75"/><stop offset="1" stop-color="#1a254d"/></linearGradient>
    <linearGradient id="trol" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset="1" stop-color="#d4a017"/></linearGradient>
    <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="rgba(255,230,120,.65)"/><stop offset="1" stop-color="rgba(255,230,120,0)"/></radialGradient>
  </defs>
  <ellipse cx="100" cy="93" rx="92" ry="6" fill="rgba(0,0,0,.35)"/>
  <rect x="3" y="3" width="194" height="94" rx="20" fill="url(#glow)" class="boy-aura"/>
  <!-- trolley -->
  <g class="trolley">
    <rect x="112" y="40" width="74" height="36" rx="6" fill="url(#trol)" stroke="#8a6508" stroke-width="2"/>
    <rect x="118" y="22" width="28" height="20" rx="3" fill="#d81b60" stroke="#ffd54f" stroke-width="2"/>
    <path d="M132 22 v20 M118 32 h28" stroke="#ffd54f" stroke-width="2"/>
    <rect x="150" y="26" width="30" height="16" rx="3" fill="#1e88e5" stroke="#ffd54f" stroke-width="2"/>
    <path d="M165 26 v16" stroke="#ffd54f" stroke-width="2"/>
    <text x="149" y="64" font-size="11" font-weight="900" text-anchor="middle" fill="#6b4c00" font-family="system-ui">✦ JEWELS ✦</text>
    <circle class="wheel" cx="124" cy="82" r="7" fill="#263238" stroke="#90a4ae" stroke-width="2.5"/>
    <circle class="wheel" cx="174" cy="82" r="7" fill="#263238" stroke="#90a4ae" stroke-width="2.5"/>
    <path d="M112 46 L96 46" stroke="#5d4037" stroke-width="4" stroke-linecap="round"/>
  </g>
  <!-- legs -->
  <g class="leg leg-back"><path d="M66 62 L60 86" stroke="url(#pants)" stroke-width="10" stroke-linecap="round"/><ellipse cx="62" cy="89" rx="8" ry="4" fill="#3e2723"/></g>
  <g class="leg leg-front"><path d="M70 62 L78 86" stroke="url(#pants)" stroke-width="10" stroke-linecap="round"/><ellipse cx="81" cy="89" rx="8" ry="4" fill="#3e2723"/></g>
  <!-- body -->
  <path d="M54 34 Q68 28 82 34 L84 64 Q68 68 52 64Z" fill="url(#shirt)"/>
  <path d="M60 36 L68 46 L76 36" stroke="#ffd54f" stroke-width="2.5" fill="none"/>
  <rect x="52" y="60" width="32" height="6" rx="3" fill="#ffd54f"/>
  <!-- back arm / front arm -->
  <g class="arm arm-back"><path d="M60 40 L52 58" stroke="#f1b483" stroke-width="7" stroke-linecap="round"/></g>
  <g class="arm arm-front"><path d="M76 40 L96 46" stroke="#f1b483" stroke-width="7" stroke-linecap="round"/></g>
  <!-- head -->
  <g class="head">
    <circle cx="70" cy="20" r="15" fill="#f1b483"/>
    <path d="M55 18 Q56 3 72 4 Q86 5 85 17 Q78 10 68 12 Q60 13 55 18Z" fill="#2b1a10"/>
    <circle cx="76" cy="19" r="2" fill="#1b1b1b"/>
    ${happy ? `<path d="M70 25 Q76 31 82 25" stroke="#8d2a14" stroke-width="2.4" fill="#fff" stroke-linecap="round"/>`
             : `<path d="M72 26 Q77 29 81 26" stroke="#8d2a14" stroke-width="2" fill="none" stroke-linecap="round"/>`}
    <circle cx="80" cy="23" r="2.4" fill="#ff8a80" opacity=".6"/>
  </g>
  ${happy ? `<g class="sparkle" fill="#ffe066"><path d="M30 14 l3 7 7 0 -6 4 2 7 -6 -4 -6 4 2 -7 -6 -4 7 0z"/><path d="M100 8 l2 5 5 0 -4 3 2 5 -5 -3 -5 3 2 -5 -4 -3 5 0z"/></g>` : ''}
</svg>`;
}

/* shared defs injected once into the page */
function sharedDefsSVG() {
    return `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs>
    <filter id="softShadow" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur stdDeviation="4"/></filter>
    <radialGradient id="goldBead" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff6c8"/><stop offset=".5" stop-color="#f2c230"/><stop offset="1" stop-color="#9c6b00"/></radialGradient>
    <radialGradient id="silverBead" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffffff"/><stop offset=".6" stop-color="#c3ccd6"/><stop offset="1" stop-color="#6d7a89"/></radialGradient>
  </defs>
</svg>`;
}
