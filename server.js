const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static('public'));

const COOLDOWN = Number(process.env.COOLDOWN ?? 120); // ms between two crosses (tap speed limit)
const BLUR_MS = 2000;                                  // how long the Blur power-up lasts
const rooms = {};

const clean = (n, d) => String(n || '').trim().slice(0, 12) || d;
const makeCode = () => Math.random().toString(36).slice(2, 6).toUpperCase();
const oneOf = (v, list, d) => list.includes(v) ? v : d;
const shuffle = a => a.sort(() => Math.random() - .5);
// a player's look: avatar 0-5 and colour 0-5 (the drawings live in the browser)
const num = v => (v === undefined || v === null || v === '') ? NaN : +v;
const lookOf = (l, d) => ({
  avatar: oneOf(num(l && l.avatar), [0, 1, 2, 3, 4, 5], 0),
  color: oneOf(num(l && l.color), [0, 1, 2, 3, 4, 5], d),
});

function newRound(r) {
  r.pool = shuffle([...Array(100)].map((_, i) => i + 1));
  r.target = r.pool[Math.random() * 100 | 0];
  r.poolV++;
  r.roundStart = Date.now();
}

// a match = best of 1 / 3 / 5 games; a game = first to fill the grid
function startMatch(r) {
  Object.assign(r, { wins: [0, 0], game: 1, finds: 0, fastest: null, matchWinner: null, first: Math.random() < .5 ? 0 : 1 });
  beginGame(r, true);
}

function beginGame(r, coin) {
  Object.assign(r, {
    crosses: [0, 0], crosser: r.first, winner: null, frozen: true, lock: [0, 0], lastCross: [0, 0],
    power: [{ blur: 1, shuffle: 1 }, { blur: 1, shuffle: 1 }],
  });
  newRound(r);
  send(r);
  io.to(r.id).emit('toss', { first: r.first, names: r.names, coin, game: r.game });
  setTimeout(() => {
    if (rooms[r.id] !== r) return;
    r.frozen = false;
    r.roundStart = Date.now();
  }, coin ? 3200 : 2200);
}

const send = r => io.to(r.id).emit('state', {
  crosses: r.crosses, crosser: r.crosser, target: r.target, pool: r.pool, poolV: r.poolV,
  winner: r.winner, matchWinner: r.matchWinner, names: r.names, looks: r.looks,
  squares: r.opts.squares, bestOf: r.opts.bestOf, difficulty: r.opts.difficulty,
  wins: r.wins, game: r.game, power: r.power,
  stats: { finds: r.finds, fastest: r.fastest },
});

io.on('connection', sock => {
  let r, me;
  const live = () => r && r.players.length === 2 && r.winner === null && !r.frozen;

  sock.on('create', (name, o, look) => {
    o = o || {};
    let id; do id = makeCode(); while (rooms[id]);
    r = rooms[id] = {
      id, poolV: 0, players: [sock.id], names: [clean(name, 'Player 1')], looks: [lookOf(look, 0)],
      opts: {
        squares: oneOf(+o.squares, [100, 200, 500], 200),
        bestOf: oneOf(+o.bestOf, [1, 3, 5], 3),
        difficulty: oneOf(o.difficulty, ['easy', 'normal', 'hard'], 'normal'),
      },
    };
    me = 0;
    sock.join(id);
    sock.emit('joined', { id, me });
  });

  sock.on('join', (raw, name, look) => {
    const x = rooms[String(raw).toUpperCase().trim()];
    if (!x || x.players.length > 1) return sock.emit('err', 'Room not found or already full');
    r = x; me = 1;
    r.players.push(sock.id);
    r.names.push(clean(name, 'Player 2'));
    r.looks.push(lookOf(look, 1));
    sock.join(r.id);
    sock.emit('joined', { id: r.id, me });
    startMatch(r);
  });

  sock.on('cross', () => {
    if (!live() || r.crosser !== me) return;
    const now = Date.now();
    if (now - r.lastCross[me] < COOLDOWN) return; // tap speed limit
    r.lastCross[me] = now;
    if (++r.crosses[me] >= r.opts.squares) {
      r.winner = me;
      if (++r.wins[me] >= Math.ceil(r.opts.bestOf / 2)) r.matchWinner = me;
    }
    send(r);
  });

  sock.on('pick', n => {
    if (!live() || r.crosser === me || Date.now() < r.lock[me]) return;
    if (n !== r.target) {
      r.lock[me] = Date.now() + 1000;
      return sock.emit('wrong');
    }
    const time = Math.round((Date.now() - r.roundStart) / 100) / 10;
    r.finds++;
    if (!r.fastest || time < r.fastest.time) r.fastest = { by: me, time };
    r.frozen = true;
    io.to(r.id).emit('stop', { by: me, time });
    setTimeout(() => {
      if (rooms[r.id] !== r) return;
      r.crosser = 1 - r.crosser;
      r.frozen = false;
      newRound(r);
      send(r);
    }, 1200);
  });

  // power-ups: only the player who is crossing can use them, 1 of each per game
  sock.on('power', type => {
    if (!live() || r.crosser !== me || !['blur', 'shuffle'].includes(type) || !r.power[me][type]) return;
    r.power[me][type]--;
    if (type === 'shuffle') {
      shuffle(r.pool);
      r.poolV++;
    } else {
      io.to(r.id).emit('fx', { type: 'blur', ms: BLUR_MS, to: 1 - me });
    }
    send(r);
  });

  sock.on('leave', () => {
    if (!r || r.players.length > 1) return; // only a host still waiting alone can cancel
    sock.leave(r.id);
    delete rooms[r.id];
    r = me = undefined;
  });

  sock.on('again', () => {
    if (!r || r.winner === null) return;
    if (r.matchWinner !== null) return startMatch(r); // match over: brand new match
    r.game++;
    r.first = 1 - r.first; // the player who crossed second last game goes first now
    beginGame(r, false);
  });

  sock.on('disconnect', () => {
    if (!r) return;
    io.to(r.id).emit('left');
    delete rooms[r.id];
  });
});

server.listen(process.env.PORT || 3000, () => console.log('Cross Rush running'));