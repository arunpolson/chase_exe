// net.js — online connection between two devices (PeerJS / WebRTC, peer-to-peer).
// The room creator is the "host": it runs the game and sends the state to the guest 30 times a second.
// The guest only sends its joystick/keys. No server of your own is needed; PeerJS's free cloud
// service just introduces the two devices to each other.
(() => {
const FC = window.FC;
const PREFIX = 'arun-deleena-fc-';
const net = FC.net = { role: 'solo', conn: null, peer: null, onMessage: null, onClose: null, code: '' };

function peerOptions() {
  // For local testing you can run your own PeerJS server: ?peerhost=localhost&peerport=9000
  const q = new URLSearchParams(location.search);
  const o = { debug: 0 };
  if (q.get('peerhost')) Object.assign(o, { host: q.get('peerhost'), port: +(q.get('peerport') || 9000), path: '/', secure: false });
  return o;
}
function makeCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 5 }, () => A[Math.floor(Math.random() * A.length)]).join('');
}
function wire(conn) {
  net.conn = conn;
  conn.on('data', d => { if (net.onMessage) net.onMessage(d); });
  conn.on('close', () => { if (net.conn === conn) { net.conn = null; if (net.onClose) net.onClose(); } });
  conn.on('error', () => {});
}
net.available = () => typeof window.Peer === 'function';

// Create a room. cb(err, code) when the room exists; onGuest() when the other device connects.
net.host = (cb, onGuest, tries = 0) => {
  net.close();
  if (!net.available()) return cb('Could not load the online library. Check your internet connection.');
  const code = makeCode();
  const peer = new Peer(PREFIX + code.toLowerCase(), peerOptions());
  net.peer = peer; net.role = 'host'; net.code = code;
  let opened = false;
  peer.on('open', () => { opened = true; cb(null, code); });
  peer.on('connection', conn => {
    if (net.conn) { conn.on('open', () => { conn.send({ t: 'full' }); later(() => conn.close(), 300); }); return; }
    conn.on('open', () => { wire(conn); onGuest(); });
  });
  peer.on('error', e => {
    if (e.type === 'unavailable-id' && tries < 3) { peer.destroy(); net.host(cb, onGuest, tries + 1); return; }
    if (!opened) cb('Could not create a room (' + e.type + '). Try again.');
  });
  peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) {} });
};
const later = (f, ms) => setTimeout(f, ms);

// Join a room by code. cb(err) — called once, on success (null) or failure.
net.join = (code, cb) => {
  net.close();
  if (!net.available()) return cb('Could not load the online library. Check your internet connection.');
  code = code.trim().toUpperCase();
  const peer = new Peer(undefined, peerOptions());
  net.peer = peer; net.role = 'guest'; net.code = code;
  let done = false;
  const finish = err => { if (done) return; done = true; clearTimeout(timer); cb(err); };
  const timer = setTimeout(() => finish('Could not reach room ' + code + '. Check the code and that the other person still has it open.'), 15000);
  peer.on('open', () => {
    const conn = peer.connect(PREFIX + code.toLowerCase(), { reliable: true });
    conn.on('open', () => { wire(conn); finish(null); });
    conn.on('error', () => finish('Could not connect to room ' + code + '.'));
  });
  peer.on('error', e => finish(e.type === 'peer-unavailable' ? 'Room ' + code + ' not found. Check the code.' : 'Connection problem (' + e.type + ').'));
};

net.send = obj => { if (net.conn && net.conn.open) { try { net.conn.send(obj); } catch (e) {} } };
net.connected = () => !!(net.conn && net.conn.open);
net.close = () => {
  const c = net.conn, p = net.peer;
  net.conn = null; net.peer = null; net.role = 'solo';
  try { if (c) c.close(); } catch (e) {}
  try { if (p) p.destroy(); } catch (e) {}
};
})();
