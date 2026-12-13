const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static('public'));

const SQUARES = 200;
const rooms = {};
const clean = (n, d) => String(n || '').trim().slice(0, 12) || d;
const makeCode = () => Math.random().toString(36).slice(2, 6).toUpperCase();

function newRound(r) {
  r.pool = [...Array(100)].map((_, i) => i + 1).sort(() => Math.random() - .5);
  r.target = r.pool[Math.random() * 100 | 0];
  r.round++;
}

function start(r) {
  Object.assign(r, { crosses: [0, 0], crosser: Math.random() < .5 ? 0 : 1, round: 0, winner: null, frozen: true, lock: [0, 0] });
  newRound(r);
  send(r);
  io.to(r.id).emit('toss', { first: r.crosser, names: r.names });
  setTimeout(() => { if (rooms[r.id] === r) r.frozen = false; }, 3200);
}

const send = r => io.to(r.id).emit('state', {
  crosses: r.crosses, crosser: r.crosser, target: r.target,
  pool: r.pool, round: r.round, winner: r.winner, names: r.names
});

io.on('connection', sock => {
  let r, me;
  const live = () => r && r.players.length === 2 && r.winner === null && !r.frozen;

  sock.on('create', name => {
    let id; do id = makeCode(); while (rooms[id]);
    r = rooms[id] = { id, players: [sock.id], names: [clean(name, 'Player 1')] };
    me = 0;
    sock.join(id);
    sock.emit('joined', { id, me });
  });

  sock.on('join', (raw, name) => {
    const x = rooms[String(raw).toUpperCase().trim()];
    if (!x || x.players.length > 1) return sock.emit('err', 'Room not found or already full');
    r = x; me = 1;
    r.players.push(sock.id);
    r.names.push(clean(name, 'Player 2'));
    sock.join(r.id);
    sock.emit('joined', { id: r.id, me });
    start(r);
  });

  sock.on('cross', () => {
    if (!live() || r.crosser !== me) return;
    if (++r.crosses[me] === SQUARES) r.winner = me;
    send(r);
  });

  sock.on('pick', n => {
    if (!live() || r.crosser === me || Date.now() < r.lock[me]) return;
    if (n !== r.target) {
      r.lock[me] = Date.now() + 1000;
      return sock.emit('wrong');
    }
    r.frozen = true;
    io.to(r.id).emit('stop');
    setTimeout(() => {
      if (rooms[r.id] !== r) return;
      r.crosser = 1 - r.crosser;
      r.frozen = false;
      newRound(r);
      send(r);
    }, 1200);
  });

  sock.on('leave', () => {
    if (!r || r.players.length > 1) return; // only a host still waiting alone can cancel
    sock.leave(r.id);
    delete rooms[r.id];
    r = me = undefined;
  });

  sock.on('again', () => { if (r && r.winner !== null) start(r); });

  sock.on('disconnect', () => {
    if (!r) return;
    io.to(r.id).emit('left');
    delete rooms[r.id];
  });
});

server.listen(process.env.PORT || 3000, () => console.log('Cross Rush running'));