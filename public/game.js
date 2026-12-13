const $ = (s, e = document) => e.querySelector(s);
const SQUARES = 200;
const socket = io();
const boards = [$('#b0'), $('#b1')]; // 0 = you, 1 = opponent
const pool = $('#pool');
let me, round = -1, wait = false, left = false, myCount = 0, AC;

boards.forEach(b => $('.grid', b).innerHTML = '<i></i>'.repeat(SQUARES));

// ---------- sound effects (synthesized, no audio files) ----------
function beep(f, dur = .1, type = 'square', to, vol = .15, delay = 0) {
  AC ||= new (window.AudioContext || window.webkitAudioContext)();
  AC.resume();
  const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(.001, t + dur);
  o.connect(g).connect(AC.destination);
  o.start(t); o.stop(t + dur);
}
const sfx = {
  click: () => beep(300 + Math.random() * 150, .08, 'sine', 900, .3),
  cross: () => beep(500 + Math.random() * 400, .05, 'sine', 1300, .2),
  toss:   () => [1200, 1600, 2000, 2400].forEach((f, i) => beep(f, .08, 'sine', null, .15, i * .4)),
  reveal: () => beep(660, .3, 'sine', 1320, .25),
  wrong: () => beep(220, .3, 'sawtooth', 70, .18),
  stop:  () => { beep(160, .35, 'sawtooth', 60, .25); beep(800, .15, 'square', 200, .12); },
  win:   () => [523, 659, 784, 1047].forEach((f, i) => beep(f, .16, 'square', null, .15, i * .12)),
  lose:  () => [392, 330, 262].forEach((f, i) => beep(f, .25, 'triangle', null, .2, i * .18)),
};
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b && !pool.contains(b)) sfx.click();
});

// ---------- screens: landing -> name -> room -> game ----------
const go = id => ['landing', 'nameStep', 'roomStep', 'game'].forEach(s => $('#' + s).hidden = s !== id);
const playerName = () => $('#nameInput').value.trim();

$('#play').onclick = () => { go('nameStep'); $('#nameInput').focus(); };
$('#backLanding').onclick = () => go('landing');
$('#next').onclick = () => {
  if (!playerName()) {
    $('#nameMsg').textContent = 'Type your name to continue';
    return $('#nameInput').focus();
  }
  $('#nameMsg').textContent = '';
  $('#hi').textContent = `Hi, ${playerName()}!`;
  go('roomStep');
};
$('#backName').onclick = () => go('nameStep');
$('#nameInput').onkeydown = e => { if (e.key === 'Enter') $('#next').click(); };
$('#code').onkeydown = e => { if (e.key === 'Enter') $('#join').click(); };

$('#create').onclick = () => socket.emit('create', playerName());
$('#join').onclick = () => socket.emit('join', $('#code').value, playerName());
$('#cancelRoom').onclick = () => {
  socket.emit('leave');
  $('#codeBox').hidden = true;
  $('#roomForm').hidden = false;
  $('#lobbyMsg').textContent = '';
};

socket.on('joined', d => {
  me = d.me;
  if (me === 0) {
    $('#roomForm').hidden = true;
    $('#codeBox').hidden = false;
    $('#roomCodeText').textContent = d.id;
  }
});
socket.on('err', m => $('#lobbyMsg').textContent = m);

// ---------- game state from server ----------
socket.on('state', d => {
  go('game');
  $('#win').hidden = d.winner === null;
  $('#flash').classList.remove('show');
  const mine = d.crosser === me;

  if (d.crosses[me] > myCount) sfx.cross();
  myCount = d.crosses[me];

  if (d.round !== round) {
    round = d.round;
    pool.innerHTML = d.pool.map(n =>
      `<button style="--r:${Math.random() * 24 - 12}deg;--s:${.85 + Math.random() * .4}">${n}</button>`).join('');
  }
  pool.classList.toggle('off', mine);
  $('#target').textContent = d.target;
  $('#status').textContent = mine ? 'Your turn to fill the boxes!' : `Your turn to find the number ${d.target}!`;
  $('#status').className = mine ? 'fill' : 'find';

  boards.forEach((b, k) => {
    const p = k ? 1 - me : me;
    $('.who', b).textContent = d.names[p] + (k ? '' : ' (you)');
    b.querySelectorAll('.grid i').forEach((c, j) => c.classList.toggle('x', j < d.crosses[p]));
    $('.count', b).textContent = `${d.crosses[p]}/${SQUARES}`;
    b.classList.toggle('crossing', p === d.crosser);
    b.classList.toggle('seeking', p !== d.crosser);
  });

  if (d.winner !== null) {
    $('#win h2').textContent = d.winner === me ? 'You win!' : `${d.names[d.winner]} wins!`;
    $('#again').textContent = 'Play again';
    (d.winner === me ? sfx.win : sfx.lose)();
  }
});

socket.on('stop', () => { $('#flash').classList.add('show'); sfx.stop(); });
socket.on('wrong', () => {
  sfx.wrong();
  wait = true;
  pool.classList.add('locked');
  setTimeout(() => { wait = false; pool.classList.remove('locked'); }, 1000);
});
socket.on('left', () => {
  left = true;
  $('#win h2').textContent = 'Opponent left';
  $('#again').textContent = 'New game';
  $('#win').hidden = false;
});

// ---------- player input ----------
pool.onclick = e => {
  if (e.target.tagName === 'BUTTON' && !wait) socket.emit('pick', +e.target.textContent);
};
$('.grid', boards[0]).onclick = () => socket.emit('cross');
onkeydown = e => {
  if (e.code !== 'Space' || e.target.tagName === 'INPUT' || $('#game').hidden) return;
  e.preventDefault();
  if (!e.repeat) socket.emit('cross');
};
$('#again').onclick = () => left ? location.reload() : socket.emit('again');

// ---------- coin toss before every game ----------
socket.on('toss', d => {
  const who = d.names[d.first], coin = $('#coin');
  $('#tossText').textContent = 'Flipping the coin…';
  coin.textContent = '?';
  coin.classList.remove('flip');
  void coin.offsetWidth; // restart the animation
  coin.classList.add('flip');
  $('#toss').hidden = false;
  sfx.toss();
  setTimeout(() => {
    coin.textContent = [...who][0].toUpperCase();
    $('#tossText').textContent = d.first === me ? 'You go first!' : `${who} goes first!`;
    sfx.reveal();
  }, 1800);
  setTimeout(() => { $('#toss').hidden = true; }, 3000);
});