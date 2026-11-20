# Pop Panic! — AndroidPang

A six-stage, Super Pang–style harbor arcade game. `Pop-Panic.apk` is the original Android WebView game. `Pop-Panic-Harbor-Test.apk` is the separately test-signed texture and lighting edition. It has the same package name but a different signer: use a clean device/profile, or uninstall the original first (which removes its saved best score).

## Art and preview

Run `python3 -m http.server 8000 --directory web` and open the local server. `web/materials.js` draws the sailor's jacket, goggles, boots and helmet, and the colored spheres with a curved horizon, reflected water, moving sun glint and contact light. Stage lighting and walk poses are cached. `web/game.js` retains the original physics and input handling.

## Build an APK

Run `python3 tools/package.py` to combine `web/` with the unchanged Android wrapper from the original APK. Sign and verify the result using Android SDK Build Tools and your own keystore:

```sh
apksigner sign --ks /path/to/your.keystore --out build/Pop-Panic.apk build/Pop-Panic-unsigned.apk
apksigner verify --verbose build/Pop-Panic.apk
```

An in-place update to the original installation requires its original signing key. No signing keys are stored here.

For offline browser play, download `Pop-Panic.html` and open the saved file in a browser. Regenerate it with `python3 tools/standalone.py` after editing `web/`.
