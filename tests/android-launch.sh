#!/usr/bin/env bash
# Non-destructive cold launch smoke test on one connected test device.
set -eu
root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
apk=${1:-"$root/PopAttack-energy-gull-ladder-match-test.apk"}
if [[ ! -f "$apk" ]]; then
  echo "APK not found: $apk" >&2
  exit 1
fi
pkg=com.poppanic.arcade
adb install -r "$apk"
adb shell am force-stop "$pkg"
adb shell am start -W -n "$pkg/.MainActivity"
for i in {1..12}; do
  sleep 1
  if adb shell uiautomator dump /data/local/tmp/pop-ui.xml >/dev/null && adb shell cat /data/local/tmp/pop-ui.xml | grep -iq 'START GAME'; then
    echo 'Native launch reached the game title.'; exit 0
  fi
  adb shell pidof "$pkg" >/dev/null || break
done
adb logcat -b crash -d -t 160
adb logcat -d -s 'PopAttack:*' 'chromium:E' | tail -80
exit 1
