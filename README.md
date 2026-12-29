# Silk Board

A monopoly/business type game made for Bangalore.

A property trading game set in Bangalore, for 2 to 6 people or computer players, on one screen or online.

**To play:** open `index.html` in a browser. Nothing to install. Your game saves itself after every move.

**To play online:** choose **Host a game** and send your friends the invite link or the room code. The game runs in the host's browser, so the host keeps it open. Players connect straight to the host, which means their browsers can see each other's internet addresses, and some office or mobile networks block it.

| File | What it holds |
|---|---|
| `data.js` | Areas, prices, rents, cards, names. Change the game here. |
| `engine.js` | The rules. Knows nothing about the screen, so the host of an online game runs it for everyone. |
| `bots.js` | How the computer players think. |
| `art.js` | The flat drawings. |
| `tokens3d.js` | The six tokens in 3D, shown while they move. Without 3D support the game keeps the flat icons. |
| `ui.js`, `style.css` | The board, panels, animation and sound. |
| `net.js` | Online rooms: joining, dropping out, coming back, and checking what guests send. |
| `peerjs.min.js` | [PeerJS](https://peerjs.com) 1.5.5 (MIT licence), which introduces the players' browsers to each other. |
| `test.html` | Open it to check the rules after a change. It takes about 20 seconds. |
