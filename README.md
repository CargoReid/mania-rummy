# Mania Rummy

A Windows 98 Solitaire–style rummy game you play in the browser against 1, 2 or 3 CPU opponents, picked from five family members: Mike, Dorine, Cathy, Reid and Brooke. Each one has their own way of playing, thinking speed and table talk.

Play it at **https://rummy.8seconds.ca**

## Android app for the AYN Thor

**[Download ManiaRummy-Thor.apk](https://github.com/CargoReid/mania-rummy/releases/download/thor-app/ManiaRummy-Thor.apk)** (or see the [Releases page](https://github.com/CargoReid/mania-rummy/releases/tag/thor-app))

On the AYN Thor's two screens, the table, the melds and your opponents are on the top screen and your hand and the action buttons are on the bottom screen, like a DS game. On a regular one-screen Android phone it plays like the website, without the window frame. The APK is built automatically by GitHub every time the game changes, so the link above always gets the newest version.

To install it, open the link on the Thor, download the file, open it, and allow your browser or file manager to install apps when Android asks. Installing a newer version over an older one keeps your settings and statistics.

## Rules in brief

- Based on Crazy Rummy: Aces are wild in round 1, Twos in round 2, and so on up to Kings in round 13.
- Make sets (3–4 of a rank) and runs (3+ in a row of one suit, Ace low). Wilds can stand in for any card.
- You can't add to any meld on the table until you've laid down a meld of your own.
- Go out by discarding your last card. The player who goes out collects the value of every card left in the other hands (wilds 50 by default, Ace 1, 2–10 face value, J/Q/K 10).
- First to 100 points (1 CPU), 200 (2 CPUs) or 300 (3 CPUs) wins. If nobody gets there by the end of round 13, the highest score wins.
- A discarded wild can't be picked up. One-card rule and "last turn if someone goes out early" are on by default.

Sound effects are on by default; turn them off under **Game ▸ Sound**.

Start with **Game ▸ Deal New Game** (F2): choose how many CPUs, the skill and the rules, then pick your opponents on the **Choose Your Opponents** screen.

The full rules and a description of how the CPUs think are under **Help** in the game.

## Files

| Path | What it is |
|---|---|
| `index.html` | The whole game in one file. This is what the website serves. |
| `src/` | The source the game is built from: rules engine, CPU players and their personalities (`core.js`), card art (`pixcards.js`), interface and table talk (`ui.js`, `style.css`, `shell.html`), the bottom screen on the Thor (`bottom.js`), sound effects and the link between the two screens (`link.js`), fonts and the family portraits. |
| `build.py` | Rebuilds `index.html` from `src/`. Run `python3 build.py` after changing anything in `src/`. |
| `tests/test_core.js` | Rule tests and CPU simulations. Run `node tests/test_core.js`. |
| `android/` | The Android app: a small Java wrapper that shows the game on the Thor's top screen and your hand on its bottom screen. |
| `.github/workflows/android.yml` | Builds the APK on GitHub and publishes it on the Releases page whenever `src/`, `android/` or `build.py` changes. |
| `tools/thor_preview.py` | Makes `thor-preview.html`, both Thor screens side by side in one page, for testing in a desktop browser. |
| `CNAME` | Added by GitHub Pages for the custom domain. Leave it in place. |

## Credits

Card art and portraits are original pixel art. The window font is Pixelated MS Sans Serif from [98.css](https://github.com/jdan/98.css) by Jordan Scales (MIT License, see `THIRD-PARTY-NOTICES.md`).
