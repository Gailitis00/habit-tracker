# Ieradumu Varonis 6

**Versija 6 ir jauna lietotne.** Veikals, monētas, rāmji, pūķis, sliktie ieradumi un vecie līmeņi ir izņemti.
Tagad ir:
- tēls (vīrietis vai sieviete) un 3 jomas: fiziskās, intelektuālās un emocionālās spējas, katrā prasmes ar savu līmeni un XP, kā arī kopējais līmenis;
- gatavi ieradumi, kuros pieraksta pavadīto laiku; katram ir XP par minūti un dienas laika limits;
- prasmju kritums: katra netrenēta diena atņem pusi no vienas aktīvas dienas pieauguma; līmenis var nokristies, bet ne zemāk par 5; zem 5. līmeņa krīt tikai XP līdz līmeņa sākumam;
- sākuma ekrāns ar tēlu, kopējo līmeni un nedēļas progresu (aug vai krīt);
- nedēļas uzdevumi un mēneša izaicinājumi, kas dod papildu XP;
- administratora iestatījumi: prasmes, ieradumi, laika limiti, uzdevumi un noteikumi (Profils → Administratora režīms);
- Līga: tava nedēļas izaugsme pa jomām. Draugu, visu lietotāju un mentoru tabulas, Google pieslēgšanās un sinhronizācija nāks ar serveri.

Spēles noteikumi ir `js/core/engine.js`, sākotnējās prasmes, ieradumi un uzdevumi ir `js/core/config.js`.
Testi: `node tests/engine.test.mjs`.

Vecās versijas dati netiek pārnesti, jo spēle ir pilnīgi cita. Mape `backend/` (Google Sheets serveris) versijā 6 netiek izmantota.

---

# Ieradumu Varonis – v5.1 (Phase 2 complete)

This is a gamified habit tracker. It is a PWA (Progressive Web App): one set of files that
runs in Chrome or Edge on your PC and on Android, works offline, and can be installed like a normal app.

**Stage 1 includes:** good habits (daily or on chosen weekdays), XP by difficulty, streak multipliers,
levels with titles, HP with damage for missed days and fainting, coins (earned now, spent in the Stage 2 shop),
level-up and damage animations, a progress table in the Ieradumi tab (Day / Week / Month), reminders, JSON export and import, offline mode, and install.

**Stage 2 + v3 add:**
- **Profile (👤 tab):** your own picture (from the gallery or camera, kept only on this device) and your name.
- **Frames around the picture:**
  - **Level frames** unlock automatically: Stone (1), Bronze (5), Silver (10), Gold (20), Emerald (30), Ruby (40) and Legendary (50). The level number under the picture changes colour at the same steps, from plain grey to an animated rainbow.
  - **Shop frames** cost 120–400 coins: Spring, Neon, Retro pixels, Ice, Ocean, Flames, Galaxy and Rainbow.
  - **Event frames** can't be bought. Complete at least one habit during the event to earn its frame: Christmas (20–26 Dec), New Year (30 Dec – 1 Jan), Valentine's Day (12–14 Feb), Easter (Good Friday – Easter Monday), Jāņi (22–24 Jun), Halloween (29–31 Oct) and Proclamation Day (16–18 Nov).
  - Choose "Automātiski" (automatic) to always wear your best level frame.
- **Shop (🛒 tab):** frames, 6 app themes, freeze tokens (150 coins) and your own real-life rewards.
- **Also:** bonus coin drops after habits, 3 daily + 2 weekly quests, and 21 badges.

