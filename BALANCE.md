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

## Result, 300 runs each

| Strategy | Median cash | Reaches $20,000 | Best of three | Bankrupt |
|---|---|---|---|---|
| Cautious | $23,459 | 88% | 85% | 0% |
| Risky (ships directly up to 45% risk) | $18,230 | 32% | 15% | 0% |
| Random | $474 | 0% | 0% | 29.7%, 5.3% before day 40 |

One habit changed at a time, everything else equal:

| Habit | Median cash |
|---|---|
| Beta above 20% risk, sells when the price is right, asks 10% more, sequels after 20 days | $26,287 |
| Hotfixes instead of content updates | $26,688 |
| Always beta | $25,589 |
| Never beta | $15,843 |
| Never sells | $17,476 |
| Always sells | $24,797 |
| No sequels / at once / after 20 days / after 30 days | $24,579 / $25,739 / $26,287 / $26,547 |
| Ignores rival releases | $25,915 |
| Never haggles / asks 20% / asks 35% | $24,742 / $25,572 / $24,231 |
| Never buys on the market place | $26,052 |
| Promises nothing / small / medium / big | $23,169 / $24,624 / $26,543 / $27,127 |
| Player groups: core / casual / compromise / ignore | $26,203 / $26,294 / $25,861 / $24,672 |
| No updates at all | $1,996 |
| Free tier only | $13,515 |
| Freelance only | $2,924 |

Two definitions moved after results were in:

- The target was $5,000 at first. Every sensible bot reached it, so it became $20,000.
- The first risky bot shipped everything directly and never came first. It lives on as the `reckless` probe ($4,320).

Known soft spots: always running a beta is only 3% behind judging each case. Rival releases cost those who ignore them little (1%). Bots that manage their money never go bankrupt, small hotfixes are as good as content updates, and buying on the market place neither helps nor hurts the bots.

Reference cases: cooling, offer $54 and holding $53. Growing, offer $216 and holding $469 (brief: $490; the audience limit takes the difference).
