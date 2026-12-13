const $ = (s, e = document) => e.querySelector(s);
const socket = io();
const boards = [$('#b0'), $('#b1')]; // 0 = you, 1 = opponent
const pool = $('#pool');
let me, last, poolV = -1, gridN = 0, wait = false, left = false, myCount = 0, AC, blurTimer, muted = false;

// pool look per difficulty: [max rotation in degrees, min scale, max scale]
const DIFF = { easy: [0, 1, 1], normal: [12, .85, 1.25], hard: [35, .6, 1.4] };

// ---------- sound effects (synthesized, no audio files) + mute ----------
try { muted = localStorage.getItem('muted') === '1'; } catch (e) {}
const showMute = () => {
  $('#mute').classList.toggle('off', muted);
  $('#mute').setAttribute('aria-pressed', muted);
};
showMute();
$('#mute').onclick = () => {
  muted = !muted;
  try { localStorage.setItem('muted', muted ? '1' : '0'); } catch (e) {}
  showMute();
};

function beep(f, dur = .1, type = 'square', to, vol = .15, delay = 0) {
  if (muted) return;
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
  click:  () => beep(300 + Math.random() * 150, .08, 'sine', 900, .3),
  cross:  () => beep(500 + Math.random() * 400, .05, 'sine', 1300, .2),
  toss:   () => [1200, 1600, 2000, 2400].forEach((f, i) => beep(f, .08, 'sine', null, .15, i * .4)),
  reveal: () => beep(660, .3, 'sine', 1320, .25),
  power:  () => { beep(300, .12, 'sine', 900, .25); beep(900, .12, 'sine', 300, .2, .12); },
  wrong:  () => beep(220, .3, 'sawtooth', 70, .18),
  stop:   () => { beep(160, .35, 'sawtooth', 60, .25); beep(800, .15, 'square', 200, .12); },
  win:    () => [523, 659, 784, 1047].forEach((f, i) => beep(f, .16, 'square', null, .15, i * .12)),
  lose:   () => [392, 330, 262].forEach((f, i) => beep(f, .25, 'triangle', null, .2, i * .18)),
};
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b && !pool.contains(b)) sfx.click();
});

// ---------- screens: landing -> name -> room -> game ----------
const go = id => ['landing', 'nameStep', 'roomStep', 'game'].forEach(s => $('#' + s).hidden = s !== id);
const playerName = () => $('#nameInput').value.trim();

// invite link: ?room=ABCD fills the code automatically
const urlRoom = (new URLSearchParams(location.search).get('room') || '').toUpperCase().slice(0, 4);
if (urlRoom) $('#code').value = urlRoom;

$('#play').onclick = () => { go('nameStep'); $('#nameInput').focus(); };
$('#backLanding').onclick = () => go('landing');
$('#next').onclick = () => {
  if (!playerName()) {
    $('#nameMsg').textContent = 'Type your name to continue';
    return $('#nameInput').focus();
  }
  $('#nameMsg').textContent = '';
  $('#hi').textContent = `Hi, ${playerName()}!`;
  $('#lobbyMsg').textContent = urlRoom ? 'Room code is filled in. Tap Join!' : '';
  go('roomStep');
};
$('#backName').onclick = () => go('nameStep');
$('#nameInput').onkeydown = e => { if (e.key === 'Enter') $('#next').click(); };
$('#code').onkeydown = e => { if (e.key === 'Enter') $('#join').click(); };

// room settings: tap a chip to choose it
document.querySelectorAll('.chip').forEach(c => c.onclick = () => {
  c.parentElement.querySelectorAll('.chip').forEach(x => {
    x.classList.toggle('on', x === c);
    x.setAttribute('aria-pressed', x === c);
  });
});
const opt = k => $(`.opt[data-key="${k}"] .chip.on`).dataset.v;

