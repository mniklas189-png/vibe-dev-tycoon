# Vibe Dev Tycoon

Browser idle tycoon in a 3D studio, with two decisions at its heart: ship it or beta, sell or hold. Around them: haggling, a market place with bot studios, devlog promises, quarrelling player groups, genres in fashion, sequels, rival releases, a daily challenge and trophies. And three things to do by hand: hunt bugs in a game that is being tested, cut the finishing touch before a release, and squash the bugs on the desk (but not the features). UI in German.

A game takes time: concept, production, test. With the first release come applicants. Employees build, design, test, market or look after live games, and want wages, breaks and now and then pizza. After the best AI tier the money goes into rooms, an engine of one's own, big productions and the award show every 60 days.

The studio is a room one can touch: drag energy cells (AI points) onto a monitor, press the stamp to release, pick up the phone for a freelance job, open the envelopes, look at the shelf. The arcade machine lets you play your own released games, one small game per genre. Some things are only toys: the paper toss, the duck, the lamp, the blinds, the chair, the vacuum cleaner. Toys and the arcade pay nothing, so the balance and the daily challenge stay as they are. The first visit asks whether to play in 3D or in 2D, one page with everything on it. The switch "2D / 3D" in the header changes it any time, the save is the same. 2D is also the fallback without WebGL, and three.js is only loaded for 3D.

Play: https://mniklas189-png.github.io/vibe-dev-tycoon/

Needs Node 20 or newer, nothing to install.

```bash
npm start      # http://localhost:5173 (PORT=8080 npm start for another port)
npm test       # rules, saves, offline, balance (about 15 seconds)
npm run sim    # 300 runs per strategy; "node sim/run.js 1000 360" for runs and days
```

## Where things are

| Path | Content |
|---|---|
| `src/config/balance.js` | every tunable number |
| `src/config/assistants.js` | assistant names and their trade-off, the only place the names appear |
| `src/config/rivals.js` | names of the bot studios, their games and their big releases |
| `src/config/staff.js` | first names and colours of the employees |
| `src/i18n/ideas.de.js` | project ideas per genre |
| `src/i18n/de.js` | all UI text; for English add `en.js` and switch the export in `src/ui/text.js` |
| `src/core/` | rules without browser, clock or `Math.random`: `formulas`, `engine`, `team` (employees, rooms, own engine, award show), `save`, `rng` |
| `src/ui/` | `app` (clock, input, saving), `desk` and `dialogs` (markup), `records` (challenge results), `play` (bugs, blade, floating numbers), `hunt` (bug hunt), `sound`, `art`, `morph`, `style.css` |
| `src/ui/studio.js` | what the 3D studio shows, worked out from the state, testable without a browser |
| `src/ui/room.js` | connects page and 3D: panel, dock, marks above things, speech bubbles, fallback |
| `src/ui/scene/` | the 3D itself: `room` (furniture), `robots`, `team` (employees, second room, engine), `camera`, `effects`, `parts` (materials, drawn textures), `index` (pointer, drawing the state, toys) |
| `src/games/` | the eight mini-games of the arcade machine, `kit.js` is what they share; `src/ui/arcade.js` starts them and keeps the records |
| `vendor/three/` | three.js r179, unmodified, MIT |
| `sim/` | bots that use the same actions as the UI and only see what the player sees |
| `BALANCE.md` | what differs from the original brief, and why |

## Testing by hand

Open `http://localhost:5173/?dev` and use the console:

```js
dev.seed(5)        // new game with a fixed seed
dev.days(3)        // skip days
dev.challenge('2026-12-24') // the daily challenge of any date
dev.edit(s => { s.cash = 700 })
dev.edit(s => { Object.assign(s.games[0].drafts.major, { broken: true, betaFinds: false }) })
```

`/test/games.html` starts every mini-game on its own.

`dev` works on localhost only and changes the real save.

## Daily challenge

The date (local calendar day) is the seed. Fashion, rival releases and the bugs on the desk use dice of their own (`state.world`, `state.desk`), so their calendar is the same for everyone, whatever they do. The attempt has its own save and stands still while nobody watches; the studio is untouched. Results live in the browser, there is no server and no protection against cheating.

## Assets

IBM Plex Sans Condensed and IBM Plex Mono, SIL Open Font License 1.1, unmodified, see `assets/fonts/LICENSE.txt`. Song and sound effects: recordings from Freesound, all CC0, see `assets/audio/CREDITS.md`. Cover art is drawn by `src/ui/art.js`, the furniture is built in code by `src/ui/scene/room.js`. three.js: MIT, see `vendor/three/LICENSE`.
