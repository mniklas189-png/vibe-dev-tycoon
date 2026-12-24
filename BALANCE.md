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
| Genre audience limit | 550 to 1,350 players | growth and hype slow down near it |
| Gains shrink as quality and reviews approach 100 | × (0.25 + missing share) | no endless polishing |
| A beta keeps 35% of the hype, for new players and reviews | 35% | direct release needs a real advantage |
| Hype recovers over 6 days, 2 days between updates | | stops update spam |
| Each patch rolls its own risk | 0.4 to 1.6 × base | otherwise every major update is the same decision |
| Market mood | up to ±2.5 points, part of the shown trend | without it the projection would be exact |
| Build speed | 2 / 3 / 5 / 10 points per day | first release after about a minute |
| Projects | 2 at a time, 60 points each | keeps the desk readable |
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
- Challenge: 30 days, $300, tier Plus. 120 dates per bot, medians: sensible bot $2,085, always sells $1,611, freelance only $624, random $81.

## Result, 300 runs each

| Strategy | Median cash | Reaches $20,000 | Best of three | Bankrupt |
|---|---|---|---|---|
| Cautious | $26,062 | 95% | 91% | 0% |
| Risky (ships directly up to 45% risk) | $19,199 | 41% | 9% | 0% |
| Random | $402 | 0% | 0% | 31%, 5.3% before day 40 |

One habit changed at a time, everything else equal:

| Habit | Median cash |
|---|---|
| Beta above 20% risk, sells when the price is right, asks 10% more, sequels after 20 days | $26,214 |
| Hotfixes instead of content updates | $26,583 |
| Always beta | $25,170 |
| Never beta | $15,285 |
| Never sells | $20,100 |
| Always sells | $25,956 |
| No sequels / at once / after 20 days / after 30 days | $24,476 / $25,756 / $26,214 / $26,531 |
| Ignores rival releases | $25,556 |
| Never haggles / asks 20% / asks 35% | $24,272 / $26,165 / $25,254 |
| Never buys on the market place | $25,999 |
| Promises nothing / small / medium / big | $23,568 / $25,232 / $26,792 / $26,923 |
| Player groups: core / casual / compromise / ignore | $26,430 / $26,586 / $26,382 / $25,738 |
| No updates at all | $1,907 |
| Free tier only | $14,915 |
| Freelance only | $2,924 |

Two definitions moved after results were in:

- The target was $5,000 at first. Every sensible bot reached it, so it became $20,000.
- The first risky bot shipped everything directly and never came first. It lives on as the `reckless` probe ($4,463).

Known soft spots: always selling is still only 1% behind judging each case (always running a beta 4%), the offer formula from the brief is generous. Bots that manage their money never go bankrupt, small hotfixes are as good as content updates, risky play comes first in 9% of the runs, and buying on the market place neither helps nor hurts the bots.

Reference cases: cooling, offer $54 and holding $53. Growing, offer $216 and holding $469 (brief: $490; the audience limit takes the difference).
