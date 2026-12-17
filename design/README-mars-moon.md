# Mars and Moon — local development status

The five-world integration is a **prototype**, not a release. No APK was built.
Local `web/worlds.js` currently enables `DEV_UNLOCK_ALL_WORLDS`, exposing the
five worlds in the selector for development. Turn it off before release.

`mars-moon-stages.json` contains the 20 authored layout drafts. The checked-in
`web/next-world-drafts.js` is generated from its `mars` and `moon` arrays; if
editing the JSON, regenerate the JS with `python3 tools/generate_next_worlds.py`;
verify with `python3 tools/generate_next_worlds.py --check`. The stage pace rises within
and between the new worlds, but gameplay difficulty has not been balanced by
human playthroughs. Ball patterns are based on the existing mechanics.

The four generated images are being used as placeholders. They are 1376×768,
not native Full HD; each world currently has one backdrop reused across its
10 stages. Mars has red/brown dust puffs and three small, independently timed distant dust devils. The Moon has periodic
meteoroid streaks and ballistic dust ejecta; both worlds use five distinct painted rock
sprites plus a tiny rolling rock, with silhouette-derived shadows. Rocks roll in
varied intervals and pause; larger rocks move less. These are local
development animations and still need visual review and physical-device testing.
Environmental effects are disabled in Low graphics mode. Physical Android performance and seamlessness have not been verified.

`node tests/stage-layout-audit.mjs` compares the deck/glass/ladder coordinates
of all 50 stages for exact duplicates; it is **not** a similarity, collision,
reachability or completion test. `CHROME_BIN=/path/to/chrome node
 tests/new-world-smoke.mjs` tests basic loading and selection against the running
preview server. A complete campaign playthrough, ladder/shot reachability at
multiple aspect ratios, final animations and native-FHD art remain outstanding.

Existing Venus stage 6 exposed a pre-existing exception in `splitDeck`: a
ladderless split deck had no `ladder` string. The guard in `web/bricks.js` keeps
it ladderless without changing its geometry.

Ground alignment: `tests/ground-contact.mjs` checks alpha-visible bottoms of
crates, drops and the four ball tiers, plus the aura anchor (intentionally at hero feet + 3 game units), in all five worlds.
This does not prove every animation frame or mobile viewport. Scenery remains
on its existing background plane.

**Puzzle revision:** All 20 Mars/Moon layout drafts have new tactical intentions, with Moon 02 gold-route and Moon 03 containment tests. Mercury 07 was revised; the other 29 earlier layouts are provisionally retained based on source-level review. See `design/campaign-puzzle-audit/review.md`. Actual playability, balance and progressive difficulty need a full playthrough.
