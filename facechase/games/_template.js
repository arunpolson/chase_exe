// games/_template.js — copy this file to start a new game.
// 1. Copy it to games/mygame.js and change id/title/emoji/desc.
// 2. Add <script src="games/mygame.js"></script> in index.html (next to chase.js).
// It then shows up on the "Pick a game" screen, works online and in practice mode,
// and gets the shared result board (winner dances, loser cries) and "ummaa bye byee" for free.
//
// How online works: the room creator's device (the host) runs update() and the real game.
// The other device only draws: it gets snapshot() 30 times a second through applySnapshot().
// Anything both screens should see or hear once (sounds, explosions) goes through api.fx().
//
// api.me      -> 0 if this device is Arun, 1 if Deleena
// api.mode    -> 'online' or 'solo'
// api.fx(e)   -> e.g. api.fx({ k: 'sfx', n: 'catch' }) plays a sound on both screens;
//                any other e is passed to your fx(e) on both screens (for particles, shake…)
// api.end(winnerIndex, [arunScore, deleenaScore]) -> shows the result board on both screens
//
// Helpers in js/core.js: FC.ctx (canvas, 960×640), FC.drawBackground(), FC.newChar(i), FC.drawChar(p),
// FC.springs(p, dt), FC.gag(p), FC.rr(), FC.heartPath(), FC.faces, FC.madFaces, FC.sfx, FC.FONT.

FC.registerGame({
  id: 'mygame',                 // unique, no spaces
  title: 'My Game',
  emoji: '🎮',
  desc: 'One line about how to play.',
  create(api) {
    const ctx = FC.ctx;
    const players = [FC.newChar(0, { score: 0 }), FC.newChar(1, { score: 0 })];

    return {
      start() {                 // host/solo: new match
        players[0].x = 300; players[1].x = 660; players.forEach(p => { p.y = 380; p.score = 0; });
      },
      update(dt, inputs) {      // host/solo: inputs[0] is Arun's {x,y}, inputs[1] is Deleena's (each -1..1)
        for (const p of players) {
          const d = inputs[p.i] || { x: 0, y: 0 };
          p.vx = d.x * 5; p.vy = d.y * 5; p.x += p.vx * dt * 60; p.y += p.vy * dt * 60;
          p.walk += Math.hypot(p.vx, p.vy) * dt * 3; FC.springs(p, dt);
        }
        // when someone wins: api.end(winnerIndex, players.map(p => p.score));
      },
      ai(i) { return { x: 0, y: 0 }; },   // solo: what the computer player does (optional)
      action(a) {},                        // 'pause' (optional)
      snapshot() { return players.map(p => [p.x, p.y, p.vx, p.vy, p.walk, p.sq, p.rot, p.score]); },
      applySnapshot(s) { s.forEach((a, i) => Object.assign(players[i], { x: a[0], y: a[1], vx: a[2], vy: a[3], walk: a[4], sq: a[5], rot: a[6], score: a[7] })); },
      clientUpdate(dt) {},                 // guest: smoothing (optional)
      fx(e) {},                            // both: visual effects sent with api.fx
      draw() { FC.drawBackground(); players.forEach(p => FC.drawChar(p)); },
    };
  },
});
