// games/chase.js — Face Chase: one chases, one runs, roles swap every round, first to 5 wins.
FC.registerGame({
  id: 'chase',
  title: 'Face Chase',
  emoji: '🏃‍♀️',
  desc: 'One chases, one runs. Swap every round. First to 5 wins.',
  create(api) {
    const FC = window.FC, ctx = FC.ctx, W = FC.W, H = FC.H;
    const R = 30, WIN = 5, ROUND_TIME = 20, TOP = 142, BOT = H - 62, CATCH_DUR = 2.6;
    const LAYOUTS = [
      [[200,200,120,36],[640,200,120,36],[200,470,120,36],[640,470,120,36],[440,300,80,110]],
      [[300,120,36,190],[624,360,36,190],[140,380,160,36],[660,270,160,36]],
      [[430,110,100,120],[430,450,100,120],[150,300,140,70],[670,300,140,70]],
      [[240,220,36,220],[684,220,36,220],[380,140,200,34],[380,500,200,34]],
      [[150,170,80,80],[730,170,80,80],[150,430,80,80],[730,430,80,80],[440,300,80,80]],
    ];
    const players = [0, 1].map(i => FC.newChar(i, { score: 0, boost: 0, gagT: 2 + Math.random() * 3, angry: false }));
    let st = 'countdown', round = 0, timeLeft = ROUND_TIME, countdown = 3.99, msg = '', msgT = 0, shake = 0;
    let pickups = [], pickupTimer = 3, roundEndT = 0, particles = [], walls = [], layout = -1;

    const setLayout = n => { if (n !== layout) { layout = n; walls = LAYOUTS[n].map(([x, y, w, h]) => ({ x, y, w, h })); } };
    const say = (t, d = 1.4) => { msg = t; msgT = d; };
    const fx = e => api.fx(e);

    function startRound() {
      setLayout(round % LAYOUTS.length);
      const chaser = round % 2;
      players.forEach(p => Object.assign(p, { role: p.i === chaser ? 'chaser' : 'runner', vx: 0, vy: 0, boost: 0, frozen: 0, big: 0,
        mad: false, angry: false, sq: 0, sqv: 0, rot: 0, rotv: 0, spinA: 0, spinning: false, emote: '' }));
      const left = Math.random() < 0.5, my = (TOP + BOT) / 2;
      Object.assign(players[chaser], { x: left ? 80 : W - 80, y: my });
      Object.assign(players[1 - chaser], { x: left ? W - 80 : 80, y: my });
      pickups = []; pickupTimer = 3; timeLeft = ROUND_TIME; countdown = 3.99; st = 'countdown';
    }
    function resolveWalls(p) {
      let hit = 0;
      for (const w of walls) {
        const cx = Math.max(w.x, Math.min(p.x, w.x + w.w)), cy = Math.max(w.y, Math.min(p.y, w.y + w.h));
        let dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy);
        if (d < R) {
          if (d === 0) { dx = p.x < w.x + w.w / 2 ? -1 : 1; dy = 0; d = 1; }
          p.x = cx + dx / d * R; p.y = cy + dy / d * R;
          const nx = dx / d, ny = dy / d, dot = p.vx * nx + p.vy * ny;
          if (dot < 0) { hit = Math.max(hit, -dot); p.vx -= dot * nx; p.vy -= dot * ny; }
        }
      }
      if (p.x < R) { hit = Math.max(hit, -p.vx); p.x = R; p.vx = Math.max(0, p.vx); }
      if (p.x > W - R) { hit = Math.max(hit, p.vx); p.x = W - R; p.vx = Math.min(0, p.vx); }
      if (p.y < TOP) { hit = Math.max(hit, -p.vy); p.y = TOP; p.vy = Math.max(0, p.vy); }
      if (p.y > BOT) { hit = Math.max(hit, p.vy); p.y = BOT; p.vy = Math.min(0, p.vy); }
      return hit;
    }
    function blocked(x, y) {
      if (x < R || x > W - R || y < TOP || y > BOT) return true;
      for (const w of walls) { const cx = Math.max(w.x, Math.min(x, w.x + w.w)), cy = Math.max(w.y, Math.min(y, w.y + w.h)); if (Math.hypot(x - cx, y - cy) < R + 2) return true; }
      return false;
    }
    function aiDir(p, o) {
      let want;
      if (p.role === 'chaser') want = { x: (o.x + o.vx * 12) - p.x, y: (o.y + o.vy * 12) - p.y };
      else { want = { x: p.x - o.x, y: p.y - o.y }; want.x += (W / 2 - p.x) * 0.35; want.y += ((TOP + BOT) / 2 - p.y) * 0.35; }
      for (const k of pickups) { const d = Math.hypot(k.x - p.x, k.y - p.y); if (d < 160) { want.x += (k.x - p.x) * 1.5; want.y += (k.y - p.y) * 1.5; } }
      const wl = Math.hypot(want.x, want.y) || 1; want.x /= wl; want.y /= wl;
      let best = { x: 0, y: 0 }, bestS = -1e9;
      for (let a = 0; a < 16; a++) {
        const ang = a / 16 * Math.PI * 2, dx = Math.cos(ang), dy = Math.sin(ang);
        let s = dx * want.x + dy * want.y;
        if (blocked(p.x + dx * 40, p.y + dy * 40)) s -= 2; else if (blocked(p.x + dx * 80, p.y + dy * 80)) s -= 0.6;
        if (p.aiPrev) s += 0.15 * (dx * p.aiPrev.x + dy * p.aiPrev.y);
        if (s > bestS) { bestS = s; best = { x: dx, y: dy }; }
      }
      p.aiPrev = best; return best;
    }
    // purely visual, runs on both screens
    function cosmetic(dt) {
      particles.forEach(q => { q.x += q.vx; q.y += q.vy; q.vx *= 0.94; q.vy *= 0.94; q.life -= dt * 1.4; });
      particles = particles.filter(q => q.life > 0);
      for (const p of players) if (p.boost > 0 && Math.random() < 0.6) particles.push({ x: p.x - p.vx * 5, y: p.y + 30, vx: 0, vy: 0, life: 0.6, color: '#ffd166', r: 4 });
      if (shake > 0) shake = Math.max(0, shake - dt * 30);
    }

    const game = {
      start() { players.forEach(p => p.score = 0); round = 0; startRound(); },
      ai(i) { return aiDir(players[i], players[1 - i]); },
      action(a) { if (a === 'pause') { if (st === 'play') st = 'paused'; else if (st === 'paused') st = 'play'; } },
      fx(e) {
        if (e.k === 'burst') for (let i = 0; i < e.n; i++) { const a = Math.random() * 6.28, s = Math.random() * e.sp; particles.push({ x: e.x, y: e.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, color: e.c, r: 3 + Math.random() * 4 }); }
        if (e.k === 'shake') shake = e.v;
      },

      // ----- host / solo: the real game -----
      update(dt, inputs) {
        cosmetic(dt);
        if (msgT > 0) msgT -= dt;
        players.forEach(p => FC.springs(p, dt));
        if (st === 'paused' || st === 'over') return;
        if (st === 'countdown') {
          const before = Math.ceil(countdown); countdown -= dt; const after = Math.ceil(countdown);
          if (after !== before) {
            if (after > 0) { fx({ k: 'sfx', n: 'tick' }); players.forEach(p => p.sqv += 4); }
            else { fx({ k: 'sfx', n: 'go' }); st = 'play'; say('GO!', 0.8); players.forEach(p => p.sqv -= 8); }
          }
          return;
        }
        if (st === 'roundEnd') {
          roundEndT -= dt;
          if (roundEndT <= 0) {
            const w = players.find(p => p.score >= WIN);
            if (w) { st = 'over'; api.end(w.i, players.map(p => p.score)); }
            else { round++; startRound(); }
          }
          return;
        }
        timeLeft -= dt;
        const dist = Math.hypot(players[0].x - players[1].x, players[0].y - players[1].y);
        for (const p of players) {
          const o = players[1 - p.i], d = p.frozen > 0 ? { x: 0, y: 0 } : (inputs[p.i] || { x: 0, y: 0 });
          p.frozen = Math.max(0, p.frozen - dt); p.boost = Math.max(0, p.boost - dt); p.big = Math.max(0, p.big - dt);
          let sp = p.role === 'chaser' ? 5.0 : 4.6;
          if (api.mode === 'solo' && p.i !== api.me) sp *= 0.9;
          if (p.boost > 0) sp *= 1.55;
          const wasStill = Math.hypot(p.vx, p.vy) < 0.5;
          p.vx += (d.x * sp - p.vx) * 0.22; p.vy += (d.y * sp - p.vy) * 0.22;
          if (wasStill && (d.x || d.y)) p.sqv -= 3;
          p.x += p.vx * dt * 60; p.y += p.vy * dt * 60;
          const hit = resolveWalls(p);
          if (hit > 2) { p.sqv += hit * 2.2; p.rotv += (Math.random() - .5) * hit * 3; if (hit > 3.5) fx({ k: 'sfx', n: 'boing' }); }
          p.walk += Math.hypot(p.vx, p.vy) * dt * 3.2;
          if (p.frozen > 0) { p.sq = -0.22; p.sqv = 0; p.rot = Math.sin(FC.tAll * 60) * 0.05; }
          p.gagT -= dt; if (p.gagT <= 0) { p.gagT = 2.5 + Math.random() * 3.5; FC.gag(p); }
          p.emote = '';
          if (dist < 150) { if (p.role === 'runner') { p.emote = '😱'; p.rot += (Math.random() - .5) * 0.06; } else p.emote = p.i === 0 ? '😘' : '😤'; }
          for (const k of pickups) if (!k.taken && Math.hypot(k.x - p.x, k.y - p.y) < R + 20) {
            k.taken = true;
            if (k.type === 'bolt') { p.boost = 3; p.big = 3; p.sqv += 6; fx({ k: 'sfx', n: 'power' }); fx({ k: 'burst', x: k.x, y: k.y, c: '#ffd166', n: 16, sp: 4 }); say(p.name + ' ⚡ SPEED!', 1); }
            else { o.frozen = 1.4; fx({ k: 'sfx', n: 'freeze' }); fx({ k: 'burst', x: o.x, y: o.y, c: '#9fe8ff', n: 20, sp: 5 }); say(o.name + ' ❄️ UMFIII!', 1); }
          }
        }
        pickups = pickups.filter(k => !k.taken && (k.ttl -= dt) > 0);
        pickups.forEach(k => k.t += dt);
        pickupTimer -= dt;
        if (pickupTimer <= 0 && pickups.length < 2) {
          pickupTimer = 4 + Math.random() * 3;
          for (let tries = 0; tries < 40; tries++) {
            const x = 60 + Math.random() * (W - 120), y = TOP + Math.random() * (BOT - TOP);
            if (!blocked(x, y) && players.every(p => Math.hypot(p.x - x, p.y - y) > 150)) { pickups.push({ x, y, type: Math.random() < 0.65 ? 'bolt' : 'ice', ttl: 7, t: 0 }); break; }
          }
        }
        const ch = players.find(p => p.role === 'chaser'), ru = players.find(p => p.role === 'runner');
        if (dist < R * 2.1) {
          players.forEach(p => p.emote = '');
          ch.score++; ru.mad = ru.angry = true; ru.sq = 0.5; ru.sqv = 10; ru.rotv = 12;
          fx({ k: 'sfx', n: 'catch' }); fx({ k: 'shake', v: 14 }); fx({ k: 'burst', x: (ch.x + ru.x) / 2, y: (ch.y + ru.y) / 2, c: '#ff4f7b', n: 40, sp: 9 });
          st = 'roundEnd'; roundEndT = CATCH_DUR; say((Math.random() < 0.5 ? 'PIDICHEEE!' : 'THOOKKII!') + '  +1 ' + ch.name, CATCH_DUR);
        } else if (timeLeft <= 0) {
          timeLeft = 0; players.forEach(p => p.emote = '');
          ru.score++; ch.mad = ch.angry = true; ch.sqv = -9; ru.spinning = true;
          fx({ k: 'sfx', n: 'survive' }); fx({ k: 'burst', x: ru.x, y: ru.y, c: '#3ee08f', n: 40, sp: 8 });
          st = 'roundEnd'; roundEndT = CATCH_DUR; say('RAKSHAPETT!  +1 ' + ru.name, CATCH_DUR);
        }
      },

      // ----- online sync -----
      snapshot() {
        const r = v => Math.round(v * 100) / 100;
        return { st, rd: round, tl: r(timeLeft), cd: r(countdown), m: msg, mt: r(msgT), ly: layout,
          p: players.map(p => [r(p.x), r(p.y), r(p.vx), r(p.vy), p.score, p.role === 'chaser' ? 1 : 0, r(p.boost), r(p.frozen), r(p.big),
            p.mad ? 1 : 0, r(p.walk), r(p.sq), r(p.rot), r(p.spinA), p.emote, p.angry ? 1 : 0]),
          k: pickups.map(k => [r(k.x), r(k.y), k.type === 'bolt' ? 1 : 0, r(k.ttl), r(k.t)]) };
      },
      applySnapshot(s) {
        st = s.st; round = s.rd; timeLeft = s.tl; countdown = s.cd; msg = s.m; msgT = s.mt; setLayout(s.ly);
        s.p.forEach((a, i) => {
          const p = players[i];
          if (p.tx === undefined || Math.hypot(a[0] - p.x, a[1] - p.y) > 120) { p.x = a[0]; p.y = a[1]; }
          p.tx = a[0]; p.ty = a[1];
          Object.assign(p, { vx: a[2], vy: a[3], score: a[4], role: a[5] ? 'chaser' : 'runner', boost: a[6], frozen: a[7], big: a[8],
            mad: !!a[9], walk: a[10], sq: a[11], rot: a[12], spinA: a[13], emote: a[14], angry: !!a[15] });
        });
        pickups = s.k.map(a => ({ x: a[0], y: a[1], type: a[2] ? 'bolt' : 'ice', ttl: a[3], t: a[4] }));
      },
      clientUpdate(dt) {
        cosmetic(dt);
        const f = Math.min(1, dt * 18);
        for (const p of players) if (p.tx !== undefined) { p.x += (p.tx - p.x) * f; p.y += (p.ty - p.y) * f; }
      },

      // ----- drawing (both) -----
      draw() {
        if (shake > 0) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
        FC.drawBackground();
        for (const w of walls) {
          ctx.fillStyle = 'rgba(0,0,0,.25)'; FC.rr(w.x + 5, w.y + 7, w.w, w.h, 12); ctx.fill();
          const wg = ctx.createLinearGradient(w.x, w.y, w.x, w.y + w.h); wg.addColorStop(0, '#ff9cc2'); wg.addColorStop(1, '#d9578f');
          ctx.fillStyle = wg; FC.rr(w.x, w.y, w.w, w.h, 12); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; FC.rr(w.x + 2, w.y + 2, w.w - 4, w.h - 4, 10); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,.35)'; FC.heartPath(w.x + w.w / 2, w.y + w.h / 2 - 7, 14); ctx.fill();
        }
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        for (const k of pickups) {
          const s = 1 + Math.sin(k.t * 6) * 0.12, fade = k.ttl < 1.5 ? (Math.sin(k.t * 30) > 0 ? 1 : 0.3) : 1;
          ctx.globalAlpha = fade; ctx.fillStyle = k.type === 'bolt' ? 'rgba(255,209,102,.3)' : 'rgba(150,220,255,.3)';
          ctx.beginPath(); ctx.arc(k.x, k.y, 22 * s, 0, 7); ctx.fill();
          ctx.font = (28 * s) + 'px sans-serif'; ctx.fillText(k.type === 'bolt' ? '⚡' : '❄️', k.x, k.y + 2); ctx.globalAlpha = 1;
        }
        ctx.textBaseline = 'alphabetic';
        for (const q of particles) { ctx.globalAlpha = Math.max(0, q.life); ctx.fillStyle = q.color; ctx.beginPath(); ctx.arc(q.x, q.y, q.r, 0, 7); ctx.fill(); }
        ctx.globalAlpha = 1;
        players.forEach(p => p.tag = p.i === api.me ? ' (you)' : '');
        [...players].sort((a, b) => a.y - b.y).forEach(p => { p.angry = p.angry && st === 'roundEnd'; FC.drawChar(p); });
        // HUD
        ctx.fillStyle = 'rgba(20,8,30,.75)'; ctx.fillRect(0, 0, W, 42);
        players.forEach((p, idx) => {
          const f = FC.faces[p.i], ih = 34, iw = f.naturalWidth ? ih * f.naturalWidth / f.naturalHeight : ih, x = idx === 0 ? 12 : W - 12;
          if (f.complete) ctx.drawImage(f, idx === 0 ? x : x - iw, 4, iw, ih);
          ctx.font = `800 19px ${FC.FONT}`; ctx.fillStyle = '#fff1f7'; ctx.textAlign = idx === 0 ? 'left' : 'right';
          const hearts = '❤'.repeat(p.score) + '♡'.repeat(Math.max(0, WIN - p.score));
          ctx.fillText(idx === 0 ? p.name + '  ' + hearts : hearts + '  ' + p.name, idx === 0 ? x + iw + 10 : x - iw - 10, 28);
        });
        const frac = Math.max(0, timeLeft / ROUND_TIME), bw = 240, bx = W / 2 - bw / 2;
        ctx.fillStyle = 'rgba(255,255,255,.12)'; FC.rr(bx, 13, bw, 16, 8); ctx.fill();
        ctx.fillStyle = frac < 0.25 ? '#ff4f7b' : '#ffd166'; FC.rr(bx, 13, Math.max(16, bw * frac), 16, 8); ctx.fill();
        ctx.textAlign = 'center'; ctx.fillStyle = '#2a1030'; ctx.font = `800 12px ${FC.FONT}`;
        ctx.fillText('ROUND ' + (round + 1) + ' · ' + Math.ceil(timeLeft) + 's', W / 2, 26);
        if (st === 'countdown') {
          const n = Math.ceil(countdown), ch = players.find(p => p.role === 'chaser');
          ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 42, W, H - 42);
          const f = countdown - Math.floor(countdown);
          ctx.save(); ctx.translate(W / 2, H / 2 + 40); ctx.scale(0.7 + f * 0.5, 0.7 + f * 0.5);
          ctx.font = `800 120px ${FC.FONT}`; ctx.fillStyle = '#fff'; ctx.fillText(Math.max(1, n), 0, 0); ctx.restore();
          ctx.font = `800 28px ${FC.FONT}`; ctx.fillStyle = '#ff7aa8';
          ctx.fillText(ch.i === api.me ? '😈 You are the CHASER' : '🏃 You are the RUNNER, run from ' + ch.name + '!', W / 2, H / 2 - 80);
        }
        if (msgT > 0) {
          ctx.save(); ctx.globalAlpha = Math.min(1, msgT * 2);
          ctx.font = `800 46px ${FC.FONT}`; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(40,0,30,.7)'; ctx.fillStyle = '#ffd166';
          ctx.strokeText(msg, W / 2, 100); ctx.fillText(msg, W / 2, 100); ctx.restore();
        }
        if (st === 'paused') {
          ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(0, 42, W, H - 42);
          ctx.font = `800 60px ${FC.FONT}`; ctx.fillStyle = '#fff'; ctx.fillText('PAUSED', W / 2, H / 2);
          ctx.font = `600 20px ${FC.FONT}`; ctx.fillText('press P or ⏸ to continue', W / 2, H / 2 + 40);
        }
      },
    };
    return game;
  },
});