**Stage 3 adds:**
- **Bad habits to quit:** in Ieradumi → "+ Jauns ieradums" → "Atmest sliktu".
  - Each card on the Today tab shows a big "days without" counter, money and time saved, and an optional replacement habit.
  - **Daily check-in:** "✓ Šodien tīrs" (clean today) or an honest "Paslīdēju" (I slipped). An honest slip costs 5 HP. A day with no check-in costs 15 HP, so honesty is always cheaper.
  - **Boss fights:** every clean day takes 1 HP from the habit's boss. The bosses need 30, 60, 90, 180 and 365 clean days: Kārdinājuma gnoms, Ieraduma trollis, Atkarības dēmons, Vecais pūķis and Mūžīgais tirāns. Each defeated boss gives a big XP and coin reward. A slip heals the boss 25%; a day with no check-in heals it 50%.
  - **🆘 Kārdinājums (temptation):** shows your days, your savings, your own reasons and your replacement habit, with a 5-minute timer. Surviving it gives +10 XP, up to 3 times a day.
- **Statistics** at the bottom of the Ieradumi tab:
  - completion over the last 30 days
  - your weakest and strongest habit
  - your hardest and best weekday
  - a 6-month heatmap and a 12-week trend chart
- **6 new badges**, including the first boss defeated, honesty, 10 temptations survived, and 30 and 100 days clean.

**Phase 2, part A (league):** a new 🏆 **Līga** tab. Settings moved to a ⚙️ button on the Profile tab.
- **Your own free server.** A Google Sheet with Apps Script. Set it up once with `backend/SETUP.md`; the server code is `backend/Code.gs`.
- **Groups with invite codes** (for example `KRAS-7429`). You can be in up to 10 groups.
- **Fair leaderboard.** Each day earns 0–100 points for the share of *your own* habits you completed (bad-habit clean check-ins count too). A day with nothing done gives −20.
  - The daily cap is 100.
  - Habits added in a month's last week don't count that month.
  - Past days can't be checked off.
  - Nothing you can buy helps: freeze tokens don't protect points.
- **Monthly seasons.** Each new month closes the last one:
  - 1st place gets 500 coins, the permanent "Čempions" frame, and the "Zelta mēnesis" gold frame for the next month. 2nd gets 300 and 3rd gets 150.
  - The month's trophy appears on your profile.
  - Divisions (Bronza, Sudrabs, Zelts, Dimants): the top players move up and the bottom ones move down.
  - The group creator's real-life reward text is shown with the results.
- **Team boss.** Everyone's points damage a shared monthly boss. If you defeat it together, each member gets +200 coins.
- **Activity feed** (level reached, boss defeated, streaks, frames, champions; never habit names), 🔥/💪 reactions only, and a 👋 nudge button for friends who are losing points.
- **Works offline.** Scores and events wait in an outbox and are sent when you're back online.
- **Privacy is enforced by the server itself.** It accepts only whitelisted fields. Your picture and badges are shared only if you allow it in Settings.

**Phase 2, part B:**
- **1v1 weekly duels.** In a group, tap ⚔️ Izaicināt (challenge) next to a friend. Once they accept, whoever earns more league points from Monday to Sunday wins 100 coins; a draw gives 50 each. Unanswered challenges expire at the end of the week.
- **Habit packages** (Līga tab → 📦 Ieradumu pakas):
  - **Create one** from your own habits and share its code (like `PAKA-1234`).
  - **Friends join** with "Tikai ieradumi" (habits only, completely private) or "Ieradumi + izaicinājums" (habits + challenge). With the challenge, members see each other's nickname and package completion %, and nothing else.
  - **Updates:** the creator taps "Publicēt izmaiņas" (publish changes). Members' copies update automatically: new habits are added, changed ones are updated, and removed ones are archived.
  - **Detaching:** editing a habit from someone else's package asks first, then "detaches" it, so it's yours and stops getting updates. Package habits show 📦.
  - **Leaving** a package lets you keep its habits as your own or archive them.
- The server needs **version 2** of `backend/Code.gs`. If you set up Part A already, see "Upgrading" in `backend/SETUP.md`.

**Coming next:**
- **Later:** Capacitor Android app with real background reminders, and a home-screen widget.

---

## 1. File structure

