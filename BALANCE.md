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
| Pro, cost per day | $30 | $45 | same |
| Studio contract, cost per day | $120 | $150 | same |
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

## Result, 300 runs each

| Strategy | Median cash | Reaches $20,000 | Best of three | Bankrupt |
|---|---|---|---|---|
| Cautious | $25,958 | 94% | 78% | 0% |
| Risky (ships directly up to 45% risk) | $21,659 | 64% | 22% | 0% |
| Random | $1,512 | 0% | 0% | 12.3%, 0.7% before day 40 |

One habit changed at a time, everything else equal:

| Habit | Median cash |
|---|---|
| Beta above 20% risk, sells when the price is right | $28,160 |
| Hotfixes instead of content updates | $28,253 |
| Always beta | $26,233 |
| Never beta | $17,411 |
| Never sells | $24,546 |
| Always sells | $16,505 |
| No updates at all | $4,693 |
| Free tier only | $14,075 |
| Freelance only | $2,924 |

Two definitions moved after results were in:

- The target was $5,000 at first. Every sensible bot reached it, so it became $20,000.
- The first risky bot shipped everything directly and never came first. It lives on as the `reckless` probe ($3,865).

Known soft spots: bots that manage their money never go bankrupt, and small hotfixes are as good as content updates.

Reference cases: cooling, offer $54 and holding $53. Growing, offer $216 and holding $469 (brief: $490; the audience limit takes the difference).
