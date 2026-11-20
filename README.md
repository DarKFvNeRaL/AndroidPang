# Pop Panic! — AndroidPang

Continuing development? Read [HANDOVER.md](HANDOVER.md) first.

A six-stage, Super Pang–style harbor arcade game. `Pop-Panic.apk` is the original Android WebView game. `Pop-Panic-Harbor-Test.apk` is the separately test-signed texture and lighting edition. It has the same package name but a different signer: use a clean device/profile, or uninstall the original first (which removes its saved best score).

## Art and preview

Run `python3 -m http.server 8000 --directory web` and open the local server. `web/hero3d.js` renders a jointed 3D hero with smooth surface lighting and a supersampled depth buffer sized to the screen. The face, crown and jacket carry reference-derived painted textures. Hold Fire or Space to use the two-handed automatic arcade launcher; the stride and shot recovery remain independent. `web/materials.js` shades the reflective spheres and projects their shadows onto the quay. A moving sailboat, gulls and whitecaps (`web/harbor-life.js`) animate even without animated-image playback. In **How to play → Harbor animation**, choose On, Off or Use device setting. Use the fullscreen button for a 1920 × 1080 playfield on a Full HD display. `web/game.js` controls the size-dependent rebound heights, collisions and input.

## Build an APK

Run `python3 tools/package.py` to combine `web/` with the unchanged Android wrapper from the original APK. Sign and verify the result using Android SDK Build Tools and your own keystore:

```sh
apksigner sign --ks /path/to/your.keystore --out build/Pop-Panic.apk build/Pop-Panic-unsigned.apk
apksigner verify --verbose build/Pop-Panic.apk
```

An in-place update to the original installation requires its original signing key. No signing keys are stored here.

For offline browser play, download `Pop-Panic-browser.zip`, extract it, and open `Pop-Panic.html` in a browser. Regenerate it with `python3 tools/standalone.py` after editing `web/`.
