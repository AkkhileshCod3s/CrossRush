const $ = (s, e = document) => e.querySelector(s);
const store = {
  get: (k, d) => { try { const v = localStorage.getItem('crossrush:' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem('crossrush:' + k, JSON.stringify(v)); } catch (e) {} },
};
const socket = io();
const boards = [$('#b0'), $('#b1')]; // 0 = you, 1 = opponent
const pool = $('#pool');
let me, last, poolV = -1, gridN = 0, wait = false, left = false, myCount = 0, AC, blurTimer, ended = false, prevPower = null;
let muted = !!store.get('muted', false);

// pool look per difficulty: [max rotation in degrees, min scale, max scale]
const DIFF = { easy: [0, 1, 1], normal: [12, .85, 1.25], hard: [35, .6, 1.4] };

// ---------- toasts (small pop-up messages) ----------
function toast(html, cls = '') {
  const t = document.createElement('div');
  t.className = 'toast ' + cls;
  t.innerHTML = html; // only our own fixed text goes in here
  $('#toasts').appendChild(t);
  setTimeout(() => t.remove(), 3500);
}

// ---------- themes: retro (default), dark, neon ----------
const THEMES = ['retro', 'dark', 'neon'];
const THEME_BG = { retro: '#ffc4d6', dark: '#1b1830', neon: '#0a0614' };
let theme = THEMES.includes(store.get('theme', 'retro')) ? store.get('theme', 'retro') : 'retro';
function applyTheme() {
  document.documentElement.dataset.theme = theme;
  $('meta[name="theme-color"]').setAttribute('content', THEME_BG[theme]);
}
applyTheme();
$('#themeBtn').onclick = () => {
  theme = THEMES[(THEMES.indexOf(theme) + 1) % THEMES.length];
  store.set('theme', theme);
  applyTheme();
  toast(`Theme: ${theme[0].toUpperCase() + theme.slice(1)}`);
};

// ---------- sound effects (synthesized, no audio files) + mute ----------
const showMute = () => {
  $('#mute').classList.toggle('off', muted);
  $('#mute').setAttribute('aria-pressed', muted);
};
showMute();
$('#mute').onclick = () => {
  muted = !muted;
  store.set('muted', muted);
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
  unlock: () => [660, 880, 1320].forEach((f, i) => beep(f, .14, 'sine', null, .22, i * .1)),
  wrong:  () => beep(220, .3, 'sawtooth', 70, .18),
  stop:   () => { beep(160, .35, 'sawtooth', 60, .25); beep(800, .15, 'square', 200, .12); },
  win:    () => [523, 659, 784, 1047].forEach((f, i) => beep(f, .16, 'square', null, .15, i * .12)),
  lose:   () => [392, 330, 262].forEach((f, i) => beep(f, .25, 'triangle', null, .2, i * .18)),
};
document.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b && !pool.contains(b)) sfx.click();
});

