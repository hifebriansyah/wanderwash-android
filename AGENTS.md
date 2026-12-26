# kinclong: notes for agents

This is the Android app of kinclong. The other versions:

| Folder | What it is |
|---|---|
| `../kinclong-web` | The game itself: a static page (JavaScript, three.js) |
| `../kinclong-ios` | iOS app (Swift shell around a copy of the page) |

- **The page lives in `../kinclong-web` only.** The apps have a copy (kinclong-ios/Web, kinclong-android/assets). Never edit the copies: change the website, run `python3 ../kinclong-web/tools/sync_apps.py`, then build and commit both apps.
- The page calls the apps through a few names. Change them on all sides together: `KinclongShell.buzz` (Android) and `messageHandlers.buzz` (iOS).
- Each project is its own git repo: commit in each one, and keep each `README.md` current.
- If you cannot build or test another version now, tell the user which one is behind.
