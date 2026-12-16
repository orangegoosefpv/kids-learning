# Kids Learning Lab

A colorful, offline-friendly learning app. **Guest mode** (default, no login) uses four fixed profiles:

| Player | Grade (locked) |
|--------|----------------|
| **Zion** | Grade 3 |
| **Joziah** | Grade 2 |
| **Zachariah** | Pre-K |
| **Dad** | Adult (college level) |

Existing 3-kid saves are migrated automatically: the kids keep their slots, stars, progress and Block Quest worlds, and **Dad** is added as a 4th profile.

Once a player is selected, **every subject** uses that child’s grade only — no grade pickers after profile select.

Progress is saved in the browser (`localStorage`) per player profile. An optional **Excel answer tracker** logs correct vs incorrect answers for parents.

**Optional Google sign-in** lets a parent manage a household of kids (up to 8) with progress synced via Firebase. The app never requires login — Home always works in guest mode.

## What’s included

| Area | Features |
|------|----------|
| **Home** | Profiles + stars, calm **learning journey** map (Monkey Code path + subject meters), **Excel tracker** |
| **Pre-K TTS** | Zachariah auto read-aloud (Web Speech `speechSynthesis`); 🔊 replay on every grade; respects Sound off |
| **Typing** | Home-row → words → short sentences; WPM/accuracy; **Press Enter for next** after each item |
| **Math** | Auto-starts at the kid’s grade; wrong answers show CRA visual teach (arrays / grids / break-apart) then Next |
| **Reading** | Pre-K phonics/letters/CVC · **Joziah (G2):** phonics warm-ups + sight words + chunked passages with **sentence / Hear it / word-tap** assists · G3 passages + comprehension |
| **Spelling** | Memorize beat, then type; wrong → show model & **re-type** before Next; stars on first-try only; **Joziah** decodable / HF words |
| **Science** | Fun fact cards + light questions (animals, weather, plants, body, magnets) |
| **Monkey Code** | Jungle coding path (CodeMonkey-inspired): 🐵 collect all 🍌 then 🧰 — 12 levels teaching sequencing → turns → loops → conditionals; grade-aware labels; PLAY + stars |
| **Block Quest** | 2D block-building adventure: dig, build, craft tools, fight night monsters, find diamonds · saves a world per kid · 👥 Play together (up to 4, host + 4-digit code) |
| **Chess** | Fundamentals only: learn how pieces move on a mini board · quizzes to name pieces and how they move (♔♕♖♗♘♙) |
| **Excel tracker** | Parent control on Home: download a lightweight `.xlsx` log (Child · Section · Question/Prompt · Result · Timestamp). Optional “Update Excel file…” when the browser supports File System Access |

No required CDNs for guest mode. Soft beeps use the Web Audio API. SheetJS is vendored at `js/vendor/xlsx.full.min.js`. Optional Firebase compat scripts (Auth + Firestore) are included for Google household cloud save; they no-op until `js/firebase-config.js` has `enabled: true` and real project keys. No external images/fonts/audio otherwise.

## Open on Windows (simple)

