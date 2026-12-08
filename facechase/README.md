# Arun 💕 Deleena Arcade

A tiny two-player arcade you can play together from two different devices, anywhere.
The first game is **Face Chase**. More games can be added as files in `games/`.

## Files

```
index.html          the page: screens, buttons, styles
js/core.js          shared stuff: canvas, sounds, controls, the characters, drawing helpers
js/net.js           online connection between the two devices (PeerJS, peer-to-peer)
js/hub.js           home screen, rooms, game picker, result board, "ummaa bye byee"
games/chase.js      Face Chase
games/_template.js  starting point for a new game (not loaded until you add it)
assets/             face pictures
```

## How to play

1. One of you opens the website, taps who you are, and taps **Create room**.
2. Send the link (or the 5-letter code) to the other person.
3. They open the link (or type the code and tap **Join**). It connects and you both see **Pick a game**.
4. Controls: **W A S D** or the **arrow keys** on a computer. On a phone, drag anywhere on the game. Phones work best turned sideways.

**Practice vs computer** works on one device without a room.

## Put it online for free (pick one)

**Netlify Drop (easiest, 1 minute)**
1. Unzip the folder.
2. Go to https://app.netlify.com/drop and drag the whole `facechase` folder onto the page.
3. You get a link like `https://something-random.netlify.app`. Make a free account to keep it permanently and give it a nicer name.

**GitHub Pages**
1. Create a new repository on GitHub and upload all files (keep the folders).
2. Settings → Pages → Source: "Deploy from a branch", Branch: `main`, folder `/ (root)` → Save.
3. After a minute it's live at `https://YOUR-USERNAME.github.io/REPO-NAME/`.

**Cloudflare Pages:** Workers & Pages → Create → Pages → "Upload assets" → drag the folder.

Note: whoever has the website link can open the site and see the photos. Rooms are private, though: someone can only play with you if they have your room code.

## Run it on your own computer

Online play needs the page served over http(s). Double-clicking index.html only works for practice mode.

```
cd facechase
python -m http.server 8000
```

Then open http://localhost:8000

## Add a new game

1. Copy `games/_template.js` to `games/mygame.js` and change `id`, `title`, `emoji`, `desc`.
2. In `index.html`, add `<script src="games/mygame.js"></script>` right after the chase.js line.
3. Write the game in `update()` (rules) and `draw()` (picture). Call `api.end(winner, scores)` when someone wins.

Online sync, practice mode, the result board and the bye popup work automatically.

## How the online part works

The person who creates the room is the **host**: their device runs the game and sends the picture data
to the other device 30 times a second. The other device sends only its controls. The devices talk
directly to each other (WebRTC). PeerJS's free public service is used only to introduce them.
On very strict networks (some office or university Wi-Fi) the connection can fail. Switching one
phone to mobile data usually fixes it.
