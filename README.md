<div align="center">

<img src="public/favicon.svg" alt="Cross Rush game logo" width="104" height="104">

# Cross Rush

**Find the number. Stop your friend. Fill your grid first.**

A real-time, two-player browser game of quick eyes, quick taps, and friendly competition.

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-4.x-ffffff?style=flat-square&logo=express&logoColor=black)](https://expressjs.com/)
[![Socket.IO](https://img.shields.io/badge/Socket.IO-4.x-010101?style=flat-square&logo=socketdotio&logoColor=white)](https://socket.io/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)](LICENSE)

</div>

---

## 🎮 How to play

Cross Rush is a two-player race. One player fills their grid with Xs while the other searches a shuffled number pool for the target. Find the target to stop the current turn and switch roles. The first player to fill their grid wins!

### 1. Open the game

Open the Cross Rush website and hit **Play now** to get started.

<div align="center">
  <img src="docs/step-1-open.svg" alt="Open Cross Rush and press Play now" width="100%">
</div>

### 2. Enter your player name

Choose a name (up to 12 characters) and press **Continue**.

<div align="center">
  <img src="docs/step-2-name.svg" alt="Enter your player name and continue" width="100%">
</div>

### 3. Create a room or join a friend

**Creating a room:** choose your grid size (100, 200, or 500 squares), match format (Single game, Best of 3, or Best of 5), and difficulty (Easy, Normal, or Hard). Then press **Create room** and share the room code or invite link.

**Joining a room:** enter your friend's 4-character room code and press **Join**. You can also open their invite link directly.

<div align="center">
  <img src="docs/step-3-room.svg" alt="Create a room or join with a room code" width="100%">
</div>

### 4. Race your friend

The game starts after both players join. A coin toss decides who goes first.

<div align="center">
  <img src="docs/step-4-play.svg" alt="Crosser fills their grid while Finder searches the target number" width="100%">
</div>

- **Crosser:** tap your grid or press `Space` to fill it with Xs.
- **Finder:** locate the target number in the number pool and click it.
- **Found it?** The round stops and the roles switch.
- **Wrong number?** Your picks are locked for one second, so choose carefully.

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
- Grid sizes: 100, 200, or 500 squares.
- Match formats: Single game, Best of 3, or Best of 5.
- Difficulty settings: Easy, Normal, and Hard.
- Blur and Shuffle power-ups.
- Responsive browser interface and synthesized arcade sound effects.

---

## 🧰 Tech stack

- **Node.js** — JavaScript runtime
- **Express** — serves the game files
- **Socket.IO** — real-time multiplayer communication
- **HTML, CSS, JavaScript** — frontend and game interface
- **Web Audio API** — arcade-style sound effects

---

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
git clone <your-repository-url>
cd CrossRush
```

Replace `<your-repository-url>` with your GitHub repository URL.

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
