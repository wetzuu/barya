# Barya

A small budgeting app for everyday pesos. You add your allowance or salary, and Barya spreads it over the rest of the month as a daily limit. Spending comes out of one big "Expenses for the day" jar that you can log into with one tap: jeepney, coffee, lunch.

No accounts and no server. Everything stays on the phone.

![Home, quick add and insights](docs/screenshots.png)

## Features

- **One balance, one daily jar.** Your available balance divided by the days left in the month (today included) is today's limit. Spend less today and tomorrow's limit goes up.
- **Quick add.** Tap the day jar to get your shortcuts (₱13 jeepney, ₱150 lunch…). Tap to log, press and hold to edit. Every action can be undone from the toast.
- **Savings goals.** Optional jars like Savings or Emergency Fund. Setting money aside takes it out of the daily limit.
- **Insights.** Day-by-day spending chart per month, average daily spend and your top spends.
- **History.** The last 7 days in full; older days fold into one row each.
- **Backups.** Export everything to a `.json` file and import it on another phone.
- Light and dark mode, works offline, peso only (₱, en-PH formatting).

## Running it

The app itself is plain HTML, CSS and JavaScript modules in [`web/`](web). There's no build step.

```bash
npm install
npm run dev          # http://localhost:5173
```

Any static server works (`python -m http.server` inside `web/` too). Opening `index.html` straight from disk won't work because browsers block ES modules on `file://`.

`npm run format` runs Prettier over the web code.

### Installing as a web app

Put `web/` on any HTTPS host (Netlify, GitHub Pages, Vercel…). On Android, Chrome offers **Install app**; on iPhone, use Safari's Share → **Add to Home Screen**. The service worker caches everything so it works offline afterwards. Bump `VERSION` in `web/sw.js` whenever you deploy changes.

## Android app

[`android/`](android) is a small Android Studio project: a single `WebView` activity that packages `web/` as its assets and serves it from a private `https://appassets.androidplatform.net` origin. It adds a few native bits the browser can't do: a real "Save to…" dialog for backups, the file picker for imports, the back button, and matching the system light/dark mode.

Requirements: Android Studio (JDK 17+), Android SDK 36.

```bash
cd android
./gradlew assembleDebug        # app/build/outputs/apk/debug/
./gradlew assembleRelease      # needs a signing key, see below
```

Or open the `android` folder in Android Studio and press Run.

### Signing

Release builds are signed with the key in `android/keystore/`, configured through `android/keystore.properties`:

```properties
storeFile=keystore/barya-release.jks
storePassword=...
keyAlias=barya
keyPassword=...
```

Both are in `.gitignore`. Keep a copy somewhere safe: Android only installs an update over an existing install if it's signed with the same key.

## Project layout

```
web/
  index.html            markup for all four screens
  css/styles.css
  js/
    main.js             wiring and routing (#jars, #insights, #history, #options)
    store.js            saved data, versioning and migrations
    budget.js           balance, savings and daily-limit maths
    sheets.js           bottom sheets: quick add, forms, goals, shortcuts
    views/              home, insights, history, settings
    backup.js           .json export / import
    platform.js         install prompt, service worker, Android back button
  sw.js                 offline cache
android/                Android Studio project (WebView wrapper)
docs/                   screenshots
```

## Data

Everything is saved in `localStorage` under `barya.v1`. The shape is described at the top of [`web/js/store.js`](web/js/store.js). Transactions are one of `in`, `out`, `save` (balance → goal) and `unsave` (goal → balance), so every balance is computed from the transaction list.

Version 1 kept money in separate jars. Data and backups from that version are converted automatically: savings-type jars become goals, and everything else merges into the main balance.

## Credits

Font: [Nunito](https://github.com/googlefonts/nunito) (SIL Open Font License, see `web/fonts/OFL.txt`).
