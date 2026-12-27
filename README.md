# Kinclong for Android

The Android app of [Kinclong](../kinclong-web/README.md), a calm washing game: a small Java shell (Android 8 and later) around the page in `assets/`.
It works without internet and has no internet permission. Extra to the page: full screen, and a soft buzz while you brush. App id: `id.situs.kinclong`.

`assets/` is a copy. Change `../kinclong-web`, then run `python3 ../kinclong-web/tools/sync_apps.py`.

Build and install (Android SDK and Java, no Gradle):

```
./build_apk.sh && adb install -r kinclong.apk
```

The key is `~/.android/kinclong-debug.keystore`. Keep it: an update needs the same key.

Tested in the emulator (Android 15): starts, washes, turns. On a Redmi Note 14 (Android 16) it starts in about 5 seconds and runs smoothly. Not tested yet: buzz, sound.
