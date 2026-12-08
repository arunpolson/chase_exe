// core.js — shared stuff every game can use: canvas, sound, input, characters, drawing helpers.
window.FC = window.FC || {};
(() => {
const FC = window.FC;
const W = FC.W = 960, H = FC.H = 640;
FC.NAMES = ['Arun', 'Deleena'];
FC.FONT = '"Baloo 2", "Trebuchet MS", sans-serif';
FC.games = [];                       // games register themselves here (see games/_template.js)
FC.registerGame = def => FC.games.push(def);

// ---------- assets ----------
const mk = s => { const i = new Image(); i.src = s; return i; };
FC.faces = [mk('assets/arun.png'), mk('assets/deleena.png')];
FC.madFaces = [mk('assets/arun_mad.png'), mk('assets/deleena_mad.png')];

// ---------- canvas ----------
const cvs = FC.canvas = document.getElementById('c');
const ctx = FC.ctx = cvs.getContext('2d');
FC.scale = 1; FC.dpr = 1;
function resize() {
  FC.dpr = Math.min(window.devicePixelRatio || 1, 2);
  FC.scale = Math.min(window.innerWidth / W, window.innerHeight / H) * 0.97;
  cvs.style.width = (W * FC.scale) + 'px'; cvs.style.height = (H * FC.scale) + 'px';
  cvs.width = W * FC.scale * FC.dpr; cvs.height = H * FC.scale * FC.dpr;
}
window.addEventListener('resize', resize); resize();
FC.resetTransform = () => ctx.setTransform(FC.scale * FC.dpr, 0, 0, FC.scale * FC.dpr, 0, 0);

// ---------- sound ----------
let actx = null;
FC.muted = false;
function beep(freq, dur = 0.1, type = 'square', vol = 0.06, slide = 0) {
  if (FC.muted) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
    const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur);
  } catch (e) {}
}
FC.beep = beep;
const later = FC.later = (f, ms) => setTimeout(f, ms);
FC.sfx = {
  tick: () => beep(660, 0.08),
  go: () => { beep(880, 0.12); later(() => beep(1320, 0.18), 90); },
  catch: () => beep(300, 0.35, 'sawtooth', 0.08, -220),
  boing: () => beep(180, 0.18, 'sine', 0.07, 260),
  survive: () => [523, 659, 784].forEach((f, i) => later(() => beep(f, 0.15, 'triangle', 0.08), i * 90)),
  power: () => beep(500, 0.2, 'triangle', 0.08, 700),
  freeze: () => beep(1400, 0.3, 'sine', 0.07, -1000),
  join: () => [659, 880, 1175].forEach((f, i) => later(() => beep(f, 0.16, 'sine', 0.07), i * 110)),
  win: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => later(() => beep(f, 0.18, 'triangle', 0.09), i * 120)),
};

