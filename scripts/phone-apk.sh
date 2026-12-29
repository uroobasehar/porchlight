#!/usr/bin/env bash
# Takes the emulator code out of an APK, so the download for phones is smaller, and signs it again.
# Uses the shared test key that comes with every new project. Fine for testing, not for Google Play.
set -euo pipefail
in="$1" out="$2"
tools="$(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tail -1)"
tmp="$(mktemp -d)"
cp "$in" "$tmp/app.apk"
zip -q -d "$tmp/app.apk" 'lib/x86_64/*' 'META-INF/*.SF' 'META-INF/*.RSA' 'META-INF/MANIFEST.MF' || true
"$tools/zipalign" -f -p 4 "$tmp/app.apk" "$out"
"$tools/apksigner" sign --ks android/app/debug.keystore --ks-pass pass:android --ks-key-alias androiddebugkey --key-pass pass:android "$out"
"$tools/apksigner" verify "$out"
if unzip -l "$out" | grep -q 'lib/x86_64/'; then echo 'emulator code is still inside' >&2; exit 1; fi
rm -rf "$tmp" "$out.idsig"
ls -lh "$in" "$out"
