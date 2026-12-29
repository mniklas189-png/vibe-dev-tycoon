# Balance log

Changes against the numbers in the brief. The bots in `sim/` play 180 days (30 minutes at 1x).

## Why anything changed

The first draft used the brief's numbers plus a few softer versions of the rules below. Its simulation showed two fake decisions and a pacing problem:

- Repeated major updates kept every game growing. A careful bot owned $630,000 after 30 minutes.
- "Always run a beta" beat "never" by almost 4 to 1, and never selling cost nothing.
- Plus was affordable after about 1 minute instead of 5 to 10.

## Changed values

| Value | Brief | Now | Reason |
|---|---|---|---|
| Plus, cost per day | $8 | $15 | the bill should be felt |
| Pro, cost per day | $30 | $60 | same, $45 in the first version |
| Studio contract, cost per day | $120 | $230 | same, $150 in the first version |
| Freelance job | always $15 | $15, then $9, $5, $3 on the same day | on the paid tiers, freelancing alone covered the bill without any risk |

Unchanged: points, slots, quality curve, launch players, income, server costs, trend formula and clamp, update costs and base risks, beta cost and 85% detection, rollback window, offer formula, debt and offline rules.

## Added rules

| Rule | Value | Reason |
|---|---|---|
| Setup fee, once per tier | $500 / $2,000 / $8,000 | puts Plus at about day 25 to 37 |
| Ageing speeds up per successful major update | +35% each | every game ends some day, so selling matters |
| Genre audience limit | 540 to 1,230 players | growth and hype slow down near it |
| Gains shrink as quality and reviews approach 100 | × (0.25 + missing share) | no endless polishing |
| A beta keeps 25% of the hype, for new players and reviews | 25%, first 35% | direct release needs a real advantage |
| Hype recovers over 6 days, 2 days between updates | | stops update spam |
| Each patch rolls its own risk | 0.4 to 1.6 × base | otherwise every major update is the same decision |
| Market mood | up to ±2.5 points, part of the shown trend | without it the projection would be exact |
| Build speed | 2 / 3 / 5 / 10 points per day (2 / 2.5 / 3 / 4 since the sixth version) | first release after about a minute, since the sixth version about two |
| Projects | 2 at a time, 60 points each (3 with the second room) | keeps the desk readable |
| A broken patch makes the buyer withdraw | | an open offer would be free insurance |
| Day 0 waits for the first project | | reading costs no rent |

The brief describes update gains only in words ("small", "medium", "large"). The ranges for gains and damage in `balance.js` are therefore new numbers. A broken patch brings the damage and none of the gain.

## Second version: promises, player groups, fashion, haggling, market place

The numbers are in `balance.js`. What the simulation changed:

- First promise values made "always promise the biggest" win clearly. Costs went up, wishlists went down.
- The other studios first asked a price from the offer formula. That undervalues fresh games, so buying and selling at once beat everything. They now ask what the game should still earn, ±30%, and a bought game gets no offers for 10 days.
- All of it together made money too easy, so Pro and Studio cost more per day and the fashion bonus is 30% instead of 40%.
- Haggling: one try per deal, decided by one roll made when the offer appears.

## Third version: sequels, rival releases, daily challenge

- Sequels first gave a flat bonus and changed nothing (median $25,304 with, $25,243 without). Fans now grow with every day on the market, up to day 40, so keeping a game is worth something.
- Selling one part ends the whole series. Otherwise one could sell every part right after planning the next.
- Rival releases started at -30% launch players and 6 to 13% loss. Reacting to them made no difference, so they became -40% and 12 to 22%, and only the last 2 days before protect a game.
- Fashion now comes from separate dice, so the same seed gives different runs than before.
- Challenge: 30 days, $300, tier Plus. 120 dates per bot, medians: sensible bot $2,253, always sells $1,606, freelance only $624, random $75. (The bots stay on Plus there: the normal ones buy Pro just before the end and lose $2,000.)

## Fourth version: eight genres

Horror, racing, strategy and role-playing games joined. Playing only one genre, 300 runs each:

| Genre | Median | Genre | Median |
|---|---|---|---|
| Puzzle | $23,808 | Horror | $26,916 |
| Roguelike | $25,876 | Racing | $27,496 |
| Party | $26,985 | Strategy | $25,422 |
| Simulation | $27,459 | Role-playing | $26,229 |

