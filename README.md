# Pop Panic! — AndroidPang

Continuing development? Read [HANDOVER.md](HANDOVER.md) first.

A ten-stage, Super Pang–style harbor arcade game. `Pop-Panic.apk` is the original Android WebView game. `Pop-Panic-Harbor-Test.apk` is the separately test-signed texture and lighting edition. It has the same package name but a different signer: use a clean device/profile, or uninstall the original first (which removes its saved best score).

Every stage starts with at least one largest-size ball. The campaign opens with one slow big ball and adds a starting ball every two stages. Midnight Marina opens with five large balls and grants 135 seconds to pop them. Balls rebound immediately on floor contact, and popped bubbles shed curved, reflective fragments. Each big ball splits into two medium balls, each medium into two small balls, and each small into two tiny balls. One hit pops a tiny ball: 15 hits clear the entire family. Each split slows its descendants by another 3%, with no change to other families.

The harbor progresses through ten lighting keys, from warm morning light through blue noon and coral sunset to a high moon at midnight. On clearing a stage, the hero turns toward you and raises a peace sign. A tap or key press during the salute queues the next stage, but never cuts the gesture short. With no input the transition happens one second after the pose finishes. Every stage starts with a 3–2–1 countdown; a tap or key reduces the remaining countdown to at most one second. The player runs at **176 world units/second**. Catch the red speed boots to run at **220 world units/second** until the next stage. The hero wears red speed shoes with white cuffs and gold buckles while boosted. Boots do not stack.

The first gull enters after eight seconds of play in stage 1, dropping evenly to two seconds in stage 10. Faster gulls on later stages mirror a ball’s horizontal direction without altering its speed or bounce angle. A gull at boot or body height halves your current run speed for two seconds without costing a life; longer stages allow up to ten at once. Shoot one for 150 points and a burst of feathers. Each stage has a repeatable floating-brick pattern (six bricks in stage 1, forty-eight in stage 10; triangles, cups, kites and bows each combine one reinforced piece with five breakables). Bricks bounce balls and block arrows. Short bricks break in one hit and have a 28% chance to drop a boost; long reinforced platforms cannot be destroyed. Only balls count toward stage clear. Big balls are blue, tiny balls Ferrari red, and the two middle tiers roll a color when created. Crossing 50,000 points grants one extra life per run, including a fourth heart if all three are full.

## Art and preview

Run `python3 -m http.server 8000 --directory web` and open the local server. `web/hero3d.js` renders a jointed 3D hero with smooth surface lighting and a supersampled depth buffer sized to the screen. The face, crown and jacket carry reference-derived painted textures. Tap Fire or press Space for a single barbed-wire arrow. No repeat or queued shot: wait until both the arrow and retracting rope vanish, then press again. Balls of any size can drop a boost, including split children. Walk into the twin-arrow icon to unlock a second arrow slot for the rest of the stage. Each press fires one arrow from your current position. You choose when to fire the second; each slot becomes available as soon as its own rope disappears. The shield’s golden light follows the hero’s silhouette and spills onto the quay around his boots. It absorbs one ball touch, bursts, then gives one second of protection. Harder stages have better boost odds. Up to two shields can drop on separate pops in one stage; collecting an already-active boost awards 500 points instead of stacking. Every boost expires after five seconds on the ground (paused time and falling time do not count). All boosts reset between stages. Character stride and pose recovery remain independent. `web/materials.js` shades the reflective spheres and projects their shadows onto the quay. A moving sailboat, gulls and whitecaps (`web/harbor-life.js`) animate even without animated-image playback. The harbor fills the viewport behind translucent touch controls. The title screen shows the harbor without the hero, balls, HUD or controls. Open **Options** below Start Game (or from the pause screen) to toggle sound or low graphics. Low graphics keeps the same Full HD resolution limit, targets 60 FPS, and disables scenic and cosmetic gameplay animations. Balls, arrows, pickups and the player still move normally; stage timing and collisions are unchanged. Both switches are saved locally where storage is available. Use the fullscreen button for a 1920 × 1080 playfield on a Full HD display. `web/game.js` controls the size-dependent rebound heights, collisions and input.

## Build an APK

Run `python3 tools/package.py` to combine `web/` with the unchanged Android wrapper from the original APK. Sign and verify the result using Android SDK Build Tools and your own keystore:

```sh
apksigner sign --ks /path/to/your.keystore --out build/Pop-Panic.apk build/Pop-Panic-unsigned.apk
apksigner verify --verbose build/Pop-Panic.apk
```

An in-place update to the original installation requires its original signing key. No signing keys are stored here.

For offline browser play, download `Pop-Panic-browser.zip`, extract it, and open `Pop-Panic.html` in a browser. Regenerate it with `python3 tools/standalone.py` after editing `web/`.
