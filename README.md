# Vibe Dev Tycoon

Browser idle tycoon with two decisions at its heart: ship it or beta, sell or hold. Around them: haggling, a market place with bot studios, devlog promises, quarrelling player groups, genres in fashion, sequels, rival releases, a daily challenge and trophies. And two things to do by hand: cut the finishing touch before a release, and squash the bugs on the desk (but not the features). UI in German.

Play: https://mniklas189-png.github.io/vibe-dev-tycoon/

Needs Node 20 or newer, nothing to install.

```bash
npm start      # http://localhost:5173 (PORT=8080 npm start for another port)
npm test       # rules, saves, offline, balance (about 2 seconds)
npm run sim    # 300 runs per strategy; "node sim/run.js 1000 360" for runs and days
```

## Where things are

| Path | Content |
|---|---|
| `src/config/balance.js` | every tunable number |
| `src/config/assistants.js` | assistant names and their trade-off, the only place the names appear |
| `src/config/rivals.js` | names of the bot studios, their games and their big releases |
| `src/i18n/ideas.de.js` | project ideas per genre |
| `src/i18n/de.js` | all UI text; for English add `en.js` and switch the export in `src/ui/text.js` |
| `src/core/` | rules without browser, clock or `Math.random`: `formulas`, `engine`, `save`, `rng` |
| `src/ui/` | `app` (clock, input, saving), `desk` and `dialogs` (markup), `records` (challenge results), `play` (bugs, blade, floating numbers), `sound`, `art`, `morph`, `style.css` |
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

`dev` works on localhost only and changes the real save.

## Daily challenge

The date (local calendar day) is the seed. Fashion, rival releases and the bugs on the desk use dice of their own (`state.world`, `state.desk`), so their calendar is the same for everyone, whatever they do. The attempt has its own save and stands still while nobody watches; the studio is untouched. Results live in the browser, there is no server and no protection against cheating.

## Assets

IBM Plex Sans Condensed and IBM Plex Mono, SIL Open Font License 1.1, unmodified, see `assets/fonts/LICENSE.txt`. Song and sound effects: recordings from Freesound, all CC0, see `assets/audio/CREDITS.md`. Cover art is drawn by `src/ui/art.js`.
