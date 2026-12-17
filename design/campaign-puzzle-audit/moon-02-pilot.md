# Moon 02 — Silver Rim: first puzzle pilot (in progress)

## Baseline finding
The user identified the old layout as basic. It had a single laddered platform and two separate horizontal glass rows, with no gold brick. No evidence established that the three features created a meaningful sequence.

## Implemented pilot
- Climb the right ladder to the upper deck.
- Step off its left edge onto the lower, ladderless terrace.
- Shoot the optional gold brick from the terrace. The terrace intercepts a vertical shot from the floor directly underneath it; the extra life lands on the terrace.
- Other glass rows and the initial balls remain, giving the player action pressure while traversing. Ordinary glass loot is random and is not required to complete the route.

The gold brick is currently explicitly gold, so it drops a life on Moon 02 on every run. This is an experimental one-fixed-stage-per-world model (as on Earth stage 5), not a completed balancing decision for the five-world campaign. Existing Mercury/Venus randomized spot rules are unchanged. Mars still has no gold brick; resolve this during the wider redesign.

## What was actually verified
`tests/moon2-puzzle-pilot.mjs` executes the real beam, brick and pickup logic at widths 185, 300, 536, and 850 game units. It checks that vertical floor fire is blocked by the terrace, vertical fire from the terrace hits the gold, the upper deck's left edge lies over the lower terrace, hitting the gold spawns a life, and the life comes to rest on that terrace. `tests/new-world-smoke.mjs` loads all 50 stages; `tests/stage-layout-audit.mjs` checks exact-layout uniqueness and basic bounds.

Additional tests exercise the real ladder climb, controlled drop and life collection, and sample vertical and diagonal ground shots at all four widths. They do not prove survivability, all bypasses, or difficulty. No ball containment is claimed. A real player must verify these actions under ball pressure, clearing all split balls, alternate destruction orders and both touch/keyboard controls. Do not describe this pilot or the campaign as final without those checks.
