# FRUIT PATH for iPhone

The whole game is inside the app. It downloads no code; every change to the game reaches players through an App Store update.

On a Mac with Xcode 26 or newer and Node 22:

    cd ios-app
    npm ci
    npm run sync
    npm run open

In Xcode choose the target **App**, tab **Signing & Capabilities**, pick your team, and press Run.

`npm run sync` copies the game from the folder above and takes out what belongs only to the web page: updating itself, the offline switch and the test handle. It stops with a clear message if a change in the game no longer fits.

* `src/store.js` keeps progress in the app's own settings and the login in the Keychain.
* `src/native.js` handles vibration, links and the opening screen.
* The app does not ask for an e-mail until getting back in by e-mail works. See the note in `tools/build.mjs`.
