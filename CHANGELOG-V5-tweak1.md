# PopAttackV5-tweak1: cosmic title screen

Starts from V5 official (`27987d0`). Title screen only: gameplay, stages, world map and the pause/clear/over screens are unchanged (`tests/opt-replay.mjs` is identical to V5: 9,600 states and every pixel hash).

- **Background:** a painted deep-space sky (`title-cosmos.webp`) with nebulae, a spiral galaxy and a ringed planet replaces the harbor on the title. The planet sits upper right so Marcos's medallion never covers it. The existing vignette stays on top so the wordmark and buttons keep their contrast.
- **Twinkle:** two transparent star tiles fade in and out over each other (3.4 s and 2.6 s, opacity only).
- **Comets:** two CSS shooting stars cross the sky head-first towards the lower left (every 9 s and 13 s).
- **Yamcha and Kika** sit on a floating asteroid that rises from the bottom edge and bobs gently (4.2 s, 5 px, ±0.6°). Their own animations and sizes are unchanged. On short landscape screens (height ≤ 560 px) the pair sits lower so they never cover the "Play menu music" button.
- **Performance:** every effect is a static image or a transform/opacity CSS animation. The title no longer paints the tide canvas while the cosmic screen covers it. Reduced-motion turns all of it off and hides the comets.
- **Assets:** `tools/cosmic_title.py` bakes all four webp files from `art/title-cosmos/` (about +190 KB).
- **Marcos's medallion:** the old gameplay launcher (gun) is gone and his shoulder bag is back, as the game no longer uses a gun. Same art, same 64-frame wave and same still. `tools/title_marcos_bag.py` replays the original title pipeline (commit `fe455bf`) with only the launcher step skipped. With that step left on, the replay is byte-identical to the V5 files.
- **Gameplay (user): green ending no longer grants the 2 s immunity.** When a green aura runs out, Marcos can be hit straight away. Gold ending was already like this: the blue shield stays (round 16). The 2 s still follows a lost life, a broken blue shield and time-up with an aura on. Verified in the game: green ending gave 1.9 s of immunity in V5 and gives 0 now. The `opt-replay` run is still identical to V5, because none of its scripted games has a green aura ending.