```
habit-tracker/
├── index.html               The page shell: HUD, navigation, and a slot where views are drawn
├── manifest.webmanifest     App name, icons and colours (needed for install)
├── backend/                 Code.gs (league server) + SETUP.md (how to create it)
├── sw.js                    Service worker: caches files so the app works offline
├── css/style.css            All styling and animations (colours are variables, for future themes)
├── icons/                   App icons (SVG, 192px, 512px, plus a "maskable" icon for Android)
└── js/
    ├── app.js               Entry point: connects everything, routing, animations on game events
    ├── version.js           App version shown in Settings
    ├── core/                ← the "brain", with no screen code
    │   ├── config.js        ALL game numbers: XP, multipliers, HP damage, level titles
    │   ├── game.js          Pure rules: streaks, rewards, levels, missed-day penalties
    │   ├── store.js         App data and actions (complete, undo, shop, quests, freeze, export…)
    │   ├── dates.js         Calendar-day helpers
    │   ├── catalog.js       Shop items and prices (add new items here)
    │   ├── loot.js          Loot drop chances
    │   ├── quests.js        Daily/weekly quest list and rewards
    │   ├── badges.js        Achievements and their conditions
    │   ├── borders.js       Level / event frames, level-number colour tiers, holiday dates
    │   ├── badhabits.js     Days since, savings, boss state for bad habits
    │   └── random.js        Seeded random numbers (loot can't be re-rolled)
    ├── services/            ← swappable layers (this is what makes Capacitor easy later)
    │   ├── storage/         index.js chooses the implementation → indexeddb.js
    │   ├── notifications/   index.js chooses the implementation → web.js
    │   └── sync/            index.js → sheets.js (Google Sheets league + offline outbox)
    ├── i18n/                Texts. lv.js = Latvian. Add en.js later for English
    └── ui/                  Everything you see
        ├── hud.js           Top bar: level, XP, HP, coins
        ├── avatar.js        Draws the profile picture, every frame and the level number; resizes uploaded photos
        ├── temptation.js    The 5-minute temptation timer dialog
        ├── format.js        Money and time formatting
        ├── habit-form.js    Add and edit habit dialog
        ├── dom.js           Helpers: modals, toasts, downloads
        ├── effects.js       Floating +XP, confetti, shake
        └── views/           today.js, habits.js (+ progress.js, stats.js), hero.js, shop.js, league.js, settings.js
```

**Why the `services/*/index.js` files matter:** the rest of the app never talks to IndexedDB or web
notifications directly. It only talks to whatever `index.js` exports. When we move to Capacitor, we
add a new file (for example `storage/capacitor.js`) with the same functions and change one line in `index.js`.

---

## 2. Try it on your PC (5 minutes)

The app uses JavaScript modules and a service worker. Because of this, double-clicking `index.html`
**will not work**. You have to open it through a small local web server. Pick one option:

**Option A: Python** (you appear to have it installed)
1. Open the `habit-tracker` folder in File Explorer.
2. Click the address bar, type `cmd` and press Enter. A terminal opens in that folder.
3. Type `py -m http.server 8000` and press Enter. If that fails, try `python -m http.server 8000`.
4. Open Chrome or Edge and go to **http://localhost:8000**
5. To stop the server, go back to the terminal and press Ctrl + C.

**Option B: VS Code**
1. Install the "Live Server" extension.
2. Open the folder, right-click `index.html` and choose **Open with Live Server**.

On localhost you can already install it on your PC: look for the install icon at the right end of the address bar.

**Test the game without waiting for days:** open DevTools (F12), go to the Console tab and paste:
```js
const m = await import('./js/core/dates.js');
const base = m.clock.now();
m.clock.now = () => new Date(base.getTime() + 1 * 86400000);   // jump 1 day ahead
document.dispatchEvent(new Event('visibilitychange'));
```
Change the `1` to jump further, for example `3` to see missed-day damage. Reload the page to return to the real date.
⚠️ Do this only while testing. Anything you do while time-travelling is saved, so delete the test data
afterwards in Settings → Dzēst visus datus.

---

## 3. Put it online and install it (Android, PC, iPhone)

