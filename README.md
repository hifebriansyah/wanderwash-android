# Wanderwash for Android

The Android app of [Wanderwash](../wanderwash-web/README.md), a calm washing game: a small Java shell (Android 10 and later) around the page in `assets/`.
It works without internet and has no internet permission. Extra to the page: full screen, a soft buzz while you brush, and the before and after picture goes to the gallery (`Pictures/Wanderwash`) and the share screen. App id: `id.situs.wanderwash`.

`assets/` is a copy. Change `../wanderwash-web`, then run `python3 ../wanderwash-web/tools/sync_apps.py`.

Build and install (Android SDK and Java, no Gradle):

```
./build_apk.sh && adb install -r wanderwash.apk
```

The key is `~/.android/wanderwash-debug.keystore`. Keep it: an update needs the same key.

Tested in the emulator (Android 15): starts, washes, menu, Back button, picture to the gallery and the share screen. Under its old name, Kinclong, it started in about 5 seconds and ran smoothly on a Redmi Note 14. Not tested yet: buzz, sound.