// ---------- input: one player per device ----------
// Keyboard: WASD or arrow keys. Touch: drag anywhere on the game (a joystick appears under your finger).
const keys = {};
FC.keys = keys;
window.addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  keys[e.code] = true;
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
let stick = null;
function toLocal(t) { const r = cvs.getBoundingClientRect(); return { x: (t.clientX - r.left) / FC.scale, y: (t.clientY - r.top) / FC.scale }; }
cvs.addEventListener('touchstart', e => { e.preventDefault(); const t = e.changedTouches[0], p = toLocal(t); if (!stick) stick = { id: t.identifier, ox: p.x, oy: p.y, x: p.x, y: p.y }; }, { passive: false });
cvs.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) if (stick && t.identifier === stick.id) { const p = toLocal(t); stick.x = p.x; stick.y = p.y; } }, { passive: false });
const endT = e => { for (const t of e.changedTouches) if (stick && t.identifier === stick.id) stick = null; };
cvs.addEventListener('touchend', endT); cvs.addEventListener('touchcancel', endT);
FC.inputDir = () => {
  if (stick) {
    const dx = stick.x - stick.ox, dy = stick.y - stick.oy, d = Math.hypot(dx, dy);
    if (d < 8) return { x: 0, y: 0 }; const m = Math.min(1, d / 55); return { x: dx / d * m, y: dy / d * m };
  }
  const x = ((keys.KeyD || keys.ArrowRight) ? 1 : 0) - ((keys.KeyA || keys.ArrowLeft) ? 1 : 0);
  const y = ((keys.KeyS || keys.ArrowDown) ? 1 : 0) - ((keys.KeyW || keys.ArrowUp) ? 1 : 0);
  const d = Math.hypot(x, y); return d ? { x: x / d, y: y / d } : { x: 0, y: 0 };
};
FC.drawJoystick = () => {
  if (!stick) return;
  const dx = stick.x - stick.ox, dy = stick.y - stick.oy, d = Math.hypot(dx, dy), m = Math.min(d, 55);
  const kx = stick.ox + (d ? dx / d * m : 0), ky = stick.oy + (d ? dy / d * m : 0);
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.arc(stick.ox, stick.oy, 60, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.arc(kx, ky, 26, 0, 7); ctx.fill();
};

// ---------- drawing helpers ----------
FC.rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
FC.heartPath = (x, y, s) => {
  ctx.beginPath(); ctx.moveTo(x, y + s * 0.3);
  ctx.bezierCurveTo(x, y, x - s * 0.5, y, x - s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x - s * 0.5, y + s * 0.6, x, y + s * 0.8, x, y + s);
  ctx.bezierCurveTo(x, y + s * 0.8, x + s * 0.5, y + s * 0.6, x + s * 0.5, y + s * 0.3);
  ctx.bezierCurveTo(x + s * 0.5, y, x, y, x, y + s * 0.3); ctx.closePath();
};
const limb = (x1, y1, x2, y2, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
FC.tAll = 0;

const bgHearts = Array.from({ length: 26 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 10 + Math.random() * 18, v: 6 + Math.random() * 14, ph: Math.random() * 6 }));
FC.drawBackground = () => {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#3a1f4d'); g.addColorStop(1, '#5c2a5c');
  ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
  for (const h of bgHearts) {
    h.y -= h.v * 0.016; if (h.y < -30) { h.y = H + 20; h.x = Math.random() * W; }
    ctx.fillStyle = 'rgba(255,122,168,.10)'; FC.heartPath(h.x + Math.sin(FC.tAll + h.ph) * 10, h.y, h.s); ctx.fill();
  }
};

// ---------- characters ----------
// A character object needs: i (0 Arun, 1 Deleena), x, y, vx, walk, sq, rot, spinA, mad, big, frozen.
// Optional: role ('chaser'|'runner'), name tag, emote, result (no glow/tag), armsUp (dancing).
FC.newChar = (i, extra) => Object.assign({ i, name: FC.NAMES[i], x: 0, y: 0, vx: 0, vy: 0, walk: 0, sq: 0, sqv: 0, rot: 0, rotv: 0,
  spinA: 0, spinning: false, mad: false, big: 0, frozen: 0, emote: '', role: '', tag: '' }, extra || {});
const SKIN = ['#a86a4c', '#b27458'];
FC.drawChar = (p) => {
  const sp = Math.hypot(p.vx, p.vy || 0), mv = Math.min(1, sp / 3);
  const sw = Math.sin(p.walk) * 0.75 * mv, bob = Math.abs(Math.sin(p.walk)) * 4 * mv;
  const x = p.x, y = p.y - bob, girl = p.i === 1;
  const col = p.role === 'chaser' ? '255,79,123' : '62,224,143';
  if (!p.result) {
    const gg = ctx.createRadialGradient(p.x, p.y + 36, 2, p.x, p.y + 36, 46);
    gg.addColorStop(0, `rgba(${col},.55)`); gg.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = gg; ctx.beginPath(); ctx.ellipse(p.x, p.y + 36, 46, 14, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 38, 24, 6, 0, 0, 7); ctx.fill();
  }
  const hipY = y + 10;
  for (const s of [-1, 1]) {
    const a = sw * s, fx = x + s * 7 + Math.sin(a) * 18, fy = hipY + Math.cos(a) * 24;
    limb(x + s * 7, hipY, fx, fy, 9, girl ? SKIN[1] : '#34406b');
    ctx.fillStyle = girl ? '#ff4f8b' : '#f4f4f4'; ctx.beginPath(); ctx.ellipse(fx + 3 * (p.vx >= 0 ? 1 : -1), fy + 3, 8, 5, 0, 0, 7); ctx.fill();
  }
  const armSw = -sw, wave = Math.sin(FC.tAll * 12) * 8;
  const BA = p.armsUp ? [x - 40, y - 44 + wave] : [x - 22 + Math.sin(armSw) * 12, y + 6];
  limb(x - 16, y - 16, BA[0], BA[1], 8, girl ? SKIN[1] : '#17171a');
  if (girl) {
    ctx.fillStyle = '#ff5c93'; FC.rr(x - 15, y - 24, 30, 22, 9); ctx.fill();
    ctx.fillStyle = '#ff7aa8'; ctx.beginPath(); ctx.moveTo(x - 15, y - 6); ctx.lineTo(x + 15, y - 6); ctx.lineTo(x + 25 + sw * 3, y + 20); ctx.lineTo(x - 25 + sw * 3, y + 20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.75)'; [[-10, 6], [6, 2], [14, 14], [-4, 15], [-17, 16]].forEach(([dx, dy]) => { ctx.beginPath(); ctx.arc(x + dx, y + dy, 2.2, 0, 7); ctx.fill(); });
    ctx.fillStyle = '#fff0f5'; ctx.fillRect(x - 15, y - 8, 30, 4);
  } else {
    ctx.fillStyle = '#17171a'; FC.rr(x - 19, y - 25, 38, 44, 11); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x - 7, y - 24); ctx.lineTo(x - 3, y - 6); ctx.moveTo(x + 7, y - 24); ctx.lineTo(x + 3, y - 6); ctx.stroke();
    ctx.fillStyle = '#8a8f98'; ctx.beginPath(); ctx.moveTo(x - 7, y - 25); ctx.lineTo(x + 7, y - 25); ctx.lineTo(x, y - 14); ctx.closePath(); ctx.fill();
    limb(x, y - 14, x, y + 13, 2, '#d8d8d8');
    ctx.fillStyle = '#d8d8d8'; ctx.fillRect(x - 2, y - 2, 4, 6);
  }
  const hx = p.armsUp ? x + 40 : x + 22 + Math.sin(-armSw) * 12, hy = p.armsUp ? y - 44 - wave : y + 6;
  limb(x + 16, y - 16, hx, hy, 8, girl ? SKIN[1] : '#17171a');
  ctx.fillStyle = SKIN[p.i]; ctx.beginPath(); ctx.arc(hx, hy + 2, 5, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(BA[0], BA[1] + 2, 5, 0, 7); ctx.fill();
  const img = p.mad ? FC.madFaces[p.i] : FC.faces[p.i];
  if (img.complete && img.naturalWidth) {
    const hh = 84, hw = hh * img.naturalWidth / img.naturalHeight;
    const inflate = p.big > 0 ? 1.28 + Math.sin(FC.tAll * 18) * 0.06 : 1;
    ctx.save(); ctx.translate(x, y - 50);
    ctx.rotate(p.rot + p.vx * 0.03 + p.spinA);
    ctx.scale(inflate * (1 + p.sq), inflate * (1 - p.sq));
    ctx.drawImage(img, -hw / 2, -hh / 2 - 4, hw, hh);
    if (p.frozen > 0) { ctx.fillStyle = 'rgba(150,220,255,.5)'; ctx.beginPath(); ctx.ellipse(0, -4, hw / 2, hh / 2, 0, 0, 7); ctx.fill(); }
    if (girl) { ctx.font = '22px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('🎀', hw * 0.32, -hh * 0.36); }
    ctx.restore();
  }
  if (p.result) return;
  ctx.textAlign = 'center';
  if (p.emote) { ctx.font = '26px sans-serif'; ctx.fillText(p.emote, x + 40, y - 86 + Math.sin(FC.tAll * 12) * 3); }
  if (p.angry) { ctx.font = '26px sans-serif'; ctx.fillText('💢', x - 38, y - 88 + Math.sin(FC.tAll * 20) * 3); }
  ctx.font = `800 15px ${FC.FONT}`;
  const tag = (p.role === 'chaser' ? '😈 ' : p.role === 'runner' ? '🏃 ' : '') + p.name + (p.tag || '');
  const tw = ctx.measureText(tag).width + 16;
  ctx.fillStyle = 'rgba(20,8,30,.65)'; FC.rr(p.x - tw / 2, p.y + 46, tw, 22, 11); ctx.fill();
  ctx.fillStyle = `rgb(${col})`; ctx.fillText(tag, p.x, p.y + 62);
};
// squishy spring physics for heads (call every frame on the host / in solo)
FC.springs = (p, dt) => {
  p.sqv += (-140 * p.sq - 7 * p.sqv) * dt; p.sq += p.sqv * dt; p.sq = Math.max(-0.5, Math.min(0.65, p.sq));
  p.rotv += (-90 * p.rot - 6 * p.rotv) * dt; p.rot += p.rotv * dt;
  if (p.spinning) { p.spinA += dt * 16; if (p.spinA >= Math.PI * 2) { p.spinA = 0; p.spinning = false; } }
};
FC.gag = p => { // random awkward face moment
  const g = Math.floor(Math.random() * 5);
  if (g === 0) p.sqv -= 7; else if (g === 1) p.sqv += 8; else if (g === 2) p.rotv += (Math.random() < .5 ? -1 : 1) * 9;
  else if (g === 3) { p.spinning = true; p.spinA = 0; } else { p.sqv += 5; p.rotv += 5; }
};
})();
