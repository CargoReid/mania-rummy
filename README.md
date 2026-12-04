# Mania Rummy

A Windows 98 Solitaire–style rummy game you play in the browser against 1, 2 or 3 CPU opponents, picked from five family members: Mike, Dorine, Cathy, Reid and Brooke. Each one has their own way of playing, thinking speed and table talk.

Play it at **https://rummy.8seconds.ca**

## Rules in brief

- Based on Crazy Rummy: Aces are wild in round 1, Twos in round 2, and so on up to Kings in round 13.
- Make sets (3–4 of a rank) and runs (3+ in a row of one suit, Ace low). Wilds can stand in for any card.
- You can't add to any meld on the table until you've laid down a meld of your own.
- Go out by discarding your last card. The player who goes out collects the value of every card left in the other hands (wilds 50 by default, Ace 1, 2–10 face value, J/Q/K 10).
- First to 100 points (1 CPU), 200 (2 CPUs) or 300 (3 CPUs) wins. If nobody gets there by the end of round 13, the highest score wins.
- A discarded wild can't be picked up. One-card rule and "last turn if someone goes out early" are on by default.

Start with **Game ▸ Deal New Game** (F2): choose how many CPUs, the skill and the rules, then pick your opponents on the **Choose Your Opponents** screen.

The full rules and a description of how the CPUs think are under **Help** in the game.

## Files

| Path | What it is |
|---|---|
| `index.html` | The whole game in one file. This is what the website serves. |
| `src/` | The source the game is built from: rules engine, CPU players and their personalities (`core.js`), card art (`pixcards.js`), interface and table talk (`ui.js`, `style.css`, `shell.html`), fonts and the family portraits. |
| `build.py` | Rebuilds `index.html` from `src/`. Run `python3 build.py` after changing anything in `src/`. |
| `tests/test_core.js` | Rule tests and CPU simulations. Run `node tests/test_core.js`. |
| `CNAME` | Added by GitHub Pages for the custom domain. Leave it in place. |

## Credits

Card art and portraits are original pixel art. The window font is Pixelated MS Sans Serif from [98.css](https://github.com/jdan/98.css) by Jordan Scales (MIT License, see `THIRD-PARTY-NOTICES.md`).
