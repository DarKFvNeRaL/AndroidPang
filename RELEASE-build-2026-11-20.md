# POP ATTACK — build 2026-11-20

Sculpt-only renderer, dead code and assets removed, mid-play hitch work. Source commit [`150d2f8`](https://github.com/DarKFvNeRaL/AndroidPang/commit/150d2f8) on `arena/ae4936c0-androidpang`.

## Downloads

| File | Size | What it is |
| --- | --- | --- |
| [`Pop-Panic-browser.zip`](Pop-Panic-browser.zip) | 31.2 MB | Unzip, then open `Pop-Panic.html` in a browser. One self-contained file — no install, no server, no network. |
| [`Pop-Panic-unsigned.apk`](Pop-Panic-unsigned.apk) | 31.9 MB | Same game for Android. **Unsigned**: Android will not install it until you sign it with your key (see below). |

Both files are committed in this repository at the tag [`build-2026-11-20`](../../tree/build-2026-11-20), so a plain link works and GitHub's **Download raw file** button serves the binary (`https://github.com/DarKFvNeRaL/AndroidPang/raw/build-2026-11-20/Pop-Panic-browser.zip`). Open the ZIP via that raw link rather than GitHub's file viewer, which will try to render it as text.

SHA-256:

```
a61912510c9b443118a90192d3fa97220659a1317b2c1c036ac5a43be2c736f6  Pop-Panic-browser.zip
619cc04cce9f06407f1e40bd0d216c0b6ee7b34f3911f88d375816b8797fdca5  Pop-Panic-unsigned.apk
```

## Signing the APK

```sh
apksigner sign --ks /path/to/your.keystore --out Pop-Panic-signed.apk Pop-Panic-unsigned.apk
apksigner verify --verbose Pop-Panic-signed.apk
```

- The package ID, launcher icon and `AndroidManifest.xml` are the original ones, so an in-place update needs the **same key** that is on the installed copy.
- A different key requires uninstalling first, which clears the saved best score.

## What changed in this build

**The sculpt is now the only renderer.** The new Hero and Kika models, previously a test overlay that replaced the old renderer at runtime, are the engine itself. The old software mesh renderer, its 262 KB painted texture, and the separate Kika mesh renderer are deleted. The baked pose atlas remains as the Low-graphics / no-WebGL fallback.

**Performance.** Profiled by driving the game loop on a fixed clock rather than trusting frame callbacks:

- One-time WebGL compile and texture upload moved into the 3-count, so the ~500 ms stall that hit shortly after play began is gone.
- Ball palette and lit-atlas builds happen in the countdown, not on the first split.
- Pop frames are read directly from the atlas instead of copying eight 792 px canvases (~20 MB of backing store and a ~100 ms first-pop stall).
- The ladder-transfer prism cache is quantised to 1/24 and LRU-capped, so a sliding cut no longer supersamples a tile every frame.
- Result: **zero frames over 25 ms across 200 consecutive mid-play frames**; `draw` median 0.6 ms, p99 6.8 ms.
- Entry to interactive dropped from **4.6 s to 0.86 s** on the packaged build.

**Cleanup.** Removed the hero study and turntables, review videos, dog swatches, an unread 22 KB fur table, an unreachable particle system, an always-null sprite branch, and 44 lines of CSS for controls that no longer exist in the markup. The art pipeline is documented as a table in `README.md`.

**Tests.** Eight suites pass: `sculpt-stage`, `fullhd`, `frame-pacing`, `native-display`, `two-thumb`, `largest-split`, `soundtrack`, `launch-retry`. They were ported off the deleted renderer and now compare live sculpt pixels and exercise the no-WebGL fallback.

## Known issues and limits

- **Frame rate on a physical phone is still unmeasured here.** The stress numbers in the repo come from CPU-only software GL (SwiftShader) and understate a phone GPU.
- **The countdown is slightly heavier on a session's first stage** — it now carries work that used to stall mid-play. That is intentional.
- **Replacing an installed build needs the previous signing key**, or an uninstall.

## Game content

Ten stages. Every stage starts with at least one largest-size ball; all ten trajectory speeds are 15% lower than the S20 recovery build, with the same relative difficulty ramp and rebound heights. Midnight Marina opens with ten balls, five of them large, and 135 seconds. The temporary test rule in stage 1 (leftmost glass brick drops a shield, rightmost drops green invincibility) is still **active**; set `temporaryRule1=false` in `web/bricks.js` and rebuild to retire it. Rebuild instructions are in [`README.md`](README.md); the full history and measurement log are in [`HANDOVER.md`](HANDOVER.md).
