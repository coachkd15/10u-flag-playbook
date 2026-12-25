# 10U Flag Football Playbook & Practice Timer

A phone app for 10U practices: animated plays, cues for three coaches, a drill timer and a practice plan builder. Team colors are royal blue and gold. Season: Winter 2026–2027 (Dec 8 to Feb 25).

It is plain HTML, CSS and JavaScript. There is no server, login, API key or build step, and it works without a signal once installed.

## Put it on your phone

Phones only install web apps from a web address, so host the folder once. After that first visit it runs offline.

### 1. Host it (free, about 5 minutes)

**GitHub Pages:** in this repository open **Settings → Pages**. Under **Build and deployment** choose **Deploy from a branch**, pick the branch that holds these files and the **/ (root)** folder, then **Save**. Your address appears on that page after a minute or two, usually `https://<owner>.github.io/10u-flag-playbook/`.

On a free GitHub account, Pages needs a public repository. A Pages site can be opened by anyone who has the address. Your saved plays and plans are not on it, because they stay on your phone.

Any other static host that uses `https://` works too. Upload the whole folder.

### 2. Add it to the Home Screen

**iPhone or iPad**
1. Open the address in **Safari**.
2. Tap **Share**, then **Add to Home Screen**, then **Add**.
3. Open it once from the new icon while you still have a signal. The **Backup** tab says "Ready to use offline" when it is done.

**Android**
1. Open the address in **Chrome**.
2. Tap the three-dot menu, then **Add to Home screen** or **Install app**.
3. Open it once from the new icon while you still have a signal.

**Install before you edit plays.** On iPhone, the Home Screen app and Safari keep separate storage, so edits made in one do not show in the other. Use Export and Import to move them.

### On a computer

Double-click `index.html`. Everything works except Home Screen install. Opening the file straight from a phone's Files app is not reliable, so use the hosted address there.

## Using it at practice

### Plays
- Tap a card, then **Play**, **Pause** or **Replay**. Switch between `0.5x` and `1x` at any time.
- **Scramble rules** adds dashed arrows. With it on, the animation runs the routes, breaks down, then everyone follows their scramble rule.
- Tap **LEFT**, **RIGHT** or **COACH KD** on the field (or the buttons below it) for that coach's cues.
- Use **Backfield tag** to switch a play to 1 Fake, 2 Give, Jet, Flash and so on. **2 Rams** has buttons for Give and Fake.
- Tap a receiver under **Reads** to see the throw go there.

### Edit plays
- **Add play** or **Edit play**, then pick a player.
- Drag the player to move them, drag a yellow point to bend the line, and tap open grass to add a point.
- Switch between **Route** and **Scramble** to edit each line.
- On a play with tags, pick the version first. A change on the base play carries to every tag, unless that player already differs there.
- A play will not save until every receiver finishes at least 1 yard past the line of scrimmage.
- **Reset to the original** brings back a built-in play.

### Timer
- **Start / Pause**, **Next block** and **+1 min** are the large buttons. Tap a block in the script to jump to it.
- At `0:00` it beeps and flashes. By default the next block starts by itself. Turn that off to make it wait for you.
- The timer follows the real clock, so it is still right after the phone locks. **A locked phone cannot beep**, though. The app keeps the screen on while the timer runs where the phone allows it.
- **No beep on iPhone?** Turn off silent mode and turn up the volume.

### Share the timer
- Start practice, then tap **Share timer with coaches** on the Timer tab. Other coaches scan the QR code with their camera, or open the link you send, and tap **Join timer**.
- Each phone then counts down by its own clock. Phones that set their time automatically should agree to within about a second.
- **Phones are not connected after that.** If you pause, add time or change blocks, share again and have them rescan.
- Coaching notes are not in the code. Each phone shows its own notes for blocks with the same name. Use Export and Import to share edited notes.
- On iPhone the link opens in Safari, not the Home Screen app. Coaches need a signal unless they have opened the app in Safari before.
- Sharing works only from the hosted address, not from a file on a computer.

### Practice plan
- Change the order with the arrows, change minutes with + and −, and open **Notes** to edit coaching points.
- **Save** updates the template. **Save as new** makes another one. **Run this practice** sends it to the timer.

### Backup
- **Export JSON** saves all plays and practice templates to a file. **Import JSON** merges a file in, or replaces everything.
- Export after big changes. Deleting the app or clearing browser data deletes your saved plays.

## About the built-in plays

Plays are 7-on-7 (X, H, C, Y, Z, F, QB) and are drawn from Coach KD's play cards: **Miami, Dolphins, Panthers, Hurricanes** and **2 Rams** (goal line, ball on the 6).

- **Backfield tags** go on every play except Hurricanes. 1 = F starts left, 2 = F starts right. Fake, Give, Jet (motion, give) and Flash (motion, fake). 2 Rams has 2 Give and 2 Fake.
- On 2 calls, Miami's mesh and hitch flip, the same as on the card.
- **Scramble rules are not the team's own yet.** They are a common youth set, and the app says so. To change them, edit `SCRAMBLE_RULES` and `SCRAMBLE_NOTE` in `js/plays-data.js`, and each play's scramble arrows.

Where the cards disagree with themselves, the app shows:
- **Miami hitch:** 5 yards (one drawing says 3).
- **Panthers switch:** Z on the post and Y on the wheel, as drawn (the text says the reverse).
- **Hurricanes:** QB to F, F to Z, then Z throws. The card does not say who throws.
- **2 Rams curl:** 2 yards inside the goal line, as written (the drawing stops short of it).
- **2 Rams, Z:** breaks to the right side of the end zone, as drawn (the text says back pylon on one card and front pylon on the other).

## Files

```
index.html              App shell and tab bar
styles.css              Colors, layout, sun and night modes
manifest.webmanifest    Home Screen install details
sw.js                   Offline cache
icons/                  App icons
js/util.js              Shared helpers, dialogs, messages
js/plays-data.js        Built-in plays, coach cues, scramble rules
js/drills-data.js       Built-in practice templates
js/storage.js           Saving, checking and importing data
js/field.js             Draws the field and routes (SVG)
js/animation.js         Moves players and the ball
js/playbook.js          Play list and play view
js/editor.js            Play editor
js/timer.js             Practice timer
js/share.js             Timer link, QR code and join screen
js/vendor/qrcode.js     QR code generator by Kazuhiko Arase (MIT license)
js/planner.js           Practice plan builder
js/settings.js          Backup and setup
js/app.js               Navigation, theme, startup
```

After you change a file on the host, open the app twice with a signal: the first time downloads the change, the second time shows it. Built-in plays already saved on a phone keep their saved version until you use **Restore built-ins** or **Reset to the original**.
