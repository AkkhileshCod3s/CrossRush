<div align="center">

<p align="center">
  <img src="./public/favicon.svg" alt="Cross Rush game logo" width="88" height="88">
</p>

# Cross Rush

**Find the number. Stop your friend. Fill your grid first.**

A real-time, two-player browser game of quick eyes, quick taps, and friendly competition.

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.x-ffffff?style=flat-square&logo=express&logoColor=black)](https://expressjs.com/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-4.x-010101?style=flat-square&logo=socketdotio&logoColor=white)](https://socket.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)](LICENSE)

[**Play Cross Rush ↗**](https://crossrush.onrender.com)

</div>

---

## 🎮 How to play

Cross Rush is a fast-paced, two-player race. One player fills their grid with Xs while the other searches a shuffled number pool for the target. Find the target to stop the current turn and switch roles. The first player to fill their grid wins!

### 1. Open the game

Visit [Cross Rush](https://crossrush.onrender.com) and press **Play now**.

<p align="center">
  <img src="./docs/step-1-open.png" alt="Cross Rush landing screen with Play Now button" width="720">
</p>

### 2. Enter your player name

Enter a player name (up to 12 characters), then press **Continue**.

<p align="center">
  <img src="./docs/step-2-name.png" alt="Player name entry screen" width="720">
</p>

### 3. Create a room or join a friend

**Create a room:** choose your preferred grid size, match format, and difficulty. Press **Create room** to generate a room. Share the room code or invite link with your friend.

- **Grid size:** 100, 200, or 500 squares.
- **Match:** 1 game, Best of 3, or Best of 5.
- **Difficulty:** Easy, Normal, or Hard.

**Join a room:** enter your friend's 4-character room code and press **Join**. You can also open their invite link directly.

<p align="center">
  <img src="./docs/step-3-room.png" alt="Room settings and join-by-code screen" width="720">
</p>

### 4. Race your friend

Once both players join, the game begins. The two roles work against each other:

- **Crosser:** tap your grid or press `Space` to fill squares with Xs.
- **Finder:** locate the target number in the shuffled number pool and click it.
- **Found it?** The current turn ends and the roles switch.
- **Wrong number?** Your picks are locked for one second, so choose carefully.

<p align="center">
  <img src="./docs/step-4-play.png" alt="Cross Rush gameplay with two grids and a shuffled number pool" width="760">
</p>

### Power-ups

Each player gets one of each power-up per game. Power-ups can only be used while you are the Crosser.

| Power-up | What it does |
| --- | --- |
| **Blur** | Blurs your opponent's number pool for 2 seconds. |
| **Shuffle** | Shuffles the number pool. |

The game also includes arcade-style sound effects and a mute toggle.

---

## ✨ Game features

- Private two-player rooms with 4-character codes and shareable invite links.
- Real-time multiplayer updates powered by Socket.IO.
- Three grid sizes: 100, 200, or 500 squares.
- Three match formats: 1 game, Best of 3, or Best of 5.
- Three difficulty settings: Easy, Normal, and Hard.
- Blur and Shuffle power-ups.
- Responsive browser interface.
- Arcade-style synthesized sound effects with a mute toggle.

## 🧰 Tech stack

- **Node.js** — JavaScript runtime.
- **Express** — serves the game files.
- **Socket.IO** — real-time multiplayer communication.
- **HTML, CSS, JavaScript** — frontend and game interface.
- **Web Audio API** — arcade-style sound effects.

## 📁 Project structure

```text
CrossRush/
├── docs/
│   ├── step-1-open.svg
│   ├── step-2-name.svg
│   ├── step-3-room.svg
│   └── step-4-play.svg
├── public/
│   ├── favicon.svg
│   ├── game.js
│   ├── index.html
│   └── style.css
├── server.js
├── package.json
├── package-lock.json
├── LICENSE
└── README.md
```

---

## 🛠️ Set up the repository

### 1. Clone the repository

```bash
git clone https://github.com/AkkhileshCod3s/CrossRush.git
cd CrossRush
```

### 2. Install dependencies

Make sure [Node.js 18 or newer](https://nodejs.org/) is installed, then run:

```bash
npm install
```

### 3. Start the game locally

```bash
npm start
```

### 4. Open it in your browser

Visit:

```text
http://localhost:3000
```

To test multiplayer, open the same local address in a second browser window or on another device connected to the same network.

### Optional: configure the server port

The server uses port `3000` by default. You can change it with the `PORT` environment variable.

**macOS / Linux**

```bash
PORT=8080 npm start
```

**Windows PowerShell**

```powershell
$env:PORT=8080
npm start
```

---

## 📜 License

This project is licensed under the [MIT License](LICENSE).

<div align="center">

**Good luck. Keep your eyes sharp. Cross fast. ⚡**

</div>
