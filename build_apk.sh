#!/usr/bin/env bash
# Builds wanderwash.apk with the Android SDK only (no Gradle). First run ../wanderwash-web/tools/sync_apps.py.
set -euo pipefail

cd "$(dirname "$0")"
SDK="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
BT="$(ls -d "$SDK"/build-tools/* | sort -V | tail -1)"
PLATFORM="$SDK/platforms/android-34/android.jar"
rm -rf build
mkdir -p build/gen build/classes build/dex

"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -o build/unsigned.apk -I "$PLATFORM" --manifest AndroidManifest.xml -A assets build/res.zip --java build/gen
javac --release 8 -Xlint:-options -classpath "$PLATFORM" -d build/classes build/gen/id/situs/wanderwash/R.java src/id/situs/wanderwash/*.java
"$BT/d8" --release --lib "$PLATFORM" --min-api 29 --output build/dex $(find build/classes -name '*.class')
(cd build/dex && zip -q ../unsigned.apk classes.dex)
"$BT/zipalign" -f -p 4 build/unsigned.apk build/aligned.apk

# A key of this computer, so that the APK can be installed by hand. Keep it: an update needs the same key.
KS="$HOME/.android/wanderwash-debug.keystore"
if [ ! -f "$KS" ]; then
  mkdir -p "$HOME/.android"
  keytool -genkeypair -keystore "$KS" -storepass android -keypass android -alias wanderwash -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=wanderwash" >/dev/null 2>&1
fi
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:android --key-pass pass:android --out wanderwash.apk build/aligned.apk
"$BT/apksigner" verify wanderwash.apk
ls -lh wanderwash.apk
