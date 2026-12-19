# Publishing Ieradumu Varonis and installing it (Android, PC, iPhone)

The app is a set of plain files. To install it on phones it must be online at an **https** address.
**GitHub Pages** hosts it for free.

Total time: about 15 minutes the first time.

---

## Part 1 – Put the app online (GitHub Pages)

### 1.1 Create a GitHub account
Go to **https://github.com/signup** and create a free account. Your username will be part of the
app address, for example `https://janis123.github.io/habit-tracker/`.

### 1.2 Create a repository (a project folder on GitHub)
1. Signed in, click **+** at the top right and choose **New repository**.
2. **Repository name:** `habit-tracker`
3. Choose **Public**. Free GitHub Pages needs a public repository.
   This is fine: the repository only contains the app's code, **never your data**. Your habits live on your devices.
4. Leave everything else as it is and click **Create repository**.

### 1.3 Upload the files
1. On the new, empty repository page, click the link **"uploading an existing file"**.
2. On your PC, open **Documents\habit-tracker** in File Explorer.
3. Select **everything inside** the folder (Ctrl + A): `index.html`, `sw.js`, `manifest.webmanifest`,
   `README.md`, `PUBLISH.md`, and the folders `css`, `icons`, `js`, `backend`, `docs`.
4. **Drag them into the GitHub page** (use Chrome or Edge; they upload folders correctly).
   Wait until the list shows all the files.
   - Optional: you can leave out the old unused files `js/core/pet.js` and `js/ui/pet-svg.js` if they're still in your folder.
5. Scroll down and click **Commit changes**.

### 1.4 Turn on GitHub Pages
1. In the repository, click **Settings** (the ⚙️ tab at the top), then **Pages** in the left menu.
2. Under **Build and deployment → Branch**, choose **`main`** and **`/ (root)`**, then click **Save**.
3. Wait 1–2 minutes and refresh the page. At the top it shows
   **"Your site is live at https://YOUR-NAME.github.io/habit-tracker/"**.
4. Open that address and check that the app loads.

> The address must end with `/habit-tracker/`. All the app's file paths are relative, so it works in that sub-folder.

---

## Part 2 – Install it

### 🤖 Android (Chrome)
1. Open the address in **Chrome**.
2. Tap **⋮** (top right), then **Install app** (or **Add to Home screen**). Chrome may also show an "Install" banner by itself.
3. Confirm. The **Varonis** icon appears on your home screen and in the app drawer.
4. Open it once while online. After that it works offline too.
5. In the app, go to **Profils → ⚙️ Iestatījumi → Ieslēgt paziņojumus** (turn on notifications) to get reminders.

### 💻 PC (Chrome or Edge)
1. Open the address.
2. Click the **install icon** at the right end of the address bar (a small monitor with an arrow).
   You can also use **⋮ → Cast, save and share → Install page as app** in Chrome, or **… → Apps → Install this site as an app** in Edge.
3. The app gets its own window, a Start-menu entry and a taskbar icon.

### 🍎 iPhone / iPad (iOS 16.4 or newer)
1. Open the address in **Safari**. On iOS 16.4+ Chrome and Edge also work: use their Share button.
2. Tap the **Share** button (a square with an arrow ⬆️, at the bottom in Safari).
3. Scroll down and tap **Add to Home Screen**.
4. The name "Varonis" is filled in. Tap **Add**.
5. **From now on, always open the app from the home-screen icon.** It runs full-screen, works offline,
   and keeps your data safe.
6. For reminders: open the installed app, then **Profils → ⚙️ Iestatījumi → Ieslēgt paziņojumus**, and allow notifications.

The app also explains these steps itself: iPhone users see a banner on the Today tab, and step-by-step instructions in Settings.

**iPhone limits** (these come from Apple, not from the app):
- Notifications only work in the **installed** app (iOS 16.4+), and like on Android, only while the app is open or recently used.
- Safari can delete a website's data if it isn't opened for 7 days. **Installed home-screen apps are not affected.**
  Install the app, and export a backup now and then (Settings → Eksportēt).

---

## Part 3 – Data on several devices

Each device keeps **its own** habits and progress. To move everything to a new phone:
1. Old device: **Profils → ⚙️ Iestatījumi → Eksportēt (JSON)**. Send the file to yourself, for example by email or Google Drive.
2. New device: **Iestatījumi → Importēt** and choose the file.

Your league account belongs to the device too. On a new phone, connect to the league again (Līga tab).

---

## Part 4 – Updating the app later

When you receive new files from me, or change something yourself:
1. Make sure `CACHE_VERSION` in `sw.js` and `APP_VERSION` in `js/version.js` were raised.
   I always do this in the files I send.
2. In the GitHub repository, click **Add file → Upload files**, drag in the changed files and folders, and click **Commit changes**.
   Files with the same name are replaced.
3. Within a minute or two, the installed apps show **"Pieejama jauna versija – Atjaunot"** (a new version is available, update). Tap it.
   On iPhone, if nothing appears, close the app completely (swipe it away) and open it again.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| The page shows 404 | Wait 2 minutes after turning on Pages, and check that the address ends with `/habit-tracker/`. |
| No "Install" option on Android | It has to be the https GitHub address, not a file opened from your PC. Reload once, then look in the ⋮ menu. |
| iPhone: no "Add to Home Screen" | Scroll further down the Share menu, or tap "Edit Actions" to show it. Check that iOS is 16.4 or newer. |
| An old version keeps showing | Tap "Atjaunot" (update) when it appears, or fully close and reopen the app. |
| League won't connect on a phone | Check that the server address is copied exactly and ends with `/exec`. |