- Results react strongly to these values: horror with 16% more money per player made $35,000.
- Party was already the best genre, its audience limit went from 1,350 to 1,230.
- With eight genres a rival hits one's own less often, so the next one is announced 4 to 8 days after the last instead of 7 to 12.
- Always running a beta had caught up with judging each case. A beta now keeps 25% of the hype instead of 35%.
- The sensible bot was too picky as a seller. It now takes any offer that reaches the cautious estimate. That is why judging each case now beats always selling clearly.

(Measured before the fifth version, which adds about 10% to all of them.)

## Fifth version: things to do by hand

- Finishing touch: once per project, up to three cuts along a line, each narrower and faster. Stop and keep +2, +4 or +7 quality, or risk it. A miss only costs the bonus.
- Bugs crawl over the desk on about every other day. Squashing one pays a quarter of a day's points, a golden one half a day's income. Features carry a flag: squashed they cost 2 trust, left alone they bring 2.
- Bugs come from dice of their own (`state.desk`), so they are the same for everyone with the same seed.
- Both are a bonus on top. Whoever ignores them earns what the version before earned, nothing else had to change.

What the bots assume: they catch 70% of the bugs and hit the three cuts with 90%, 70% and 45%.

| Player | Median cash |
|---|---|
| Ignores both | $26,287 |
| Finishing touch only | $27,261 |
| Bugs only | $27,712 |
| Both, stops after cut 1 / 2 / 3 | $28,325 / $29,514 / $28,509 |
| Both, three cuts with a very steady hand | $30,321 |

So the third cut is only worth it for those who are good at it.

## Sixth version: slower, harder, and a company

What was wrong: a game was out after three days, and with the best tier there was nothing left to buy.

- Making a game has three phases: concept (2 days, waits for a decision on the direction), production (points per day, bugs appear) and test (at least 2 days, bugs are fixed). The earliest release is about day 9 instead of 3. Known bugs cost reviews and players, so "ship or wait" is a real question.
- One bug hunt by hand per day, at most 4 bugs.
- Reviews lose a point every 12 days of the calendar: standards rise.
- Quality of live games wears off, and the audience depends on it.
- Employees: wages every day, moods, raises. They build, design, test, market, work on the engine or look after live games. One person can look after 3 live games alone, every further one earns 60% less until someone is put on it.
- Rooms, an engine with 4 × 5 levels, big productions (4 × the points and the audience, needs rooms and 3 people) and an award show every 60 days whose rivals get better. These four are what the money is for after the best tier.
- A beta costs 4 points instead of 2. With 2, always running one was as good as judging each case.
- Tiers cost less per day (Pro $50, Studio $190), because wages and rent came on top.

## Result, 300 runs each, 180 days

Older tables above were measured with the rules of their time.

| Strategy | Median cash | Reaches $20,000 | Bankrupt |
|---|---|---|---|
| Cautious | $18,739 | 39% | 0% |
| Risky (ships directly up to 45% risk) | $17,018 | 25% | 0% |
| Random | $0 | 0% | 85.7%, 41.3% before day 40 |

One habit changed at a time, everything else equal:

| Habit | Median cash |
|---|---|
| Judges each case, hires after the matching tier | $19,446 |
| Always beta / never beta | $18,582 / $14,119 |
| Never sells / always sells | $17,967 / $15,482 |
| Direction by case / always content / always polish / always crazy | $19,446 / $18,476 / $18,601 / $18,860 |
| Never hunts bugs | $17,409 |
| Never hires | $17,492 |
| Hires too early | $11,904 |
| Hires, but nobody looks after live games | $8,468 |
| No pizza / no breaks | $18,157 / $17,981 |
| No engine / no big productions | $18,477 / $17,524 |
| Free tier only | $15,125 |
| Freelance only | $3,079 |

After 360 days (60 runs), where the company pays off:

| Habit | Median cash |
|---|---|
| Everything | $183,342 |
| No engine | $167,805 |
| No big productions | $75,900 |
| Never hires | $56,095 |

The target did not move: $20,000 on day 180 was reached by 97% of the careful runs before, now by about 40%, which is what "harder" was meant to do. The challenge marks went to $900 and $1,500 (medians: judging 926, cautious 874, risky 1,234, without employees 1,497).

Known soft spots: in the short daily challenge employees do not pay off, whoever works alone gets further. The runs with employees also vary more, because the last investments have not come back yet on day 180. Big productions are by far the strongest thing in the late game. Fixing the last bugs or not (shipping as soon as allowed: $19,340) hardly matters to the bots, because they hunt by hand.

Reference cases: growing, holding $440 (brief: $490; wear and the audience limit take the difference).
