# League server setup (Google Sheets + Apps Script) – free, about 10 minutes

The leaderboard needs a small "server" that stores nicknames and scores. You make it yourself
from a Google Sheet. It costs nothing, and the data lives in **your** Google Drive.

You only do this **once**. Your friends don't need to do it: they use your server's address.

---

## Step 1 – Create the Google Sheet

1. Open **https://sheets.new** while signed in to your Google account. A new empty spreadsheet opens.
2. Click the title "Untitled spreadsheet" (or "Bez nosaukuma") at the top left and rename it, for example
   **Ieradumu Varonis – Līga**.

## Step 2 – Paste the server code

1. In the sheet menu, choose **Extensions → Apps Script** (Latvian: *Paplašinājumi → Apps Script*).
   A new tab opens with a code editor showing `function myFunction() {}`.
2. Select everything in the editor (Ctrl + A) and delete it.
3. Open the file **`backend/Code.gs`** from your `habit-tracker` folder in Notepad or VS Code,
   copy all of it (Ctrl + A, Ctrl + C) and paste it into the editor (Ctrl + V).
4. Click the **💾 Save** icon (or press Ctrl + S).
5. At the top left, click "Untitled project" and name it **Ieradumu Varonis server**.

## Step 3 – Run setup once (creates the tables)

1. In the toolbar above the code there's a dropdown showing a function name. Choose **`setup`**.
2. Click **▶ Run**.
3. Google asks for permission the first time:
   - Click **Review permissions** and choose your Google account.
   - You'll see "**Google hasn't verified this app**". That's normal: it's your own script.
     Click **Advanced**, then **Go to Ieradumu Varonis server (unsafe)**.
   - Click **Allow**.
4. At the bottom, the Execution log should say "Execution completed".
5. Go back to your spreadsheet tab. You should now see tabs at the bottom:
   **Users, Groups, Members, Scores, Feed, Reactions, Nudges, Awards**.

## Step 4 – Publish it as a Web App

1. In the Apps Script tab, click the blue **Deploy** button (top right) and choose **New deployment**.
2. Click the ⚙️ gear next to "Select type" and choose **Web app**.
3. Fill in:
   - **Description:** `v1`
   - **Execute as:** **Me** (your email)
   - **Who has access:** **Anyone**. The app talks to the server without a Google sign-in. Every request
     is protected by each user's secret token.
4. Click **Deploy**. If Google asks for permissions again, allow them as before.
5. Copy the **Web app URL**. It looks like
   `https://script.google.com/macros/s/AKfy…long…/exec`
6. **Test it:** paste the URL into a new browser tab. You should see
   `{"ok":true,"app":"ieradumu-varonis","version":1}`.

## Step 5 – Connect the app

1. In Ieradumu Varonis, open the **🏆 Līga** tab.
2. Paste the Web app URL into **Web App adrese**. Check your nickname, then tap **Pievienoties** (join).
3. Tap **+ Izveidot grupa** (create group). Give it a name and, if you like, a real-life reward
   for the end of the month (for example "Pēdējais nopērk uzvarētājam kafiju", "last place buys the winner a coffee").
4. Tap the **📋 code button** at the top of the group to send an invite. The message includes both the server
   address and the group code, for example `KRAS-7429`.
5. Your friend opens their app, goes to **Līga**, pastes the same address, and enters the code.

> Everyone in a league must use the **same server address**. A group code only works on the server where the group was created.

---

## Upgrading from version 1 (Part A) to version 2 (Part B: duels + packages)

If you already set up the server before Part B:

1. Open your sheet, then **Extensions → Apps Script**. Replace all the code with the new `backend/Code.gs` and save.
2. Choose **`setup`** in the dropdown and click **▶ Run**. This adds the new tabs **Challenges, Packages,
   PackageMembers, PackageScores** and doesn't touch existing data.
3. **Deploy → Manage deployments**, then ✏️, then **Version: New version**, then **Deploy**. The address stays the same.
4. Check it: opening the address should now show `"version":2`.

## Updating the server code later

If I send you a new `Code.gs`, for example for Part B:

1. Replace the code in the Apps Script editor and save.
2. Click **Deploy → Manage deployments**, then the ✏️ pencil on your deployment.
3. Under **Version**, choose **New version** and click **Deploy**.

The URL stays the same, so nobody has to reconnect. If a new version adds tables,
run **`setup`** once more. It never deletes data.

---

## Privacy – what the server stores

| Stored | Never stored |
|---|---|
| Nickname, level, frame name, longest current streak length | Habit names or any habit details |
| Daily points: one number per day (−20 … 100) | Which habits you did or skipped |
| Your badges and a small picture, **only** if you allow them in Settings | Your full-size photo, notes, reasons, money |
| Groups, membership, feed events (level, boss defeated…), reactions, nudges | Anything from the app's backup file |
| 1v1 duels (who challenged whom, and the result) | |
| Habit packages: the habits the **creator chose to publish**, plus the done/total count per day for package-challenge members only | Anything about members who joined a package without the challenge (not even that they joined) |

- The server checks every request against a whitelist of fields. If an app ever sent a habit name, it would be dropped.
- Tokens are stored only as SHA-256 hashes.
- As the sheet owner, **you can see the stored data** (nicknames and scores) in your Google Drive. Tell your friends.
  If the league grows beyond friends, this is when a privacy policy (GDPR) becomes necessary.

## Limits

Google's free quotas are far more than a friends' league needs: dozens of users with
updates every few minutes are no problem. The script lets one request run at a time
(LockService), so simultaneous writes never clash.

## Troubleshooting

| Message in the app | Fix |
|---|---|
| `not_set_up` | Run `setup` (step 3). |
| `unauthorized` | This device's league account doesn't exist on this server. In Settings, choose "Atvienoties" (disconnect) and connect again. |
| `no_group` | Check the code, and that your friend uses the same server address. |
| `bad_response`, or connecting fails | The URL must end with `/exec`, and "Who has access" must be **Anyone**. Redeploy if you changed it. |
| `busy` | Several requests arrived at once. The app retries by itself. |
| Scores not showing | Points are sent when you're online. The groups list shows "N ieraksti gaida" (entries waiting) while some are queued. |
