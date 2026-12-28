# Silk Board

A monopoly/business type game made for Bangalore.

A property trading game set in Bangalore, for 2 to 6 people or computer players on one screen.

**To play:** open `index.html` in a browser. Nothing to install. Your game saves itself after every move.

| File | What it holds |
|---|---|
| `data.js` | Areas, prices, rents, cards, names. Change the game here. |
| `engine.js` | The rules. Knows nothing about the screen, so a server could run it for online play later. |
| `bots.js` | How the computer players think. |
| `art.js` | The flat drawings. |
| `tokens3d.js` | The six tokens in 3D, shown while they move. Without 3D support the game keeps the flat icons. |
| `ui.js`, `style.css` | The board, panels, animation and sound. |
| `test.html` | Open it to check the rules after a change. It takes about 20 seconds. |