// ---------- characters + colours ----------
const COLORS = ['#ffb3cf', '#8ff0c0', '#ffb066', '#c9b3ff', '#8fd8ff', '#fff07a'];
const DOT = '" fill="#111" stroke="none"/>';
const AV = [
  c => `<circle cx="24" cy="24" r="19" fill="${c}"/><circle cx="17" cy="21" r="2.5${DOT}<circle cx="31" cy="21" r="2.5${DOT}<path d="M15 29q9 9 18 0"/>`, // smile
  c => `<circle cx="24" cy="24" r="19" fill="${c}"/><rect x="9" y="17" width="13" height="9" rx="3" fill="#111"/><rect x="26" y="17" width="13" height="9" rx="3" fill="#111"/><path d="M22 21h4M17 33q7 4 14 0"/>`, // cool
  c => `<path d="M8 22L9 5L21 12Z" fill="${c}"/><path d="M40 22L39 5L27 12Z" fill="${c}"/><circle cx="24" cy="26" r="17" fill="${c}"/><circle cx="18" cy="24" r="2.3${DOT}<circle cx="30" cy="24" r="2.3${DOT}<path d="M22 29h4l-2 2.5zM24 31.5q-3 4-6 2M24 31.5q3 4 6 2"/><path d="M5 28h8M5 33l8-2M43 28h-8M43 33l-8-2" stroke-width="2"/>`, // cat
  c => `<path d="M24 4v6"/><circle cx="24" cy="4" r="2.4" fill="#111"/><rect x="7" y="10" width="34" height="30" rx="8" fill="${c}"/><rect x="14" y="19" width="6" height="6" fill="#111" stroke="none"/><rect x="28" y="19" width="6" height="6" fill="#111" stroke="none"/><path d="M15 32h18M20 32v3M24 32v3M28 32v3" stroke-width="2.4"/>`, // robot
  c => `<path d="M24 5C36 5 43 15 41 27C39 38 31 43 24 43C17 43 9 38 7 27C5 15 12 5 24 5Z" fill="${c}"/><ellipse cx="16" cy="23" rx="5" ry="7" transform="rotate(-20 16 23)" fill="#111" stroke="none"/><ellipse cx="32" cy="23" rx="5" ry="7" transform="rotate(20 32 23)" fill="#111" stroke="none"/><path d="M21 35h6" stroke-width="2.5"/>`, // alien
  c => `<path d="M8 42V22C8 11 15 5 24 5C33 5 40 11 40 22V42L34 37L29 42L24 37L19 42L14 37Z" fill="${c}"/><circle cx="18" cy="21" r="2.6${DOT}<circle cx="30" cy="21" r="2.6${DOT}<ellipse cx="24" cy="30" rx="3.2" ry="4" fill="#111" stroke="none"/>`, // ghost
];
const avatar = (i, c) =>
  `<svg viewBox="0 0 48 48" fill="none" stroke="#111" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${AV[i](c)}</svg>`;

const profile = { name: '', avatar: 0, color: 0, ...store.get('profile', {}) };
const okIdx = (v, list) => Number.isInteger(v) && v >= 0 && v < list.length;
if (!okIdx(profile.avatar, AV)) profile.avatar = 0;
if (!okIdx(profile.color, COLORS)) profile.color = 0;
const look = () => ({ avatar: profile.avatar, color: profile.color });

function renderPicker() {
  $('#avatars').innerHTML = AV.map((_, i) =>
    `<button type="button" class="av-btn${i === profile.avatar ? ' on' : ''}" data-i="${i}" aria-label="Character ${i + 1}">${avatar(i, COLORS[profile.color])}</button>`).join('');
  $('#swatches').innerHTML = COLORS.map((c, i) =>
    `<button type="button" class="swatch${i === profile.color ? ' on' : ''}" data-i="${i}" style="background:${c}" aria-label="Colour ${i + 1}"></button>`).join('');
}
$('#avatars').onclick = e => {
  const b = e.target.closest('.av-btn');
  if (b) { profile.avatar = +b.dataset.i; renderPicker(); }
};
$('#swatches').onclick = e => {
  const b = e.target.closest('.swatch');
  if (b) { profile.color = +b.dataset.i; renderPicker(); }
};
renderPicker();
$('#nameInput').value = profile.name;

// ---------- stats + badges (saved in this browser) ----------
const DEF = { matches: 0, wins: 0, games: 0, gamesWon: 0, finds: 0, fastest: null, streak: 0, bestStreak: 0, powers: 0, big: false, hard: false };
let stats = { ...DEF, ...store.get('stats', {}) };
stats.badges = stats.badges || {};