$('#create').onclick = () => socket.emit('create', playerName(), {
  squares: +opt('squares'),
  bestOf: +opt('best'),
  difficulty: opt('diff'),
});
$('#join').onclick = () => socket.emit('join', $('#code').value, playerName());
$('#cancelRoom').onclick = () => {
  socket.emit('leave');
  $('#codeBox').hidden = true;
  $('#roomForm').hidden = false;
  $('#lobbyMsg').textContent = '';
};
$('#shareLink').onclick = async () => {
  const link = `${location.origin}${location.pathname}?room=${$('#roomCodeText').textContent}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Cross Rush', text: 'Join my Cross Rush game!', url: link });
    } else {
      await navigator.clipboard.writeText(link);
      $('#shareLink').textContent = 'Link copied!';
      setTimeout(() => { $('#shareLink').textContent = 'Share invite link'; }, 1500);
    }
  } catch (e) {
    if (e.name !== 'AbortError') $('#lobbyMsg').textContent = link; // show it so it can be copied by hand
  }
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
function renderPool(d) {
  const [deg, lo, hi] = DIFF[d.difficulty] || DIFF.normal;
  pool.innerHTML = d.pool.map(n =>
    `<button style="--r:${(Math.random() * 2 - 1) * deg}deg;--s:${lo + Math.random() * (hi - lo)}">${n}</button>`).join('');
}

socket.on('state', d => {
  last = d;
  go('game');
  $('#win').hidden = d.winner === null;
  $('#flash').classList.remove('show');
  const mine = d.crosser === me;

  if (d.squares !== gridN) {
    gridN = d.squares;
    boards.forEach(b => {
      const g = $('.grid', b);
      g.style.setProperty('--cols', gridN > 200 ? 20 : 10); // 500 squares = 20 columns so the board stays compact
      g.classList.toggle('dense', gridN > 200);
      g.innerHTML = '<i></i>'.repeat(gridN);
    });
  }
  if (d.crosses[me] > myCount) sfx.cross();
  myCount = d.crosses[me];

  if (d.poolV !== poolV) { poolV = d.poolV; renderPool(d); }
  pool.classList.toggle('off', mine);
  $('#target').textContent = d.target;

  $('#status').textContent = mine ? 'Your turn to fill the boxes!' : `Your turn to find the number ${d.target}!`;
  $('#status').className = mine ? 'fill' : 'find';
  const level = d.difficulty[0].toUpperCase() + d.difficulty.slice(1);
  $('#info').textContent = (d.bestOf > 1
    ? `Game ${d.game} · ${d.names[me]} ${d.wins[me]} - ${d.wins[1 - me]} ${d.names[1 - me]} · Best of ${d.bestOf}`
    : 'Single game') + ` · ${d.squares} squares · ${level}`;

  boards.forEach((b, k) => {
    const p = k ? 1 - me : me;
    $('.who', b).textContent = d.names[p] + (k ? '' : ' (you)');
    b.querySelectorAll('.grid i').forEach((c, j) => c.classList.toggle('x', j < d.crosses[p]));
    $('.count', b).textContent = `${d.crosses[p]}/${d.squares}`;
    b.classList.toggle('crossing', p === d.crosser);
    b.classList.toggle('seeking', p !== d.crosser);
  });

  const pw = d.power[me];
  $('#nBlur').textContent = pw.blur;
  $('#nShuffle').textContent = pw.shuffle;
  $('#pBlur').disabled = !mine || !pw.blur || d.winner !== null;
  $('#pShuffle').disabled = !mine || !pw.shuffle || d.winner !== null;

  if (d.winner !== null) {
    const over = d.matchWinner !== null, won = d.winner === me, who = d.names[d.winner];
    $('#win h2').textContent = over
      ? (won ? 'You win the match!' : `${who} wins the match!`)
      : (won ? 'You win this game!' : `${who} wins this game!`);
    $('#score').textContent = d.bestOf > 1 ? `${d.names[me]} ${d.wins[me]} - ${d.wins[1 - me]} ${d.names[1 - me]}` : '';
    const f = d.stats.fastest;
    $('#summary').textContent = `Rounds played: ${d.stats.finds}\nFastest find: ${f ? `${d.names[f.by]}, ${f.time}s` : 'none yet'}`;
    $('#again').textContent = over ? 'Play again' : 'Next game';
    (won ? sfx.win : sfx.lose)();
  }
});

$('#pBlur').onclick = () => socket.emit('power', 'blur');
$('#pShuffle').onclick = () => socket.emit('power', 'shuffle');

socket.on('fx', d => {
  sfx.power();
  if (d.type === 'blur' && d.to === me) {
    pool.classList.add('blur');
    clearTimeout(blurTimer);
    blurTimer = setTimeout(() => pool.classList.remove('blur'), d.ms);
  }
});

socket.on('stop', d => {
  pool.classList.remove('blur');
  $('#flashInfo').textContent = `${d.by === me ? 'You' : last.names[d.by]} found it in ${d.time}s`;
  $('#flash').classList.add('show');
  sfx.stop();
  if (navigator.vibrate) navigator.vibrate(200);
});
socket.on('wrong', () => {
  sfx.wrong();
  if (navigator.vibrate) navigator.vibrate(60);
  wait = true;
  pool.classList.add('locked');
  setTimeout(() => { wait = false; pool.classList.remove('locked'); }, 1000);
});
socket.on('left', () => {
  left = true;
  $('#win h2').textContent = 'Opponent left';
  $('#score').textContent = '';
  $('#summary').textContent = '';
  $('#again').textContent = 'New game';
  $('#win').hidden = false;
});

// ---------- coin toss (first game) / who starts (next games) ----------
socket.on('toss', d => {
  const who = d.names[d.first], coin = $('#coin');
  const msg = d.first === me ? 'You go first!' : `${who} goes first!`;
  const initial = [...who][0].toUpperCase();
  $('#toss').hidden = false;
  if (d.coin) {
    $('#tossText').textContent = 'Flipping the coin…';
    coin.textContent = '?';
    coin.classList.remove('flip');
    void coin.offsetWidth; // restart the animation
    coin.classList.add('flip');
    sfx.toss();
    setTimeout(() => { coin.textContent = initial; $('#tossText').textContent = msg; sfx.reveal(); }, 1800);
    setTimeout(() => { $('#toss').hidden = true; }, 3000);
  } else {
    coin.classList.remove('flip');
    coin.textContent = initial;
    $('#tossText').textContent = `Game ${d.game}: ${msg}`;
    sfx.reveal();
    setTimeout(() => { $('#toss').hidden = true; }, 2000);
  }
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