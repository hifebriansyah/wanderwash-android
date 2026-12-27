# wanderwash: notes for agents

This is the Android app of wanderwash. The other versions:

| Folder | What it is |
|---|---|
| `../wanderwash-web` | The game itself: a static page (JavaScript, three.js) |
| `../wanderwash-ios` | iOS app (Swift shell around a copy of the page) |

- **The page lives in `../wanderwash-web` only.** The apps have a copy (wanderwash-ios/Web, wanderwash-android/assets). Never edit the copies: change the website, run `python3 ../wanderwash-web/tools/sync_apps.py`, then build and commit both apps.
- The page calls the apps through a few names. Change them on all sides together: `WanderwashShell.buzz` and `.share` (Android), `messageHandlers.buzz` and `.share` (iOS).
- Each project is its own git repo: commit in each one, and keep each `README.md` current.
- If you cannot build or test another version now, tell the user which one is behind.