const BADGES = [
  { id: 'rookie', name: 'Rookie',        desc: 'Finish your first match',          color: '#8fd8ff', test: s => s.matches >= 1 },
  { id: 'champ',  name: 'Champion',      desc: 'Win a match',                      color: '#ffe94d', test: s => s.wins >= 1 },
  { id: 'speed',  name: 'Speed Demon',   desc: 'Find a number in under 2 seconds', color: '#ff8fb8', test: s => s.fastest !== null && s.fastest < 2 },
  { id: 'blink',  name: 'Blink',         desc: 'Find a number in under 1 second',  color: '#c9b3ff', test: s => s.fastest !== null && s.fastest < 1 },
  { id: 'hat',    name: 'Hat-trick',     desc: 'Win 3 matches',                    color: '#8ff0c0', test: s => s.wins >= 3 },
  { id: 'fire',   name: 'On Fire',       desc: 'Win 3 matches in a row',           color: '#ffb066', test: s => s.bestStreak >= 3 },
  { id: 'power',  name: 'Power Player',  desc: 'Use 10 power-ups',                 color: '#4fd1f5', test: s => s.powers >= 10 },
  { id: 'big',    name: 'Big Grid',      desc: 'Win a game on 500 squares',        color: '#fff07a', test: s => s.big },
  { id: 'hard',   name: 'Hard Mode Hero', desc: 'Win a game on Hard',              color: '#ff8fb8', test: s => s.hard },
];
const medal = (c, on) =>
  `<svg viewBox="0 0 48 48" stroke="#111" stroke-width="3" stroke-linejoin="round" aria-hidden="true">` +
  `<path d="M13 3l9 16h-9zM35 3l-9 16h9z" fill="${on ? '#ff5a8a' : '#c9c9c9'}"/>` +
  `<circle cx="24" cy="29" r="14" fill="${on ? c : '#dcdcdc'}"/>` +
  `<path d="M24 21L25.9 26.3L31.6 26.5L27.1 30L28.7 35.5L24 32.3L19.3 35.5L20.9 30L16.4 26.5L22.1 26.3Z" fill="${on ? '#111' : '#9a9a9a'}" stroke="none"/></svg>`;

function check() {
  BADGES.forEach(b => {
    if (!stats.badges[b.id] && b.test(stats)) {
      stats.badges[b.id] = Date.now();
      toast(`${medal(b.color, true)}<span><small>Badge unlocked</small>${b.name}</span>`, 'unlock');
      sfx.unlock();
    }
  });
  store.set('stats', stats);
}

function renderStats() {
  const s = stats, rate = s.matches ? Math.round(100 * s.wins / s.matches) + '%' : '-';
  const tiles = [
    ['Matches', s.matches], ['Match wins', s.wins], ['Win rate', rate],
    ['Games won', s.gamesWon], ['Fastest find', s.fastest === null ? '-' : s.fastest + 's'], ['Best streak', s.bestStreak],
  ];
  $('#statGrid').innerHTML = tiles.map(([k, v]) => `<div class="stat"><b>${v}</b><span>${k}</span></div>`).join('');
  const got = BADGES.filter(b => s.badges[b.id]).length;
  $('#badgeTitle').textContent = `Badges ${got}/${BADGES.length}`;
  $('#badgeGrid').innerHTML = BADGES.map(b => {
    const on = !!s.badges[b.id];
    return `<div class="badge${on ? '' : ' locked'}">${medal(b.color, on)}<b>${b.name}</b><span>${b.desc}</span></div>`;
  }).join('');
}
let resetTimer;
$('#statsBtn').onclick = () => { renderStats(); $('#stats').hidden = false; };
$('#statsClose').onclick = () => { $('#stats').hidden = true; };
$('#stats').onclick = e => { if (e.target === $('#stats')) $('#stats').hidden = true; };
$('#statsReset').onclick = () => {
  if ($('#statsReset').textContent === 'Reset') {
    $('#statsReset').textContent = 'Tap again to confirm';
    resetTimer = setTimeout(() => { $('#statsReset').textContent = 'Reset'; }, 3000);
    return;
  }
  clearTimeout(resetTimer);
  $('#statsReset').textContent = 'Reset';
  stats = { ...DEF, badges: {} };
  store.set('stats', stats);
  renderStats();
};

