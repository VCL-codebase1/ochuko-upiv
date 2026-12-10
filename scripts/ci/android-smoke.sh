#!/usr/bin/env bash
set -euo pipefail
mkdir -p reports/maestro
bash scripts/ci/start-api.sh
trap 'adb logcat -d > reports/android-logcat.txt 2>&1; kill "$(cat reports/api.pid)" 2>/dev/null || true' EXIT
adb reverse tcp:3000 tcp:3000
adb install -r apps/mobile/android/app/build/outputs/apk/release/app-release.apk
adb shell am force-stop com.ochuko.upiv
adb shell am start -W -n com.ochuko.upiv/.MainActivity > reports/android-startup.txt
cat reports/android-startup.txt
startup_ms="$(awk '/^TotalTime:/ { print $2 }' reports/android-startup.txt)"
if [[ ! "$startup_ms" =~ ^[0-9]+$ || "$startup_ms" -gt 8000 ]]; then
  echo 'Android cold activity startup exceeded the provisional 8000ms budget' >&2
  exit 1
fi
maestro test --format junit --output reports/maestro/junit.xml --test-output-dir reports/maestro apps/mobile/e2e/foundation.yaml
