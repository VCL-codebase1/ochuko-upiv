
#!/usr/bin/env bash
set -euo pipefail

mkdir -p reports/maestro

# Capture diagnostics without masking the original test result.
cleanup() {
  local exit_code=$?

  trap - EXIT
  set +e

  timeout 30 adb logcat -b all -d \
    > reports/android-logcat.txt 2>&1

  if [[ "$exit_code" -ne 0 ]]; then
    echo "Android acceptance failed. Collecting diagnostics..."

    timeout 30 adb exec-out screencap -p \
      > reports/android-failure.png

    timeout 30 adb shell dumpsys activity \
      > reports/android-activity.txt 2>&1

    timeout 30 adb shell dumpsys window \
      > reports/android-window.txt 2>&1

    timeout 30 adb shell dumpsys input \
      > reports/android-input.txt 2>&1

    timeout 30 adb shell dumpsys meminfo \
      > reports/android-memory.txt 2>&1

    timeout 30 adb shell dumpsys cpuinfo \
      > reports/android-cpu.txt 2>&1
  fi

  if [[ -f reports/api.pid ]]; then
    kill "$(cat reports/api.pid)" 2>/dev/null || true
  fi

  exit "$exit_code"
}

trap cleanup EXIT

# Phase 1: Verify emulator readiness.
echo "Waiting for Android emulator..."

timeout 120 adb wait-for-device

timeout 120 bash -c '
  until [ "$(adb shell getprop sys.boot_completed | tr -d "\r")" = "1" ]; do
    sleep 2
  done
'

echo "Checking Android package manager..."

timeout 30 adb shell pm path android

echo "Preparing Android display..."

timeout 30 adb shell input keyevent KEYCODE_WAKEUP
timeout 30 adb shell wm dismiss-keyguard

# Allow system services and launcher activity to settle.
sleep 10

echo "Recording emulator preflight diagnostics..."

timeout 30 adb shell dumpsys cpuinfo \
  > reports/android-preflight-cpu.txt 2>&1

timeout 30 adb shell dumpsys meminfo \
  > reports/android-preflight-memory.txt 2>&1

echo "Android emulator preflight completed."

# Phase 2: Start the existing API.
bash scripts/ci/start-api.sh

adb reverse tcp:3000 tcp:3000

# Phase 3: Install application.
adb install -r \
  apps/mobile/android/app/build/outputs/apk/release/app-release.apk

# Phase 4: Measure cold activity startup.
adb shell am force-stop com.ochuko.upiv

adb shell am start -W \
  -n com.ochuko.upiv/.MainActivity \
  > reports/android-startup.txt

cat reports/android-startup.txt

startup_ms="$(awk '/^TotalTime:/ { print $2 }' reports/android-startup.txt)"

if [[ ! "$startup_ms" =~ ^[0-9]+$ || "$startup_ms" -gt 8000 ]]; then
  echo 'Android cold activity startup exceeded the provisional 8000ms budget' >&2
  exit 1
fi

echo "Android cold activity startup passed: ${startup_ms}ms"

# Phase 5: Execute native acceptance tests.
maestro test \
  --format junit \
  --output reports/maestro/junit.xml \
  --test-output-dir reports/maestro \
  apps/mobile/e2e/foundation.yaml