function recordEnd(d) { // called once when a game finishes
  const won = d.winner === me;
  stats.games++;
  if (won) {
    stats.gamesWon++;
    if (d.squares >= 500) stats.big = true;
    if (d.difficulty === 'hard') stats.hard = true;
  }
  if (d.matchWinner !== null) {
    stats.matches++;
    if (won) { stats.wins++; stats.streak++; stats.bestStreak = Math.max(stats.bestStreak, stats.streak); }
    else stats.streak = 0;
  }
  check();
}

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
  profile.name = playerName();
  store.set('profile', profile);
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
}, look());
$('#join').onclick = () => socket.emit('join', $('#code').value, playerName(), look());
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
    const p = k ? 1 - me : me, lk = d.looks[p];
    $('.who', b).textContent = d.names[p] + (k ? '' : ' (you)');
    $('.av', b).innerHTML = avatar(lk.avatar, COLORS[lk.color]);
    b.style.setProperty('--mark', COLORS[lk.color]); // this player's cross colour
    b.querySelectorAll('.grid i').forEach((c, j) => c.classList.toggle('x', j < d.crosses[p]));
    $('.count', b).textContent = `${d.crosses[p]}/${d.squares}`;
    b.classList.toggle('crossing', p === d.crosser);
    b.classList.toggle('seeking', p !== d.crosser);
  });

  const pw = d.power[me], stock = pw.blur + pw.shuffle;
  $('#nBlur').textContent = pw.blur;
  $('#nShuffle').textContent = pw.shuffle;
  $('#pBlur').disabled = !mine || !pw.blur || d.winner !== null;
  $('#pShuffle').disabled = !mine || !pw.shuffle || d.winner !== null;
  if (prevPower !== null && stock < prevPower) { stats.powers++; check(); } // a power-up was used
  prevPower = stock;

  if (d.winner === null) ended = false;
  else if (!ended) { ended = true; recordEnd(d); }

  if (d.winner !== null) {
    const over = d.matchWinner !== null, won = d.winner === me, who = d.names[d.winner], wl = d.looks[d.winner];
    $('#winAv').innerHTML = avatar(wl.avatar, COLORS[wl.color]);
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
  if (d.by === me) { // my own find counts for my stats
    stats.finds++;
    if (stats.fastest === null || d.time < stats.fastest) stats.fastest = d.time;
    check();
  }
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
  $('#winAv').innerHTML = '';
  $('#win h2').textContent = 'Opponent left';
  $('#score').textContent = '';
  $('#summary').textContent = '';
  $('#again').textContent = 'New game';
  $('#win').hidden = false;
});

// ---------- coin toss (first game) / who starts (next games) ----------
socket.on('toss', d => {
  const who = d.names[d.first], coin = $('#coin'), lk = last.looks[d.first];
  const face = avatar(lk.avatar, COLORS[lk.color]);
  const msg = d.first === me ? 'You go first!' : `${who} goes first!`;
  $('#toss').hidden = false;
  if (d.coin) {
    $('#tossText').textContent = 'Flipping the coin…';
    coin.textContent = '?';
    coin.classList.remove('flip');
    void coin.offsetWidth; // restart the animation
    coin.classList.add('flip');
    sfx.toss();
    setTimeout(() => { coin.innerHTML = face; $('#tossText').textContent = msg; sfx.reveal(); }, 1800);
    setTimeout(() => { $('#toss').hidden = true; }, 3000);
  } else {
    coin.classList.remove('flip');
    coin.innerHTML = face;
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
  if (e.key === 'Escape') $('#stats').hidden = true;
  if (e.code !== 'Space' || e.target.tagName === 'INPUT' || $('#game').hidden) return;
  e.preventDefault();
  if (!e.repeat) socket.emit('cross');
};
$('#again').onclick = () => left ? location.reload() : socket.emit('again');

// ---------- install as an app (PWA) ----------
let installEvent;
addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  installEvent = e;
  $('#install').hidden = false;
});
$('#install').onclick = async () => {
  if (!installEvent) return;
  installEvent.prompt();
  await installEvent.userChoice;
  installEvent = null;
  $('#install').hidden = true;
};
addEventListener('appinstalled', () => { $('#install').hidden = true; });
if ('serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}