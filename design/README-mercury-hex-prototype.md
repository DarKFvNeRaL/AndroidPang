# Mercury hex stones — development prototype

The user-selected concept is `art/mercury/mercury-stone-concept.png`; the runtime WebP is `web/assets/mercury-hex-stone.webp`. The game implementation is `web/mercury-stone.js`, with integration in game, materials, bricks, UFO contacts and tutorial. Four original size tiers and the binary split tree remain. Stones rotate around their centres, move in straight lines and ricochet from solid surfaces; they do not collide with one another. Children depart on mirrored straight paths.

The rendered outline and gameplay polygons are the same regular rotating hexagon. Swept SAT handles translation; angular movement is sub-stepped, so continuous rotation and tricky simultaneous contacts are numerically approximated. `mercury-hex-geometry.mjs` is an earlier standalone fixed-angle geometry exploration, NOT loaded by the game. `tests/mercury-stones.mjs` exercises the integrated game; `tests/mercury-long-probe.mjs` checks 20 simulated seconds of all 10 Mercury starting waves, not full playthroughs. `tests/mercury-hex-geometry.mjs` checks the earlier exploration.

Still needed: human playthrough and tuning across stages, narrow-screen and Android device performance checks, smallest-tier visual review, power-up and complex simultaneous-contact testing. No APK or release was requested.