The full step-by-step guide is in **`PUBLISH.md`**. In short:
1. Create a free GitHub account and a **public** repository called `habit-tracker`. Upload everything inside this folder.
2. In **Settings → Pages**, choose branch `main` and `/ (root)`. The app goes live at `https://YOUR-NAME.github.io/habit-tracker/`.
3. Install it:
   - **Android (Chrome):** ⋮ → Install app
   - **PC (Chrome/Edge):** the install icon in the address bar
   - **iPhone/iPad (Safari, iOS 16.4+):** Share ⬆️ → Add to Home Screen

> ⚠️ **Each device keeps its own data.** Move it with Settings → Eksportēt / Importēt (export / import).

## 4. Changing the app later

Every time you change any file, do these steps:
1. Raise `CACHE_VERSION` at the top of `sw.js`, for example `'v1.0.0'` → `'v1.0.1'`.
2. Raise `APP_VERSION` in `js/version.js` to the same number.
3. If you **added a new file**, add its path to the `APP_FILES` list in `sw.js`.
4. Upload the changed files to GitHub. You can drag them onto the repository page again.

The installed app then shows **"Pieejama jauna versija – Atjaunot"**. Tap it to update.
If you skip step 1, phones keep showing the old version.

**Tweaking the game balance:** change the numbers in `js/core/config.js`. The XP per difficulty,
the streak multipliers, HP damage, the perfect-day heal and the level titles are all there. The XP needed for each level is set in
`xpForLevel()`: level 2 needs 50 XP, level 3 needs 150, level 5 needs 500 and level 10 needs 2250.

---

## 5. Game rules (Stage 1)

| Rule | Value |
|---|---|
| XP per habit | Easy 5 · Medium 15 · Hard 25 (plus 1 / 3 / 5 coins) |
| Streak multiplier | 3 days ×1.2 · 7 days ×1.5 · 30 days ×2 |
| Missed habit (when the day ends) | −5 / −10 / −15 HP |
| Perfect day (all of today's habits done) | +10 HP |
| Level up | HP refilled |
| HP reaches 0 ("faint") | XP falls back to the start of your current level. You keep the level, and HP refills |
| Long absence | Only the last 7 missed days cost HP. Streaks still break |
| Past days | Can't be checked off (anti-cheat). Today's check-off can be undone with "Atsaukt" |
| Weekday habits | Days the habit isn't scheduled don't break its streak |
| Loot | 6% / 9% / 12% chance (easy/medium/hard) of 5–20 bonus coins (doubled on a 7+ day streak). Fixed per habit per day, so undo + redo can't re-roll it |
| Freeze token | "Iesaldēt šodienu" on the Today tab: today's misses cost no HP and streaks don't break. You start with 1, can hold 5, buy for 150 coins, or win one from the weekly perfect-days quest |
| Quests | 3 daily + 2 weekly, picked to fit your habits. Tap "Saņemt" to collect XP and coins |
| Badges | Each new badge gives +25 coins |
| Frames | Level frames at 1/5/10/20/30/40/50. Event frames: one habit completed during the event. Shop frames: coins |
| Bad habit check-in | Clean: +5 XP, +2 coins, boss −1 HP. Honest slip: −5 HP, boss heals 25%, counter resets. No check-in: −15 HP, boss heals 50% |
| Bosses | 30 / 60 / 90 / 180 / 365 clean days. Rewards: 150 / 250 / 400 / 700 / 1200 XP and 100 / 150 / 250 / 400 / 800 coins |
| Temptation | Survive the 5-minute timer: +10 XP, up to 3 times a day per habit |
| No pay-to-win | Everything in the shop is cosmetic. Nothing can be bought that affects the future leaderboard |

---

## 6. Known limits of the PWA version

- **Reminders** only fire while the app is open or still running in the background. Browsers don't let
  web apps schedule notifications for when the app is fully closed. The Capacitor version will fix this.
- **Storage:** the app asks the browser to keep its data permanently. Settings shows whether the browser agreed.
  Installing the app makes that much more likely. Export a backup now and then anyway.
