// hub.js — screens, rooms, game picking, the main loop, the shared result board and the bye popup.
(() => {
const FC = window.FC, net = FC.net, ctx = FC.ctx, W = FC.W, H = FC.H;
const $ = id => document.getElementById(id);
const show = (id, on) => $(id).classList.toggle('hidden', !on);

let screen = 'home';           // home | lobby | select | game | result
let mode = 'solo';             // solo | online
let me = 0;                    // which character this device plays (0 Arun, 1 Deleena)
let gameId = null, game = null, res = null;
let remoteInput = { x: 0, y: 0 }, fxQueue = [], snapT = 0, inT = 0, lastSent = '';
try { me = +(localStorage.getItem('fc_me') || 0) === 1 ? 1 : 0; } catch (e) {}

// ---------- toast ----------
let toastTimer = null;
function toast(text, ms = 2600) { const t = $('toast'); t.textContent = text; show('toast', true); clearTimeout(toastTimer); toastTimer = setTimeout(() => show('toast', false), ms); }

// ---------- the api every game receives ----------
function makeApi() {
  return {
    get me() { return me; },
    get mode() { return mode; },
    get isHost() { return mode === 'solo' || net.role === 'host'; },
    names: FC.NAMES,
    fx(e) {                         // host/solo: a visual or sound event that both screens should show
      runFx(e);
      if (mode === 'online') fxQueue.push(e);
    },
    end(winner, scores) {           // host/solo: match finished
      showResult(winner, scores);
      if (mode === 'online') net.send({ t: 'over', w: winner, sc: scores });
    },
  };
}
function runFx(e) { if (e.k === 'sfx') { if (FC.sfx[e.n]) FC.sfx[e.n](); } else if (game && game.fx) game.fx(e); }

// ---------- screens ----------
function goHome(err) {
  screen = 'home'; game = null; res = null; mode = 'solo';
  ['lobby', 'select', 'overBar', 'pauseBtn', 'leaveBtn', 'bye'].forEach(id => show(id, false));
  show('home', true); $('homeErr').textContent = err || '';
  refreshPicks();
}
function refreshPicks() { document.querySelectorAll('.pick').forEach(b => b.classList.toggle('sel', +b.dataset.i === me)); }
document.querySelectorAll('.pick').forEach(b => b.addEventListener('click', () => {
  me = +b.dataset.i; try { localStorage.setItem('fc_me', me); } catch (e) {} refreshPicks();
}));

function goSelect() {
  screen = 'select'; game = null; res = null;
  ['home', 'lobby', 'overBar', 'pauseBtn', 'leaveBtn'].forEach(id => show(id, false));
  show('select', true);
  const other = 1 - me;
  $('pair').innerHTML = mode === 'online'
    ? `<img src="assets/${['arun', 'deleena'][me]}.png" alt=""> ${FC.NAMES[me]} (you) 💕 ${FC.NAMES[other]} <img src="assets/${['arun', 'deleena'][other]}.png" alt="">`
    : `<img src="assets/${['arun', 'deleena'][me]}.png" alt=""> ${FC.NAMES[me]} vs 🤖 computer`;
  $('pickHint').textContent = mode === 'online' ? 'Either of you can pick. It starts on both screens.' : 'Practice mode: the computer plays ' + FC.NAMES[other] + '.';
  const list = $('gameList'); list.innerHTML = '';
  FC.games.forEach(g => {
    const b = document.createElement('button'); b.className = 'game';
    b.innerHTML = '<span class="em"></span><b></b><span></span>';
    b.children[0].textContent = g.emoji; b.children[1].textContent = g.title; b.children[2].textContent = g.desc;
    b.onclick = () => { if (mode === 'online' && net.role === 'guest') { net.send({ t: 'pick', g: g.id }); toast('Starting ' + g.title + '…', 1200); } else startGame(g.id); };
    list.appendChild(b);
  });
  const soon = document.createElement('div'); soon.className = 'game soon';
  soon.innerHTML = '<span class="em">✨</span><b>More games</b><span>Coming soon</span>';
  list.appendChild(soon);
}

function startGame(id) {                // host / solo
  const def = FC.games.find(g => g.id === id); if (!def) return;
  if (mode === 'online') net.send({ t: 'start', g: id });
  beginGame(def);
  game.start();
}
function beginGame(def) {              // both
  gameId = def.id; game = def.create(makeApi()); res = null; fxQueue = [];
  screen = 'game';
  ['home', 'lobby', 'select', 'overBar'].forEach(id => show(id, false));
  show('pauseBtn', true); show('leaveBtn', true); $('pauseBtn').textContent = '⏸';
}

// ---------- result board (shared by all games) ----------
const LOSER = { x: 745, y: 488 };
function showResult(winner, scores) {
  const resultChar = (i, mad) => FC.newChar(i, { mad, result: true, armsUp: !mad });
  res = { w: resultChar(winner, false), l: resultChar(1 - winner, true), tears: [], conf: [], puddle: 0,
    score: scores ? 'Final score: ' + FC.NAMES[0] + ' ' + scores[0] + ' – ' + scores[1] + ' ' + FC.NAMES[1] : '' };
  screen = 'result';
  show('overBar', true); show('pauseBtn', false); show('leaveBtn', false);
  FC.sfx.win();
}
function updateResult(dt) {
  const w = res.w, l = res.l, t = FC.tAll;
  w.walk += dt * 9; w.vx = Math.cos(t * 1.6) * 3; w.rot = Math.sin(t * 5) * 0.22; w.sq = Math.sin(t * 9) * 0.12;
  if (!w.spinning && Math.random() < dt * 0.35) { w.spinning = true; w.spinA = 0; }
  if (w.spinning) { w.spinA += dt * 12; if (w.spinA >= Math.PI * 2) { w.spinA = 0; w.spinning = false; } }
  l.sq = Math.sin(t * 16) * 0.07;
  if (Math.random() < dt * 16) for (const ey of [LOSER.y - 16, LOSER.y + 16])
    res.tears.push({ x: LOSER.x - 72, y: ey, vx: -1 - Math.random() * 2.5, vy: -(2 + Math.random() * 3.5), r: 3 + Math.random() * 3 });
  for (const d of res.tears) { d.x += d.vx * dt * 60; d.y += d.vy * dt * 60; d.vy += 0.28 * dt * 60; }
  res.tears = res.tears.filter(d => { if (d.y > LOSER.y + 40) { res.puddle = Math.min(1, res.puddle + 0.006); return false; } return true; });
  if (Math.random() < dt * 30) res.conf.push({ x: Math.random() * W, y: -10, vy: 1.5 + Math.random() * 2, vx: Math.random() - .5, r: Math.random() * 6, vr: (Math.random() - .5) * .3,
    c: ['#ffd166', '#ff7aa8', '#3ee08f', '#8fd3ff', '#ffffff'][Math.floor(Math.random() * 5)] });
  res.conf.forEach(c => { c.x += c.vx * dt * 60; c.y += c.vy * dt * 60; c.r += c.vr; });
  res.conf = res.conf.filter(c => c.y < H + 10);
}
function drawResult() {
  const t = FC.tAll;
  const sl = ctx.createRadialGradient(W / 2, 330, 20, W / 2, 330, 420);
  sl.addColorStop(0, 'rgba(255,190,220,.28)'); sl.addColorStop(1, 'rgba(255,190,220,0)');
  ctx.fillStyle = sl; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(20,6,30,.45)'; ctx.fillRect(0, 528, W, H - 528);
  for (const c of res.conf) { ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.fillRect(-4, -2, 8, 4); ctx.restore(); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = '86px sans-serif'; ctx.fillText('🏆', W / 2, 104 + Math.sin(t * 4) * 6);
  ctx.font = `800 52px ${FC.FONT}`; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(40,0,30,.75)'; ctx.fillStyle = '#ffd166';
  const title = res.w.name + ' jaychuuu!';
  ctx.strokeText(title, W / 2, 168); ctx.fillText(title, W / 2, 168);
  ctx.font = `600 19px ${FC.FONT}`; ctx.fillStyle = '#d6a9c8'; ctx.fillText(res.score, W / 2, 200);
  const wx = 300 + Math.sin(t * 1.6) * 140, wy = 452 - Math.abs(Math.sin(t * 9)) * 10;
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(wx, 532, 54, 12, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(wx, wy); ctx.scale(2, 2); FC.drawChar(res.w); ctx.restore();
  ctx.fillStyle = 'rgba(120,200,255,.45)'; ctx.beginPath(); ctx.ellipse(LOSER.x - 80, LOSER.y + 42, 20 + res.puddle * 70, 5 + res.puddle * 9, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(LOSER.x - 30, LOSER.y + 40, 95, 10, 0, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(LOSER.x, LOSER.y + Math.sin(t * 16) * 1.5); ctx.rotate(-Math.PI / 2); ctx.scale(1.4, 1.4); FC.drawChar(res.l); ctx.restore();
  for (const d of res.tears) {
    ctx.fillStyle = '#7fd3ff'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.beginPath(); ctx.arc(d.x - d.r * .3, d.y - d.r * .3, d.r * .35, 0, 7); ctx.fill();
  }
  ctx.font = `800 24px ${FC.FONT}`; ctx.fillStyle = '#ff7aa8'; ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(40,0,30,.7)';
  const cap = res.l.name + ' thott, asyeeee 😭';
  ctx.strokeText(cap, LOSER.x - 30, 580); ctx.fillText(cap, LOSER.x - 30, 580);
}

// ---------- leaving ----------
function leave(withBye) {
  if (mode === 'online') net.send({ t: 'bye' });
  net.onClose = null; setTimeout(() => net.close(), 200);
  ['overBar', 'pauseBtn', 'leaveBtn', 'select'].forEach(id => show(id, false));
  if (withBye) { show('bye', true); FC.later(() => { show('bye', false); goHome(); }, 2000); }
  else goHome();
}
function partnerLeft() {
  if (screen === 'home') return;
  net.onClose = null; net.close();
  toast(FC.NAMES[1 - me] + ' left the room 💔', 3500);
  goHome();
}

// ---------- messages ----------
function onMessage(m) {
  if (!m || !m.t) return;
  switch (m.t) {
    case 'hello': me = 1 - m.host; FC.sfx.join(); toast(FC.NAMES[m.host] + ' is here 💕'); goSelect(); break;  // guest
    case 'full': goHome('That room already has two players.'); break;
    case 'i': remoteInput = { x: +m.d[0] || 0, y: +m.d[1] || 0 }; break;                                     // host
    case 'pick': if (net.role === 'host' && (screen === 'select' || screen === 'result')) startGame(m.g); break;
    case 'again': if (net.role === 'host' && screen === 'result') startGame(gameId); break;
    case 'pause': if (net.role === 'host' && game && game.action) game.action('pause'); break;
    case 'start': { const def = FC.games.find(g => g.id === m.g); if (def) beginGame(def); break; }    // guest
    case 's': if (game && screen === 'game') { game.applySnapshot(m.s); (m.fx || []).forEach(runFx); } break;
    case 'over': showResult(m.w, m.sc); break;
    case 'menu': goSelect(); break;
    case 'bye': partnerLeft(); break;
  }
}

// ---------- buttons ----------
$('createBtn').onclick = () => {
  if (!net.available()) { $('homeErr').textContent = 'Online play needs internet (the connection library did not load).'; return; }
  mode = 'online'; screen = 'lobby';
  show('home', false); show('lobby', true); show('lobbyHost', true); show('lobbyGuest', false);
  $('roomCode').textContent = '·····'; $('roomLink').textContent = ''; $('lobbyErr').textContent = '';
  $('waitName').textContent = FC.NAMES[1 - me];
  net.onMessage = onMessage; net.onClose = partnerLeft;
  net.host((err, code) => {
    if (err) { $('lobbyErr').textContent = err; return; }
    const link = location.href.split('#')[0] + '#' + code;
    $('roomCode').textContent = code; $('roomLink').textContent = link;
    show('shareBtn', !!navigator.share);
  }, () => {
    FC.sfx.join(); toast(FC.NAMES[1 - me] + ' joined 💕');
    net.send({ t: 'hello', host: me });
    goSelect();
  });
};
$('copyBtn').onclick = () => {
  const link = $('roomLink').textContent; if (!link) return;
  const done = () => toast('Link copied. Send it to ' + FC.NAMES[1 - me] + ' 💌', 2000);
  if (navigator.clipboard) navigator.clipboard.writeText(link).then(done, () => toast('Press and hold the link to copy it'));
  else toast('Press and hold the link to copy it');
};
$('shareBtn').onclick = () => {
  const link = $('roomLink').textContent;
  if (navigator.share && link) navigator.share({ title: 'Play with me 💕', text: 'Join my game room: ' + $('roomCode').textContent, url: link }).catch(() => {});
};
function joinRoom(code) {
  code = (code || '').trim().toUpperCase();
  if (code.length < 5) { $('homeErr').textContent = 'Type the 5-letter room code.'; return; }
  mode = 'online'; screen = 'lobby';
  show('home', false); show('lobby', true); show('lobbyHost', false); show('lobbyGuest', true);
  $('joinCode').textContent = code; $('lobbyErr').textContent = '';
  net.onMessage = onMessage; net.onClose = partnerLeft;
  net.join(code, err => { if (err) { net.onClose = null; net.close(); goHome(err); } });
}
$('joinBtn').onclick = () => joinRoom($('codeIn').value);
$('codeIn').addEventListener('keydown', e => { if (e.key === 'Enter') joinRoom($('codeIn').value); });
$('cancelBtn').onclick = () => { net.onClose = null; net.close(); goHome(); };
$('soloBtn').onclick = () => { net.close(); mode = 'solo'; goSelect(); };
$('selLeave').onclick = () => leave(false);
$('againBtn').onclick = () => { if (mode === 'online' && net.role === 'guest') { net.send({ t: 'again' }); toast('Starting again…', 1000); } else startGame(gameId); };
$('gamesBtn').onclick = () => { if (mode === 'online') net.send({ t: 'menu' }); goSelect(); };
$('exitBtn').onclick = () => leave(true);
$('leaveBtn').onclick = () => leave(true);
const pause = () => { if (!game || screen !== 'game') return; if (mode === 'online' && net.role === 'guest') net.send({ t: 'pause' }); else if (game.action) game.action('pause'); };
$('pauseBtn').onclick = pause;
window.addEventListener('keydown', e => { if (e.code === 'KeyP' && !(e.target && e.target.tagName === 'INPUT')) pause(); });
$('mute').onclick = () => { FC.muted = !FC.muted; $('mute').textContent = FC.muted ? '🔇' : '🔊'; };

// ---------- main loop ----------
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; FC.tAll += dt;
  FC.resetTransform();
  if (screen === 'game' && game) {
    const host = mode === 'solo' || net.role === 'host';
    if (host) {
      const inputs = [null, null];
      inputs[me] = FC.inputDir();
      inputs[1 - me] = mode === 'solo' ? (game.ai ? game.ai(1 - me) : { x: 0, y: 0 }) : remoteInput;
      game.update(dt, inputs);
      if (mode === 'online' && screen === 'game') {
        snapT -= dt;
        if (snapT <= 0) { snapT = 1 / 30; net.send({ t: 's', s: game.snapshot(), fx: fxQueue }); fxQueue = []; }
      }
    } else {
      const d = FC.inputDir(), key = d.x.toFixed(2) + ',' + d.y.toFixed(2);
      inT -= dt;
      if (key !== lastSent || inT <= 0) { net.send({ t: 'i', d: [+d.x.toFixed(2), +d.y.toFixed(2)] }); lastSent = key; inT = 0.25; }
      if (game.clientUpdate) game.clientUpdate(dt);
    }
    FC.resetTransform();
    if (game && screen === 'game') { game.draw(); FC.drawJoystick(); }
  }
  if (screen === 'result' && res) { FC.resetTransform(); FC.drawBackground(); updateResult(dt); drawResult(); }
  if (screen === 'home' || screen === 'lobby' || screen === 'select') { FC.drawBackground(); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// ---------- start ----------
goHome();
const hashCode = location.hash.replace('#', '').trim();
if (/^[A-Za-z0-9]{5}$/.test(hashCode)) {
  $('codeIn').value = hashCode.toUpperCase();
  history.replaceState(null, '', location.href.split('#')[0]);
  FC.later(() => joinRoom(hashCode), 300);
}
FC.debug = { get screen() { return screen; }, get game() { return game; }, get me() { return me; }, end: (w, sc) => makeApi().end(w, sc) };
})();