1. Copy the whole `kids-learning` folder to the laptop (e.g. `C:\KidsLearning\`).
2. Double-click **`index.html`** — it should open in Edge or your default browser.
3. Optional: press **⛶ Fullscreen** in the app (or `F11` in Edge).

`file://` works because everything is self-contained.

## Local static server (recommended)

From a terminal in the `kids-learning` folder:

```bash
python3 -m http.server 8080
```

On Windows (Python installed from python.org or Store):

```bat
python -m http.server 8080
```

Then open: [http://localhost:8080/](http://localhost:8080/)

In-place Excel “Update file…” works best over `http://` in a Chromium browser that supports the File System Access API. **Download Excel tracker** always works.

## Edge kiosk / fullscreen later (notes)

- **Fullscreen:** use the in-app button or `F11`.
- **Kiosk-style (advanced):** create an Edge shortcut, for example:

  ```text
  msedge.exe --kiosk "http://localhost:8080/" --edge-kiosk-type=fullscreen
  ```

  Or point the shortcut at the `index.html` file path if you prefer `file://`.

- Start a tiny server on login (Task Scheduler + `python -m http.server`) if you use `http://localhost`.

## Files

```
kids-learning/
  index.html          Entry point
  README.md
  css/styles.css
  js/firebase-config.js  Optional Firebase web config (enabled: false by default)
  js/auth.js          Google Auth + Firestore household sync (no-op if disabled)
  js/storage.js       localStorage profiles + grade lock + answer log (+ household helpers)
  js/tracker.js       Excel workbook builder (SheetJS) + optional file link
  js/vendor/xlsx.full.min.js
  js/audio.js         Web Audio SFX + Web Speech
  js/typing.js
  js/math.js
  js/reading.js       G2 phonics / chunked passages
  js/spelling.js
  js/science.js
  js/stem.js          Monkey Code engine (bananas + chest, grade-aware)
  js/chess.js         Piece lessons + quizzes
  js/dad.js           Dad's Daily Reading gate (vocab / American history / quote bank, daily rotation, dwell timers)
  js/blocks.js        Block Quest (canvas game, per-kid world saves, Play together multiplayer)
  js/playclock.js     Shared 15-min play clock for Space Fox Flyer + Block Quest
  js/app.js           UI glue
```

## Parent tips

- **Guest:** edit player **names** with **✏️ Names** on the home screen (grades stay fixed). Misspellings **Joiah** / **Josiah** migrate to **Joziah**.
- **Signed in:** use **👨‍👩‍👧‍👦 Manage** / **Manage kids** to add, edit, or remove kids (name, avatar, grade). Guest local data is not wiped on sign-out.
- Toggle **🔊 Sound** if headphones aren’t on.
- After answers, kids can press **Enter** or tap the big **Next ▶** button — never stuck.
- Big **🏠 Home** on every activity screen.
- Pre-K (**Zachariah**) hears prompts aloud; tap **🔊** to replay (any grade). Sound off mutes TTS too.
- **Joziah (Grade 2) reading:** short sentences, emoji cues, phonics first; use **◀ / 🔊 Hear it / ▶** or tap a word to hear it — not just a wall of text.
- **📊 Excel tracker** on Home: Download a spreadsheet of correct/incorrect answers per child to tailor practice later (log capped at ~2000 rows).
- Stars and progress survive refresh (same browser/profile).
- Old “Player 1/2/3” saves migrate to Zion/Joziah/Zachariah and keep stars when possible.



## Optional: Google sign-in & household cloud save

Guest mode is the default and needs **no** Firebase project. Kids keep using Zion / Joziah / Zachariah with `localStorage`.

When you want progress to follow a parent’s Google account across devices:

1. Create a project at [Firebase Console](https://console.firebase.google.com/).
2. Add a **Web** app; copy the firebaseConfig values.
3. **Authentication → Sign-in method → Google** → Enable.
4. **Authentication → Settings → Authorized domains** — add:
   - `orangegoosefpv.github.io`
   - `localhost`
5. **Firestore Database → Create database** (production mode is fine with the rules below).
6. Paste the web config into `js/firebase-config.js` and set `enabled: true`:

```js
window.KidsFirebaseConfig = {
  enabled: true,
  apiKey: '…',
  authDomain: '….firebaseapp.com',
  projectId: '…',
  storageBucket: '….appspot.com',
  messagingSenderId: '…',
  appId: '…'
};
```

7. **Firestore → Rules** (only the signed-in owner can read/write their household):

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /households/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

### Behavior

| Mode | Profiles | Progress storage |
|------|----------|------------------|
| Guest (no login) | 3 fixed kid grades + Dad (adult); edit names only | `localStorage` key `kidsLearningLab_v1` + answer log key |
| Signed in | Up to 8 kids; Manage kids CRUD | Firestore `households/{uid}` + local cache `kidsLearningLab_cloud_{uid}` |

- Home is **never** blocked behind auth.
- First successful sign-in with an empty cloud household **seeds** from the current guest profiles (one-time migrate).
- Sign-out returns to the guest snapshot; guest data is **not** deleted.
- Saves are debounced (~800ms) while signed in.

## Block Quest: Play together (multiplayer)

1. One kid opens Block Quest and taps **👥 Together → 🏠 Host**. A big 4-digit code appears (digits 1–9).
2. Each other kid (own device + own profile) taps **👥 Together → 🔑 Join**, types the code on the keypad and taps **Join ▶**.
3. Everyone plays in the **host's world**. Up to 4 players. **⏹ End game** (host) or **🚪 Leave** (others) goes back to solo.

How it works: PeerJS (WebRTC data channels) over the free public PeerJS broker, loaded from unpkg (jsDelivr fallback) only when
the lobby is used, pinned to peerjs@1.5.5 with an SRI hash, plus Google STUN servers. No accounts, no server, nothing stored online.
The host is in charge: it runs the monsters and day/night, checks every dig / place / hit from the others, and saves the shared world.

- **Synced:** player positions, facing, tool and digging cracks; name tags with profile name/avatar in 4 colors; block digging and
  placing; zombies and slimes (host simulates, they chase the nearest player, ~12 updates/s); hits/kills; monster damage; day/night; 👋 ❤️ ⭐ emotes.
- **Your own:** hearts and backpack (inventory, tools, goals, stats). A joiner's backpack comes with them and goes home with them;
  their **solo world is never changed**. Goals finished in a friend's world put the treasure straight into the backpack (no chest).
  Treasure chests in the host world belong to the host.
- **Play clock:** each kid's own 15-minute clock keeps counting. A joiner who runs out gets the brain-training lock and leaves; the
  others keep playing. If the host runs out, everyone goes back to their own world.
- **Limits:** needs internet for connection setup. Strict school/corporate networks can block WebRTC (no TURN relay).
  If the host closes the app or leaves, everyone goes back to their own world.
- **Testing:** the query `?peerhost=localhost:9000` (localhost only) points the game at a local `npx peer --port 9000` server.

## Feedback pedagogy (educator review)

- **Touch targets:** Primary taps (choices, Monkey Code commands, level pills, PLAY) are ≥48–56px; ~56–64px on narrow screens for Pre-K / mobile.
- **Monkey Code heading:** The monkey cell shows a large facing chevron + direction emoji under 🐵, with a tinted cell edge toward the facing direction (plus the text line “Monkey is looking …”).
- **TTS / Hear-it:** Web Speech only. Prefers natural en-US voices when available. Word taps use a clearer slower rate; Hear-it / passages use sentence mode with light pauses between sentences. Quality depends on the device’s installed voices.
- **Spelling — active correction:** A wrong answer shows the correct spelling as a scaffold and clears the input. The child must **re-type the correct word** before Next unlocks. Stars only on **first-try** correct; a successful correction advances without an extra star (Excel detail: `corrected after miss`).
- **Math — visual process (CRA):** On a wrong answer, a teach panel shows emoji arrays / grids / crossed-out sets or a break-apart hint (capped ~24 icons), then Next. Immediate visual correction — no forced re-try for math facts.
- **Home journey:** Calm “My learning journey” strip — 12 Monkey Code step dots + subject checkmarks/counts (not extra gamification clutter).

## Limitations

- Typing/spelling use a text input (best with a physical keyboard).
- Web Audio may stay silent until the first tap/click (browser autoplay policy).
- Fullscreen API may require a user gesture; some embedded WebViews block it.
- Guest progress is per-browser; clearing site data resets stars and the answer log. Signed-in households sync via Firestore (still keep a local cache).
- Chess is fundamentals only (no full games).
- Space Fox Flyer and Block Quest share one 15-minute play clock per kid. At 0:00 both lock until 10 questions are answered correctly (Math / Reading / Spelling / Science); then the clock resets to 15:00.
- **Dad's unlock is different:** when his 15 minutes run out, he unlocks play by finishing **Dad's Daily Reading** instead of the 10-question quiz: 5 college-level vocabulary words (part of speech, definition, example), a short American history passage (title + date/era), and an inspirational quote with its attribution. Each card has a **Got it ✓** / **I read it ✓** button that stays disabled for a short reading time (4 s per vocab word, 6 s for the quote, 15–45 s for history depending on length). The content is picked by the date from a built-in bank (179 vocab words, 22 history passages, 39 quotes), so it changes daily and repeats only after weeks (vocab: 35 days, history: 22 days, quotes: 39 days). Progress through the day's reading is saved, so leaving and coming back resumes. Start it from the **📚 Dad's Daily Reading** card on Home or from the **Start reading ▶** button on the Block Quest / Space Fox Flyer lock screens. The kids' quiz answers never unlock Dad. Dad's subjects use Grade 3 content, and his Block Quest world is saved under `kidsLearningLab_blocks_v1_guest_3`.
