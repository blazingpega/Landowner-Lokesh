// The screen: draws the state, plays the events each move produces, and sends clicks to SB.act.
{
  const { TILES, GROUPS, SETS, DECKS, TOKENS, COLORS, BOTNAMES, RULES, BETS, money, art } = SB;
  const $ = id => document.getElementById(id);
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('silkboard.' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { v === null ? localStorage.removeItem('silkboard.' + k) : localStorage.setItem('silkboard.' + k, JSON.stringify(v)); } catch { /* private window: play on without saving */ } },
  };

  let G = null;            // the game state on screen
  let A = null;            // the true state. Online, it can be a few moves ahead of the screen; guests have no use for it
  let seq = 0, queue = [], drawing = false; // moves waiting to be played on screen
  let run = 0;             // goes up when a game starts or stops, so old animations give up
  let busy = false, timer = 0, spin = 0, refresh = null;
  const at = [];           // where each pawn is drawn, which lags G.pos during a move
  const prefs = store.get('prefs', { mute: false, fast: false });

  /* ---------- Sound: small synthesised blips, nothing to download ---------- */
  let ac = null;
  function tone(freq, dur, type = 'triangle', vol = 0.12, when = 0, to = freq) {
    if (prefs.mute) return;
    try {
      ac ||= new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + when;
      o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
    } catch { /* no audio here */ }
  }
  const sfx = {
    dice: () => { for (let i = 0; i < 7; i++) tone(180 + Math.random() * 260, 0.05, 'square', 0.05, i * 0.07); },
    hop: () => tone(520, 0.05, 'sine', 0.06),
    gain: () => { tone(660, 0.1); tone(990, 0.16, 'triangle', 0.12, 0.08); },
    lose: () => tone(300, 0.22, 'triangle', 0.12, 0, 170),
    buy: () => [523, 659, 784].forEach((f, i) => tone(f, 0.14, 'triangle', 0.1, i * 0.07)),
    build: () => { tone(150, 0.08, 'square', 0.08); tone(150, 0.08, 'square', 0.08, 0.14); },
    tower: () => { tone(70, 0.9, 'sawtooth', 0.07, 0, 190); tone(95, 0.3, 'square', 0.09, 0.95, 45); [392, 523, 659, 784].forEach((f, i) => tone(f, 0.24, 'triangle', 0.11, 1 + i * 0.1)); },
    honk: () => { tone(415, 0.16, 'sawtooth', 0.07); tone(415, 0.34, 'sawtooth', 0.07, 0.22); tone(523, 0.34, 'sawtooth', 0.05, 0.22); },
    card: () => tone(400, 0.12, 'sine', 0.09, 0, 800),
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.12, i * 0.13)),
  };

  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600);
  }
  const face = p => art.token(p.token).replace('class="tok"', `class="tok" style="background:${p.color}"`);
  const groupVar = i => TILES[i].type === 'area' ? GROUPS[TILES[i].group].color : TILES[i].type === 'line' ? '#5d6b70' : '#3aa0c9';
  const dot = i => `<i class="dot" style="--g:${groupVar(i)}"></i>`;

  /* ---------- Setup ---------- */
  let seats = store.get('seats', null) || [
    { name: 'Player 1', bot: false, tok: 0 }, { name: BOTNAMES[0], bot: true, tok: 1 }, { name: BOTNAMES[1], bot: true, tok: 2 }, { name: BOTNAMES[2], bot: true, tok: 3 }];
  let opts = store.get('opts', { startCash: RULES.startCash, rounds: 0, auctions: true, jackpot: false, betting: true });
  if (opts.startCash < 10000) opts.startCash *= RULES.unit; // remembered from version 1

  const optsHtml = opts => { const sel = (v, o) => v === o ? ' selected' : ''; return `<div class="opts">
          <label>Game length<select id="oRounds"><option value="0"${sel(opts.rounds, 0)}>Until one player is left</option><option value="15"${sel(opts.rounds, 15)}>15 rounds, richest wins</option><option value="30"${sel(opts.rounds, 30)}>30 rounds, richest wins</option></select></label>
          <label>Starting cash<select id="oCash">${[1000000, 1500000, 2000000].map(v => `<option value="${v}"${sel(opts.startCash, v)}>${money(v)}</option>`).join('')}</select></label>
          <label class="check"><input type="checkbox" id="oAuction"${opts.auctions ? ' checked' : ''}>Auction areas nobody buys</label>
          <label class="check"><input type="checkbox" id="oJackpot"${opts.jackpot ? ' checked' : ''}>Cubbon Park pays out taxes and fines</label>
          <label class="check"><input type="checkbox" id="oBet"${opts.betting !== false ? ' checked' : ''}>Betting on Gamba squares</label>
        </div>`; };
  // Forget the game on screen, with everything it was in the middle of
  function halt() { run++; busy = drawing = false; queue = []; clearTimeout(timer); G = A = null; if (dlg.open) close(); }
  function setup() {
    halt(); document.title = 'Silk Board';
    $('game').hidden = true; $('setup').hidden = false;
    const saved = SB.upgrade(store.get('game', null)), room = store.get('room', null), joined = store.get('joined', null);
    $('setup').innerHTML = `
      ${poster()}
      <form class="form" id="form">
        ${saved ? `<button type="button" class="btn go" data-u="resume">Resume your game (round ${saved.round})</button>` : ''}
        <div class="online"><h2>Play online</h2><p>Friends join from their own phone or computer.</p><div class="acts">
          <button type="button" class="btn" data-u="newroom">Host a game</button><button type="button" class="btn" data-u="tojoin">Join with a code</button>
          ${room ? `<button type="button" class="btn go" data-u="reopen">Reopen room ${esc(room.code)}</button>` : ''}${joined ? `<button type="button" class="btn go" data-u="rejoin">Rejoin room ${esc(joined.code)}</button>` : ''}</div></div>
        <h2>Play on this screen</h2>
        <div class="rows">${seats.map((p, i) => `<div class="row">
          <button type="button" class="face" style="background:${COLORS[i]}" data-u="token" data-i="${i}" aria-label="Change token for ${esc(p.name)}: ${TOKENS[p.tok].name}" title="${TOKENS[p.tok].name}. Click to change.">${art.token(TOKENS[p.tok].id)}</button>
          <input id="name${i}" data-name="${i}" value="${esc(p.name)}" maxlength="18" aria-label="Name of player ${i + 1}">
          <button type="button" class="kind" aria-pressed="${!p.bot}" data-u="kind" data-i="${i}">${p.bot ? 'Computer' : 'Person'}</button>
          <button type="button" class="drop" data-u="drop" data-i="${i}" aria-label="Remove ${esc(p.name)}" ${seats.length <= 2 ? 'disabled style="visibility:hidden"' : ''}>×</button></div>`).join('')}</div>
        ${seats.length < 6 ? '<div class="acts"><button type="button" class="btn small" data-u="addbot">Add computer</button><button type="button" class="btn small" data-u="addman">Add person</button></div>' : ''}
        ${optsHtml(opts)}
        <div class="acts"><button class="btn${saved ? '' : ' go'}" id="start">Start ${saved ? 'a new' : 'the'} game</button><button type="button" class="btn" data-u="rules">How to play</button></div>
      </form>`;
  }
  function keepOpts() {
    opts = { rounds: +$('oRounds').value, startCash: +$('oCash').value, auctions: $('oAuction').checked, jackpot: $('oJackpot').checked, betting: $('oBet').checked };
    store.set('opts', opts); store.set('seats', seats);
  }
  const freeTok = () => TOKENS.findIndex((_, t) => !seats.some(p => p.tok === t));
  function addSeat(bot) {
    const name = bot ? BOTNAMES.find(n => !seats.some(p => p.name === n)) : `Player ${seats.length + 1}`;
    seats.push({ name, bot, tok: freeTok() }); keepOpts(); setup();
  }

  /* ---------- Online: rooms, invites and the lobby ---------- */
  // net is null for a game on one screen. me is this player's number.
  let net = null, lob = null;
  const yours = () => !net || net.me === SB.actor(G);
  const tab = { get() { try { return sessionStorage.getItem('silkboard.tab'); } catch { return null; } }, set(v) { try { v ? sessionStorage.setItem('silkboard.tab', v) : sessionStorage.removeItem('silkboard.tab'); } catch { /* private window */ } } };
  const hashCode = () => SB.net.codeOf(/^#join=(.+)/.exec(location.hash)?.[1] || '');
  const setHash = h => { try { history.replaceState(null, '', location.pathname + location.search + h); } catch { /* not allowed here */ } };
  const invite = () => location.href.split('#')[0] + '#join=' + net.room.code;
  const isPublic = location.protocol === 'https:';
  const poster = () => `<section class="poster">${art.scene()}<div><h1>Silk Board</h1><p>Buy up Bangalore from Attibele to Lavelle Road, and try not to get stuck in the jam.</p></div></section>`;

  function hostRoom(room) {
    leaveNet(); setHash(''); tab.set('host');
    net = { guest: false, me: 0, on: [], link: 'opening', room };
    net.x = SB.net.host(room, {
      save: r => store.set('room', r),
      link(state, why) { net.link = state; net.why = why; G ? drawNet() : lobby(); },
      lobby: () => { if (!G) lobby(); },
      who(on) { net.on = on; if (G) { drawPlayers(); if (!busy) drawPanel(); } },
      act(p, a) { return A.players[p].bot ? 'The computer is playing for you.' : move(a, p); },
      back: takeBack,
    });
    net.on = net.x.online();
    seq = room.n;
    if (room.game) { room.game = SB.upgrade(room.game); open(room.game); } else lobby();
  }
  function newRoom() {
    keepOpts();
    const mine = seats.find(p => !p.bot);
    hostRoom({ code: SB.net.random(6), fresh: true, n: 0, game: null, opts, seats: [{ kind: 'host', name: store.get('me', null) || (mine && !/^Player \d$/.test(mine.name) ? mine.name : 'Host'), tok: mine?.tok ?? 0 }] });
    net.x.lobby();
  }
  function joinRoom(who, patient) {
    leaveNet(); halt(); store.set('me', who.name); setHash('#join=' + who.code); tab.set('guest');
    net = { guest: true, me: -1, on: [], link: 'joining', room: { code: who.code, seats: [] } };
    lobby();
    const kept = () => store.set('joined', who), x = SB.net.join(who, patient, {
      link(state, why) { net.link = state; net.why = why; if (G) { drawNet(); if (!busy) drawPanel(); } else lobby(); },
      end(msg, over) { net.x?.drop(); net = null; if (over) store.set('joined', null); tab.set(null); setHash(''); setup(); joinForm(who.code, msg); },
      lobby(m) { net.me = m.me; net.room.seats = m.seats; net.room.opts = m.opts; kept(); if (G) halt(); lobby(); },
      state(m) { kept(); net.me = m.me; net.on = m.on; seq = m.n; if (dlg.open) close(); open(m.s); },
      play(m) { queue.push(m); drain(); },
      who(m) { net.on = m.on; if (G) { drawPlayers(); if (!busy) drawPanel(); } },
      no(m) { toast(m.msg); },
    });
    if (net) net.x = x;
  }
  function leaveNet(msg) {
    if (!net) return;
    net.x?.leave(msg); net = null; tab.set(null); setHash(''); drawNet();
  }
  // Give a seat back to its player after the computer looked after it
  function takeBack(p) { if (A?.players[p]?.handed && !A.players[p].out) amend(s => { s.players[p].bot = s.players[p].handed = false; s.log.push({ p, text: 'is back in the game' }); }); }

  function joinForm(code = '', msg = '') {
    halt(); $('game').hidden = true; $('setup').hidden = false;
    $('setup').innerHTML = `${poster()}<form class="form" id="joinform"><h2>Join a friend's game</h2>
      ${msg ? `<p class="note bad" role="alert">${esc(msg)}</p>` : ''}
      <label class="field">Your name<input id="jname" maxlength="18" value="${esc(store.get('me', ''))}" autocomplete="nickname" required></label>
      <label class="field">Room code<input id="jcode" class="code" maxlength="8" value="${esc(code)}" autocomplete="off" autocapitalize="characters" spellcheck="false" required></label>
      <div class="acts"><button class="btn go">Join</button><button type="button" class="btn" data-u="tosetup">Back</button></div></form>`;
    $(code && $('jname').value ? 'jcode' : 'jname').focus();
  }

  function lobby() {
    const had = document.activeElement, keep = had?.id && $('setup').contains(had) ? { id: had.id, a: had.selectionStart } : null;
    const r = net.room, own = !net.guest, list = own ? r.seats.map((s, i) => ({ ...s, on: net.x ? net.x.online()[i] : true })) : r.seats;
    $('game').hidden = true; $('setup').hidden = false;
    const state = { opening: 'Opening the room…', joining: 'Connecting to the host…', lost: `${net.why || 'The link to the host dropped.'} Trying again…`, failed: `${net.why} Trying again…` }[net.link];
    const o = r.opts, waitingFor = net.guest && !list.length;
    $('setup').innerHTML = `${poster()}<form class="form" id="lobby">
      <h2>${own ? 'Your online room' : waitingFor ? 'Joining room ' + esc(r.code) : `${esc(list[0].name)}'s room`}</h2>
      ${state ? `<p class="note" role="status">${esc(state)}</p>` : ''}
      ${own ? `<div class="roomcode"><div><small>Room code</small><b>${esc(r.code)}</b></div><div class="acts"><button type="button" class="btn small go" data-u="copylink">Copy invite link</button>
        ${isPublic ? `<a class="btn small" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Join my Silk Board game: ' + invite())}">WhatsApp</a>` : ''}</div>
        ${isPublic ? '' : '<p>The link only works on this computer, because the game is not running from its website. Friends can open their own copy of the game and type the code.</p>'}</div>` : ''}
      ${list.length ? `<div class="rows">${list.map((p, i) => `<div class="row${p.on ? '' : ' off'}">
        <button type="button" class="face" style="background:${COLORS[i]}" data-u="lobtoken" data-i="${i}" ${i === net.me || own && p.kind === 'bot' ? `aria-label="Change token for ${esc(p.name)}: ${TOKENS[p.tok]?.name}" title="Click to change"` : `disabled aria-label="${TOKENS[p.tok]?.name}"`}>${art.token(TOKENS[p.tok]?.id || 'auto')}</button>
        ${own && i === 0 ? `<input id="hname" value="${esc(p.name)}" maxlength="18" aria-label="Your name">` : `<strong>${esc(p.name)}</strong>`}
        <span class="tag">${i === net.me ? 'You' : p.kind === 'host' ? 'Host' : p.kind === 'bot' ? 'Computer' : p.on ? 'Ready' : 'Offline'}</span>
        ${own && i ? `<button type="button" class="drop" data-u="lobdrop" data-i="${i}" aria-label="Remove ${esc(p.name)}">×</button>` : '<i></i>'}</div>`).join('')}</div>` : ''}
      ${own && list.length < SB.net.MAX ? '<div class="acts"><button type="button" class="btn small" data-u="lobbot">Add computer</button></div>' : ''}
      ${own ? optsHtml(o) : o ? `<p>${o.rounds ? `${+o.rounds} rounds, richest wins` : 'Until one player is left'}. ${money(+o.startCash)} each to start.${o.auctions ? ' Auctions on.' : ''}${o.jackpot ? ' Cubbon Park pays out.' : ''}${o.betting ? ' Gamba betting on.' : ''}</p><p>Waiting for the host to start…</p>` : ''}
      <div class="acts">${own ? `<button class="btn go"${list.length < 2 ? ' disabled title="Wait for a friend, or add a computer player"' : ''}>Start the game</button>` : ''}<button type="button" class="btn" data-u="closeroom">${own ? 'Close the room' : 'Leave'}</button></div></form>`;
    if (keep && $(keep.id)) { $(keep.id).focus(); try { $(keep.id).setSelectionRange(keep.a, keep.a); } catch { /* not a text box */ } }
  }
  function startOnline() {
    const s = SB.newGame({ opts: net.room.opts, players: net.room.seats.map((p, i) => ({ name: p.name, bot: p.kind === 'bot', token: TOKENS[p.tok].id, color: COLORS[i] })) });
    net.on = net.x.online(); net.x.start(s); seq = net.room.n; open(s);
  }
  // The strip under the title: the room, and any trouble with the link
  function drawNet() {
    const el = $('net'); el.hidden = !net; if (!net) return;
    const bad = net.guest ? net.link !== 'open' : net.link === 'failed';
    el.className = bad ? 'bad' : '';
    el.innerHTML = bad && net.guest ? '<span>Link to the host lost. Reconnecting…</span>'
      : `<span>Room <b>${esc(net.room.code)}</b>${bad ? '. Nobody can rejoin until your internet is back' : ''}</span>`;
  }
  // Added to the panel when someone's link is down, or the computer has your seat
  function netHtml() {
    if (!net || G.phase === 'over') return '';
    if (net.guest && net.link !== 'open') return '<p class="note" role="status">Link to the host lost. Reconnecting…</p>';
    const id = SB.actor(G), mine = G.players[net.me];
    if (mine?.handed && !mine.out) return `<p>The computer is playing for you.</p><div class="acts">${ui('takeback', 'Take over again', 'go')}</div>`;
    if (net.on[id] === false && !G.players[id].bot) return `<p class="note">${esc(G.players[id].name)} is offline. The game waits for them.</p>${net.guest ? '' : `<div class="acts"><button class="btn" data-u="tobotyes" data-i="${id}">Let the computer play for now</button></div>`}`;
    return '';
  }
  function leaveAsk() {
    show(() => dhead('Leave the game?') + `<div class="dbody"><p>${net.guest ? 'The game waits for you when it is your turn. You can come back with the same link.' : 'The game lives in your browser, so everyone waits until you reopen it from the start page.'}</p><div class="acts">
      <button class="btn" data-u="leaveyes">Leave for now</button>${net.guest ? '' : '<button class="btn bad" data-u="endall">End it for everyone</button>'}<button class="btn go" data-u="close">Keep playing</button></div></div>`);
  }

  function open(state) {
    run++; busy = drawing = false; queue = []; clearTimeout(timer); G = A = state;
    G.players.forEach((p, i) => { at[i] = p.pos; });
    $('setup').hidden = true; $('game').hidden = false;
    drawBoard(); drawNet(); render(); next();
  }

  /* ---------- Board ---------- */
  const side = i => Math.floor(i / 10);
  function cell(i) {
    const k = i % 10;
    return [`1/${k + 1}`, `${k + 1}/11`, `11/${11 - k}`, `${11 - k}/1`][side(i)];
  }
  const PIPS = [[], [4], [2, 6], [2, 4, 6], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  const FACE = [, [0, 0], [0, -90], [90, 0], [-90, 0], [0, 90], [0, 180]]; // x and y turns that bring each number up
  const PLACE = ['', '', 'rotateY(90deg)', 'rotateX(-90deg)', 'rotateX(90deg)', 'rotateY(-90deg)', 'rotateY(180deg)'];
  const die = n => `<div class="slot"><div class="die" id="die${n}">${[1, 2, 3, 4, 5, 6].map(v => `<i class="${v === 1 ? 'one' : ''}" style="transform:${PLACE[v]} translateZ(calc(var(--s) / 2))">${[...Array(9)].map((_, k) => PIPS[v].includes(k) ? `<u style="grid-area:${Math.floor(k / 3) + 1}/${k % 3 + 1}"></u>` : '').join('')}</i>`).join('')}</div></div>`;

  function drawBoard() {
    $('board').innerHTML = `<div class="mid">${art.scene()}<div class="dice">${die(0)}${die(1)}</div></div>` +
      TILES.map((t, i) => `<button class="tile t${side(i)} ${t.type}${i % 10 ? '' : ' corner'}" id="t${i}" data-u="deed" data-i="${i}" style="grid-area:${cell(i)};--g:${t.group ? GROUPS[t.group].color : ''}"></button>`).join('') +
      LOTS.map(i => `<div class="aura" id="a${i}"><i></i><u></u></div>`).join('') +
      LOTS.map(i => `<div class="bld s${side(i)}" id="b${i}" style="--g:${groupVar(i)}"></div>`).join('') +
      G.players.map(p => `<div class="pawn" id="pawn${p.id}" style="background:${p.color}">${art.token(p.token)}</div>`).join('');
    showDice(G.dice, false);
    $('tools').innerHTML = [
      ['rules', 'How to play', '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.300-1 .8-1 1.700M12 16.800v.1"/>'],
      ['fast', 'Game speed', ''], ['mute', 'Sound', ''],
      ['quit', 'Leave game', '<path d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9"/>'],
    ].map(([u, l, p]) => `<button data-u="${u}" id="tool-${u}" aria-label="${l}" title="${l}"><svg viewBox="0 0 24 24">${p}</svg></button>`).join('');
    drawTools();
  }
  function drawTools() {
    const m = $('tool-mute'), f = $('tool-fast');
    m.firstChild.innerHTML = '<path d="M4 10v4h4l5 4V6L8 10z"/>' + (prefs.mute ? '<path d="M17 10l4 4M21 10l-4 4"/>' : '<path d="M16.500 9.500q2 2.500 0 5M19 7q4 5 0 10"/>');
    f.firstChild.innerHTML = prefs.fast ? '<path d="M4 6l7 6-7 6zM13 6l7 6-7 6z"/>' : '<path d="M8 6l8 6-8 6z"/>';
    m.title = prefs.mute ? 'Sound is off' : 'Sound is on'; f.title = prefs.fast ? 'Speed: fast' : 'Speed: normal';
    m.setAttribute('aria-pressed', !prefs.mute); f.setAttribute('aria-pressed', prefs.fast);
  }

  function tileHtml(i) {
    const t = TILES[i], w = G.own[i];
    const own = w && w.o !== null ? face(G.players[w.o]) : '';
    const b = t.type === 'area' ? `<i class="band"></i>${own}` : `<i class="top">${art.icon(t.icon)}${own}</i>`;
    const sub = !w ? (t.type === 'tax' ? money(t.amount) : '') : w.o === null ? money(t.price) : w.m ? 'Mortgaged' : t.type === 'util' ? 'Dice × ' + money(RULES.utilRent[SETS[i].every(j => G.own[j].o === w.o) ? 1 : 0]) : 'Rent ' + money(SB.rent(G, i));
    return `${b}<b>${t.name}</b>${sub ? `<span>${sub}</span>` : ''}`;
  }
  function drawTiles() {
    TILES.forEach((t, i) => {
      const el = $('t' + i), w = G.own[i], html = tileHtml(i);
      if (el._h !== html) { el.innerHTML = html; el._h = html; }
      el.classList.toggle('owned', !!w && w.o !== null && !w.m);
      el.classList.toggle('pawned', !!w?.m);
      el.style.setProperty('--own', w && w.o !== null ? G.players[w.o].color : 'transparent');
      el.classList.toggle('here', G.auction ? G.auction.i === i : G.phase === 'buy' && G.players[G.turn].pos === i);
      el.setAttribute('aria-label', t.name + (w ? w.o !== null ? `, owned by ${G.players[w.o].name}` : `, for sale at ${money(t.price)}` : '') + (w?.h ? `, ${status(i)}` : ''));
    });
    drawTown();
  }
  // Buildings stand upright on the inner edge of their square. Those further up are drawn first.
  const LOTS = TILES.map((t, i) => i).filter(i => TILES[i].type === 'area').sort((a, b) => row(a) - row(b));
  function row(i) { return [0, i % 10, 10, 10 - i % 10][side(i)]; }
  function along(i) { return [i - 5, i - 15, i - 25, i - 35][side(i)] * 8.35; } // from the middle of the side, in hundredths of the board
  function drawTown() {
    let top = false, towers = 0;
    for (const i of LOTS) {
      const { h, o } = G.own[i], el = $('b' + i), key = h === 5 ? 'tower' + o : h, big = h === 5;
      if (el._k !== key) {
        el._k = key; el._h = h; el.innerHTML = !h ? '' : big ? art.tower(side(i), along(i), G.players[o].token) : art.homes(h, side(i));
        el.classList.toggle('tall', big); $('a' + i).classList.toggle('on', big);
        const box = el.firstElementChild?.viewBox.baseVal; if (box) { el.style.setProperty('--bw', box.width); el.style.setProperty('--bh', box.height); }
      }
      if (h) for (const x of [el, $('a' + i)]) x.style.setProperty('--own', G.players[o].color);
      if (big) { towers++; if (side(i) === 0) top = true; }
    }
    // The dice tray moves up when an apartment stands behind it
    $('board').style.setProperty('--tray', [24, 26].some(i => G.own[i]?.h === 5) ? '10.5%' : '3.5%');
    // The more apartments there are, the softer each aura glows
    $('board').style.setProperty('--glow', Math.min(1, 1 - (towers - 4) * .03).toFixed(2));
    // Apartments on the top row reach into the scene, so the panel makes room for them
    $('board').parentNode.style.setProperty('--sky', top ? '21.5%' : '16.5%');
  }
  function raise(i) { // a new building pushes up out of the ground
    const el = $('b' + i), pic = el.firstElementChild, big = G.own[i].h === 5;
    if (!pic) return;
    if (big) { sfx.tower(); toast(`${G.players[G.own[i].o].name} built an apartment in ${TILES[i].name}!`); }
    if (calm) return;
    const grow = pic.animate(big
      ? [{ transform: 'scale(0)' }, { transform: 'scale(1.9)', offset: .5 }, { transform: 'scale(1.6)', offset: .65 }, { transform: 'scale(1.7)', offset: .8 }, { transform: 'none' }]
      : [{ transform: 'scale(1.2, 0)' }, { transform: 'scale(.95, 1.25)', offset: .6 }, { transform: 'none' }],
      { duration: big ? 1500 : 420, easing: 'ease-out' });
    el.classList.add('new');
    if (big) { // the aura flares up, then settles
      const flare = $('a' + i).animate([{ transform: 'translate(-50%, -50%) scale(0)', opacity: 0 }, { transform: 'translate(-50%, -50%) scale(2.2)', opacity: 1, offset: .5 }, { transform: 'translate(-50%, -50%) scale(1.9)', opacity: 1, offset: .75 }, { transform: 'translate(-50%, -50%)' }], { duration: 1900, easing: 'ease-out' });
      setTimeout(() => flare.cancel(), 1900);
    }
    // Timers, so a building is never left half-built if the page stops drawing for a while
    setTimeout(() => { grow.cancel(); el.classList.remove('new'); }, big ? 1500 : 420);
    for (let k = 0; k < (big ? 12 : 5); k++) {
      const d = document.createElement('u'), x = (Math.random() * 2 - 1) * (big ? 7 : 4);
      el.append(d);
      d.animate([{ transform: 'translate(-50%, 0) scale(.3)', opacity: .95 }, { transform: `translate(calc(-50% + ${x}cqw), ${-Math.random() * 3}cqw) scale(${big ? 1.6 : 1})`, opacity: 0 }], { duration: (big ? 1100 : 450) + Math.random() * 300, easing: 'ease-out', fill: 'both' });
      setTimeout(() => d.remove(), big ? 1400 : 750);
    }
    if (big) $('board').animate([0, 3, -3, 2, -2, 1, 0].map(y => ({ transform: `translateY(${y}px)` })), { duration: 650 });
  }
  const pins = []; // where each flat pawn sits, in board pixels
  // Pawns stand on the inner edge of a square, so its name stays readable
  function spot(i, along = 0, deep = 0) {
    const t = $('t' + i), w = t.offsetWidth / 2, h = t.offsetHeight / 2, x = t.offsetLeft + w, y = t.offsetTop + h;
    if (i % 10 === 0) return { x: x + along, y: y + deep };
    return [{ x: x + along, y: y + h + deep }, { x: x - w - deep, y: y + along }, { x: x + along, y: y - h - deep }, { x: x + w + deep, y: y + along }][side(i)];
  }
  function placeTown() { // percentages, so buildings keep their place when the board changes size
    const B = $('board').offsetWidth; if (!B) return;
    for (const i of LOTS) {
      const t = $('t' + i), b = $('b' + i), x = t.offsetLeft, y = t.offsetTop, w = t.offsetWidth, h = t.offsetHeight, mid = x + w / 2 + nudge(i) * B * .02;
      const p = [[mid, y + h - B * .016], [x + B * .022, y + h / 2], [mid, y + B * .016], [x + w - B * .02, y + h / 2]][side(i)];
      if (b._h === 5) {
        const s = side(i), off = ({ 1: 1, 9: -1, 11: 1, 19: -1, 21: -1, 29: 1, 31: -1, 39: 1 }[i] || 0) * B * .014, e = B * .016, cx = x + w / 2, cy = y + h / 2;
        const q = [[cx + off, y + h - e], [x + e, cy + off], [cx + off, y + e], [x + w - e, cy + off]][s], a = $('a' + i);
        p[0] = q[0]; p[1] = q[1];
        const c = [q[0] + [0, -.05, 0, .05][s] * B, q[1] + [.05, 0, -.05, 0][s] * B], r = a.offsetWidth / 2, lo = B * .102, hi = B * .898;
        a.style.left = c[0] / B * 100 + '%'; a.style.top = c[1] / B * 100 + '%';
        // Keep the glow off the names: it may only reach the colour strips
        a.style.clipPath = `inset(${[lo - c[1] + r, c[0] + r - hi, c[1] + r - hi, lo - c[0] + r].map(v => Math.max(0, v / r * 50).toFixed(1) + '%').join(' ')})`;
      }
      b.style.left = p[0] / B * 100 + '%'; b.style.top = p[1] / B * 100 + '%';
    }
  }
  // Next to a corner, bigger buildings move over to keep clear of their neighbour round the corner
  function nudge(i) { return $('b' + i)?._h > 1 && { 1: 1, 9: -1, 21: -1, 29: 1 }[i] || 0; }
  function placePawns() {
    if (!G) return;
    placeTown();
    const spots = {};
    G.players.forEach(p => { if (!p.out) (spots[at[p.id]] ||= []).push(p.id); });
    G.players.forEach(p => {
      const el = $('pawn' + p.id), tile = $('t' + at[p.id]);
      if (!el || !tile) return;
      el.hidden = p.out; if (p.out) return;
      const here = spots[at[p.id]], k = here.indexOf(p.id), n = here.length, s = el.offsetWidth;
      const cols = n > 1 ? 2 : 1, rows = Math.ceil(n / cols);
      const aside = n === 1 && $('b' + at[p.id])?._h ? s * (nudge(at[p.id]) > 0 ? -.68 : .68) : 0; // beside a building, so it is not hidden
      const along = (k % cols - (cols - 1) / 2) * s * .85 + aside, deep = Math.floor(k / cols) * s * .8;
      const { x, y } = pins[p.id] = spot(at[p.id], along, at[p.id] % 10 ? deep : deep - (rows - 1) * s * .4);
      const first = !el.style.transform; // appear in place, rather than sliding in from the corner
      if (first) el.style.transition = 'none';
      el.style.transform = `translate(${x}px, ${y}px)`;
      if (first) { el.getBoundingClientRect(); el.style.transition = ''; }
      el.classList.toggle('turn', p.id === G.turn); el.classList.toggle('jammed', !!p.jam);
    });
  }
  // Seen from straight above: each die flies in large (close to the eye), shrinks as it lands, and ends flat
  /* ---------- 3D moves: lift off, travel, settle back into the flat icon ---------- */
  const T3 = SB.tokens3d, FLAT = 0.435; // at this size the 3D disc covers the flat icon exactly
  const ease = t => t * t * (3 - 2 * t), mixed = (a, b, t) => a + (b - a) * t;

  // Move player `id` by `steps` squares, or straight to `to` through the air.
  // Returns false if 3D is not available, so the caller can move the flat pawn instead.
  function fly(id, { steps = 0, to = null, pace = 150, edge = 260 }, mine) {
    if (calm || document.hidden || !T3?.ready()) return false;
    const p = G.players[id], el = $('pawn' + id), cv = T3.canvas, drives = T3.drives(p.token);
    const from = at[id], n = Math.abs(steps), dir = Math.sign(steps) || 1, far = to !== null;
    const stop = k => (from + dir * k + 400) % 40, travel = far ? 1000 : n * pace, total = edge * 2 + travel;
    const start = { ...pins[id] };
    const point = u => { // position on the board after u squares
      if (far) { const b = spot(to), k = ease(u); return { x: mixed(start.x, b.x, k), y: mixed(start.y, b.y, k) }; }
      const k = Math.min(n - 1, Math.floor(u)), a = k ? spot(stop(k)) : start, b = spot(stop(k + 1));
      return { x: mixed(a.x, b.x, u - k), y: mixed(a.y, b.y, u - k) };
    };
    const heading = u => { const a = point(Math.max(0, u - 0.01)), b = point(Math.min(far ? 1 : n, u + 0.01)); return Math.atan2((b.y - a.y) * dir, (b.x - a.x) * dir); };
    let yaw = drives ? heading(0) : 0, spin = 0, last = 0, passed = 0, t0 = 0, prev = start, over = false;

    return new Promise(resolve => {
      const end = () => {
        if (over) return; over = true; clearTimeout(guard);
        cv.remove(); el.classList.remove('lifted');
        if (run === mine) { at[id] = far ? to : stop(n); placePawns(); }
        resolve(true);
      };
      // If the page is hidden halfway, no frames arrive: finish anyway
      const guard = setTimeout(end, total + 1500);
      $('board').parentNode.append(cv); // not inside the board, which would cut tokens off at its edges
      const frame = now => {
        if (over) return;
        if (run !== mine || !T3.ready()) return end();
        t0 ||= now; const t = now - t0, dt = Math.min(50, now - (last || now)); last = now;
        if (t >= total) return end();
        const rise = ease(Math.min(1, t / edge)), fall = ease(Math.min(1, Math.max(0, (t - edge - travel) / edge)));
        const up = rise * (1 - fall), k = Math.min(1, Math.max(0, (t - edge) / travel));
        const u = far ? k : n * mixed(k, ease(k), 0.45);
        while (!far && passed < Math.floor(u + 1e-6)) { at[id] = stop(++passed); placePawns(); sfx.hop(); }
        let q = point(u);
        if (fall) { // drift to the pawn's own place if others stand here too
          if (far && at[id] !== to) { at[id] = to; placePawns(); }
          q = { x: mixed(q.x, pins[id].x, fall), y: mixed(q.y, pins[id].y, fall) };
        }
        const size = cv.offsetWidth, unit = size / T3.VIEW, pose = { tilt: mixed(86, 46, up), grow: mixed(FLAT, 1, up) };
        const hop = Math.abs(Math.sin(Math.PI * (u % 1)));
        if (far) { pose.lift = Math.sin(Math.PI * k) * 1.7; pose.yaw = yaw + ease(k) * Math.PI * 4; pose.lean = Math.sin(k * 9) * 0.25; }
        else if (drives) {
          const turn = heading(u) - yaw; yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt / 55));
          spin += Math.hypot(q.x - prev.x, q.y - prev.y) * dir / unit / 0.26;
          Object.assign(pose, { yaw, spin, lift: hop * 0.07 * up, lean: (k > 0 && k < 1 ? Math.cos(Math.PI * k) * 0.1 * dir : 0) });
        } else Object.assign(pose, { yaw: Math.sin(u * Math.PI) * 0.3, lift: hop * 0.75, squash: k > 0 && k < 1 ? (1 - hop) ** 3 * 0.16 : 0 });
        // The flat icon ends facing one way only, so vehicles turn to match it as they land
        if (fall) pose.yaw = mixed(Math.atan2(Math.sin(pose.yaw), Math.cos(pose.yaw)), 0, fall);
        prev = q;
        el.classList.toggle('lifted', t > edge * 0.25 && fall < 0.8);
        cv.style.opacity = Math.min(1, rise * 4, (1 - fall) * 4);
        // Near the top edge, tall tokens stand a little lower so they stay on the screen
        const top = Math.max(q.y, (2 + (pose.lift || 0) * 0.72) * pose.grow * unit - 8);
        cv.style.transform = `translate(${q.x - size / 2}px, ${top - size * T3.GROUND}px)`;
        T3.draw(p.token, p.color, pose);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }

  function showDice(d, roll) {
    if (roll) spin++;
    const ms = prefs.fast ? 380 : 900;
    d.forEach((v, n) => {
      const el = $('die' + n), slot = el.parentNode, rest = roll ? Math.random() * 44 - 22 : n ? 9 : -7;
      el.style.setProperty('--roll', (roll ? ms : 0) + 'ms');
      el.style.transform = `rotateX(${FACE[v][0] + spin * 720}deg) rotateY(${FACE[v][1] + spin * (n ? -360 : 360)}deg)`;
      slot.style.transform = `rotate(${rest}deg)`;
      if (roll && !calm) slot.animate([
        { transform: `translate(${n ? 130 : -190}%, ${n ? 210 : 170}%) scale(1.9) rotate(${rest - 300}deg)`, easing: 'cubic-bezier(.3,.6,.5,1)' },
        { transform: `translate(${n ? 22 : -14}%, -16%) scale(1) rotate(${rest - 70}deg)`, offset: .55, easing: 'ease-out' },
        { transform: `translate(${n ? 8 : -5}%, -5%) scale(1.14) rotate(${rest - 25}deg)`, offset: .75, easing: 'ease-in' },
        { transform: `rotate(${rest}deg)` }], { duration: ms });
    });
  }

  /* ---------- Side column ---------- */
  const setKeys = [...new Set(SETS.filter(s => s.length).map(s => s[0]))];
  function drawPlayers() {
    const who = SB.actor(G);
    $('players').innerHTML = G.players.map(p => `<button class="pl${p.id === who && G.phase !== 'over' ? ' turn' : ''}${p.out ? ' out' : ''}${net?.on[p.id] === false ? ' off' : ''}" id="pl${p.id}" data-u="who" data-i="${p.id}">${face(p)}
      <strong>${esc(p.name)}${net?.me === p.id ? ' <small>you</small>' : net?.on[p.id] === false && !p.bot ? ' <small>offline</small>' : ''}</strong><em>${p.out ? 'Bankrupt' : money(p.cash)}</em>
      <span class="sets">${setKeys.filter(k => SETS[k].some(j => G.own[j].o === p.id)).map(k => `<span>${SETS[k].map(j => `<i class="${G.own[j].o === p.id ? '' : 'no'}" style="--g:${groupVar(j)}"></i>`).join('')}</span>`).join('')}</span></button>`).join('');
  }
  function drawLog() {
    const name = p => p === null ? '' : `<b>${esc(G.players[p].name)}</b> `;
    const left = G.opts.rounds ? ` of ${G.opts.rounds}` : '';
    $('logtitle').textContent = `Round ${G.opts.rounds ? Math.min(G.round, G.opts.rounds) : G.round}${left}`;
    $('log').innerHTML = G.log.slice(-60).reverse().map(l => `<li>${name(l.p)}${esc(l.text)}</li>`).join('');
  }

  /* ---------- The decision panel ---------- */
  const btn = (a, label, cls = '', off = null) => `<button class="btn ${cls}" data-a='${JSON.stringify(a)}'${off ? ` disabled title="${esc(off)}"` : ''}>${label}</button>`;
  const ui = (u, label, cls = '') => `<button class="btn ${cls}" data-u="${u}">${label}</button>`;
  const sideList = x => [...x.props.map(i => `<li>${dot(i)}${TILES[i].name}${G.own[i].m ? ' (mortgaged)' : ''}</li>`), x.cash ? `<li>${money(x.cash)} cash</li>` : '', x.passes ? `<li>Escape card × ${x.passes}</li>` : ''].join('') || '<li>Nothing</li>';

  let stake = 50000;
  function betHtml(me) {
    if (G.card.deck !== 'gamba' || G.opts.betting === false) return '';
    const b = G.card.bet;
    if (b) return `<div class="bet done ${b.win ? 'won' : 'lost'}"><b>${b.win ? `Won ${money(b.stake * BETS[b.pick].pays)}!` : `Lost ${money(b.stake)}.`}</b> Bet on ${BETS[b.pick].name.toLowerCase()}, rolled ${b.d[0]} + ${b.d[1]} = ${b.d[0] + b.d[1]}.</div>`;
    if (me.bot || !yours() || me.cash < RULES.minBet) return '';
    const max = Math.floor(me.cash / RULES.minBet) * RULES.minBet;
    stake = Math.min(stake, max);
    return `<div class="bet"><div class="stake"><label for="stake">Bet too? Stake <output id="stakeout">${money(stake)}</output></label>
      <input type="range" id="stake" min="${RULES.minBet}" max="${max}" step="${RULES.minBet}" value="${stake}"></div>
      <div class="picks">${Object.entries(BETS).map(([k, x]) => `<button class="btn small" data-bet="${k}">${x.name}<small>wins ${x.pays}×</small></button>`).join('')}</div></div>`;
  }

  function panelHtml() {
    const id = SB.actor(G), me = G.players[id], bot = me.bot || !yours(); // someone else decides, so no buttons
    const head = t => `<div class="who">${face(me)}<h2>${t}</h2></div>`, name = esc(me.name);
    const row = (...b) => bot ? '' : `<div class="acts">${b.filter(Boolean).join('')}</div>`;
    const manage = () => SB.owned(G, id).length ? ui('manage', 'Build and mortgage') : '';
    const trade = () => SB.alive(G).some(p => p.id !== id && SB.owned(G, p.id).length) || SB.owned(G, id).length ? ui('trade', 'Trade') : '';

    if (G.phase === 'over') {
      const rank = [...G.players].sort((a, b) => (b.id === G.winner) - (a.id === G.winner) || SB.netWorth(G, b.id) - SB.netWorth(G, a.id));
      const w = G.players[G.winner];
      return `<div class="who">${face(w)}<h2>${esc(w.name)} wins Bangalore!</h2></div><ol class="rank">${rank.map(p => `<li><span>${esc(p.name)}</span><b>${p.out ? 'Bankrupt' : money(SB.netWorth(G, p.id))}</b></li>`).join('')}</ol>${net?.guest ? '<p>Waiting for the host to start another game.</p>' : `<div class="acts">${ui('again', 'Play again', 'go')}${ui(net ? 'tolobby' : 'quit', net ? 'Back to the lobby' : 'Change players')}</div>`}`;
    }
    if (G.trade) {
      const o = G.trade, from = esc(G.players[o.from].name);
      return `${head(`${name}, a deal from ${from}`)}<div class="swap"><div><b>You get</b><ul>${sideList(o.give)}</ul></div><div><b>You give</b><ul>${sideList(o.get)}</ul></div></div>
        ${bot ? `<p>“You” is ${name}, who is thinking it over…</p>` : row(btn({ t: 'accept' }, 'Accept', 'go', SB.why(G, { t: 'accept', p: id })), btn({ t: 'decline' }, 'No thanks'))}`;
    }
    if (G.auction) {
      const u = G.auction, t = TILES[u.i], min = u.bid + RULES.auctionStep;
      const lead = u.by === null ? 'No bids yet' : `${esc(G.players[u.by].name)} leads`;
      return `${head(bot ? `${name} is bidding` : `${name}, your bid?`)}<p><span class="chip" style="background:${groupVar(u.i)};color:${t.group ? GROUPS[t.group].ink : '#fff'}">${t.name}</span> listed at ${money(t.price)}</p>
        <p><span class="big">${money(u.bid)}</span> ${lead}</p>${row(...[10000, 50000, 100000].map((d, k) => btn({ t: 'bid', amt: u.bid + d }, `Bid ${money(u.bid + d)}`, k ? '' : 'go', me.cash < u.bid + d ? 'Not enough cash' : null)), btn({ t: 'fold' }, 'Drop out'))}`;
    }
    if (G.debts.length) {
      const d = G.debts[0], short = d.amt - me.cash, can = SB.raisable(G, id);
      return `${head(`${name} owes ${money(d.amt)}`)}<p>${d.to === null ? 'To the bank.' : `To ${esc(G.players[d.to].name)}.`} ${bot ? '' : short > 0 ? `You have ${money(me.cash)}, so raise ${money(short)} more. ${can < d.amt ? 'Selling everything would not cover it, though a trade might.' : ''}` : 'You have enough to pay now.'}</p>
        ${row(btn({ t: 'pay' }, `Pay ${money(d.amt)}`, 'go', short > 0 ? 'Not enough cash yet' : null), SB.owned(G, id).length && ui('manage', 'Sell or mortgage'), trade(), ui('bust', 'Go bankrupt', 'bad'))}`;
    }
    if (G.phase === 'card') {
      const d = DECKS[G.card.deck];
      return `${head(d.name)}<div class="drawn ${G.card.deck}">${art.icon(G.card.deck)}<span>${d.cards[G.card.i].text}</span></div>${betHtml(me)}${row(btn({ t: 'card' }, 'Okay', 'go'))}`;
    }
    if (G.phase === 'buy') {
      const i = me.pos, t = TILES[i], short = me.cash < t.price;
      const base = t.type === 'area' ? `Rent ${money(t.rent[0])}, or ${money(t.rent[5])} with an apartment.` : t.type === 'line' ? 'Rent grows with every transport you own.' : 'Rent depends on the dice.';
      return `${head(bot ? `${name} is looking at ${t.name}` : `Buy ${t.name}?`)}<p><span class="big">${money(t.price)}</span></p><p>${t.note} ${base}</p>
        ${row(btn({ t: 'buy' }, `Buy for ${money(t.price)}`, 'go', short ? 'Not enough cash' : null), btn({ t: 'skip' }, G.opts.auctions ? 'Send to auction' : 'Leave it'), short && manage())}`;
    }
    if (G.phase === 'roll') {
      if (me.jam) return `${head(`${name} is stuck at Silk Board`)}<p>Roll doubles to get out, or pay up. ${me.jam >= 3 ? 'This is the last try: miss, and you pay anyway.' : `Try ${me.jam} of 3.`}</p>
        ${row(btn({ t: 'roll' }, 'Roll for doubles', 'go'), btn({ t: 'fine' }, `Pay ${money(RULES.fine)}`, '', me.cash < RULES.fine ? 'Not enough cash' : null), me.passes && btn({ t: 'pass' }, 'Use escape card'), manage(), trade())}`;
      return `${head(G.again ? `${name} rolled doubles. Go again!` : bot ? `${name}'s turn` : `Your turn, ${name}`)}${row(btn({ t: 'roll' }, 'Roll the dice', 'go'), manage(), trade())}`;
    }
    return `${head(bot ? `${name} is wrapping up` : `Anything else, ${name}?`)}${row(btn({ t: 'end' }, 'End turn', 'go'), manage(), trade())}`;
  }
  function drawPanel() {
    let html = panelHtml() + netHtml();
    if (!net?.guest && G.phase !== 'over' && !G.players.some(p => !p.bot && !p.out)) html += `<div class="acts">${ui('skipend', 'Skip to the result')}</div>`;
    $('panel').innerHTML = html;
    if (net) { // others may be on another tab while they wait
      const now = G.phase !== 'over' && yours() && !G.players[net.me].bot;
      if (now && !net.now) { tone(784, .12, 'sine', .1); tone(1047, .2, 'sine', .1, .1); }
      net.now = now; document.title = now ? 'Your turn! Silk Board' : 'Silk Board';
    }
  }

  function render() { drawTiles(); placePawns(); drawPlayers(); drawLog(); drawPanel(); if (refresh) refresh(); }

  /* ---------- Playing a move ---------- */
  async function play(ev, mine) {
    const quick = prefs.fast || calm, hop = quick ? 60 : 140;
    for (const e of ev) {
      if (run !== mine) return;
      if (e.t === 'dice') { sfx.dice(); showDice(e.d, true); await wait(quick ? 400 : 900); }
      if (e.t === 'move') {
        const el = $('pawn' + e.p), n = Math.abs(e.steps), step = Math.sign(e.steps);
        const pace = n > 12 ? hop / 2 : hop;
        el.style.setProperty('--hop', pace + 'ms');
        const flight = fly(e.p, { steps: e.steps, pace: quick ? pace * 1.2 : pace * 1.35, edge: quick ? 150 : 280 }, mine);
        if (flight) { await flight; if (run !== mine) return; }
        else for (let k = 0; k < n; k++) { at[e.p] = (at[e.p] + step + 40) % 40; placePawns(); sfx.hop(); await wait(pace); if (run !== mine) return; }
        await wait(quick ? 80 : 220);
      }
      if (e.t === 'jam') {
        sfx.honk();
        const flight = at[e.p] !== SB.JAM && fly(e.p, { to: SB.JAM, edge: quick ? 150 : 280 }, mine);
        if (flight) { await flight; if (run !== mine) return; }
        else { at[e.p] = SB.JAM; $('pawn' + e.p).style.setProperty('--hop', '600ms'); placePawns(); await wait(quick ? 350 : 800); }
      }
      if (e.t === 'cash') {
        const card = $('pl' + e.p);
        if (card) { const f = document.createElement('span'); f.className = 'float' + (e.d < 0 ? ' minus' : ''); f.textContent = (e.d > 0 ? '+' : '') + money(e.d); card.append(f); }
        e.d > 0 ? sfx.gain() : sfx.lose();
      }
      if (e.t === 'rent') { toast(`${G.players[e.p].name} pays ${G.players[e.to].name} ${money(e.amt)} for ${TILES[e.i].name}`); }
      if (e.t === 'card') sfx.card();
      if (e.t === 'buy') sfx.buy();
      if (e.t === 'build' && G.own[e.i].h < 4) sfx.build();
      if (e.t === 'deal') toast(`Deal done between ${G.players[e.p].name} and ${G.players[e.to].name}`);
      if (e.t === 'nodeal') toast(`${G.players[e.to].name} said no`);
      if (e.t === 'out') toast(`${G.players[e.p].name} is bankrupt`);
      if (e.t === 'over') { sfx.win(); petals(); }
    }
    if (ev.some(e => e.t === 'cash')) await wait(quick ? 250 : 600);
  }
  function petals() {
    if (calm) return;
    for (let i = 0; i < 46; i++) {
      const p = document.createElement('i'); p.className = 'petal';
      p.style.cssText = `left:${Math.random() * 100}vw;--dx:${Math.random() * 200 - 100}px;animation-duration:${3 + Math.random() * 3}s;animation-delay:${Math.random() * 1.5}s`;
      p.onanimationend = () => p.remove(); document.body.append(p);
    }
  }

  // A click. Guests send theirs to the host, whose copy of the rules decides
  function go(a) {
    if (busy || !G || !yours()) return;
    if (net?.guest) {
      if (net.link !== 'open') return toast('Reconnecting to the host. Try again in a moment.');
      busy = true; lock(); net.x.send({ t: 'act', a, n: seq }); return;
    }
    const no = move(a); if (no) toast(no);
  }
  const lock = () => $('panel').querySelectorAll('button, input').forEach(b => { b.disabled = true; });
  // Make a move in the true game. Returns why not, or null once it is done
  function move(a, p = SB.actor(A)) {
    let r;
    try { r = SB.act(A, { ...a, p }); } catch (e) { return e.message; }
    commit(r.s, r.ev, a.t === 'bet'); return null;
  }
  function commit(s, ev = [], bet = false) {
    clearTimeout(timer); A = s;
    const item = { s, ev, bet, n: ++seq };
    if (net) net.x.play(item); else store.set('game', s.phase === 'over' ? null : s);
    queue.push(item); drain();
  }
  // Change something outside the rules, such as who plays a seat
  function amend(change) { const s = JSON.parse(JSON.stringify(A)); change(s); commit(s); }

  // Play the waiting moves on screen, one after another
  async function drain() {
    if (drawing || !G) return;
    const mine = run; drawing = busy = true; clearTimeout(timer);
    while (queue.length) {
      const { s, ev, bet, n } = queue.shift(), old = G;
      lock();
      if (bet) $('panel').querySelector('.bet')?.remove(); // clear the view of the dice
      if (queue.length < 4) await play(ev, mine); // too far behind: jump ahead
      if (run !== mine) return;
      G = s; busy = queue.length > 0; if (net?.guest) seq = n;
      G.players.forEach((p, i) => { at[i] = p.pos; });
      const built = ev.filter(e => e.t === 'build').map(e => e.i);
      if (dlg.open && (built.some(i => G.own[i].h === 5) || T && (!yours() || SB.actor(old) !== SB.actor(G)))) close(); // clear the view of the new tower, or drop a trade that is out of date
      render();
      built.forEach(raise);
      // The new owner's token drops onto the square
      if (!calm) for (const e of ev) if (e.t === 'buy') $('t' + e.i).querySelector('.tok')?.animate([{ transform: 'scale(3)', opacity: 0 }, { transform: 'scale(.85)', opacity: 1, offset: .7 }, { transform: 'none' }], { duration: 450, easing: 'ease-out' });
    }
    drawing = false; next();
  }
  function next() {
    clearTimeout(timer);
    if (!G || net?.guest || A.phase === 'over' || !A.players[SB.actor(A)].bot) return;
    const slow = A.trade ? 1600 : A.phase === 'card' ? 2200 : A.auction ? 650 : 800;
    timer = setTimeout(() => { const no = move(SB.bot(A)); if (no) toast(no); }, prefs.fast ? slow * 0.4 : slow);
  }

  /* ---------- Dialogs ---------- */
  const dlg = $('dlg');
  let T = null; // the trade being put together
  function show(draw) {
    refresh = () => { const y = dlg.scrollTop; dlg.innerHTML = draw(); dlg.scrollTop = y; };
    refresh(); if (!dlg.open) dlg.showModal();
  }
  const close = () => dlg.close();
  dlg.addEventListener('close', () => { refresh = null; T = null; });
  dlg.addEventListener('click', e => { if (e.target === dlg) close(); });
  const dhead = (t, g, ink) => `<div class="dhead" style="${g ? `--g:${g};--gi:${ink}` : ''}"><h2>${t}</h2><button data-u="close" aria-label="Close">×</button></div>`;

  const status = i => { const w = G.own[i]; return w.m ? 'Mortgaged, earns nothing' : w.h === 5 ? 'Apartment' : w.h ? `${w.h} house${w.h > 1 ? 's' : ''}` : TILES[i].type === 'util' ? 'Rent from the dice' : `Rent ${money(SB.rent(G, i))}`; };
  function propActs(i) {
    const p = SB.actor(G), b = (t, label) => btn({ t, i }, label, 'small', SB.why(G, { t, i, p })), w = G.own[i], out = [];
    if (G.phase === 'over' || G.players[p].bot || !yours() || w?.o !== p) return '';
    if (TILES[i].type === 'area' && SB.hasSet(G, p, i) && w.h < 5) out.push(b('build', `${w.h === 4 ? 'Apartment' : 'Add house'} ${money(SB.buildCost(i))}`));
    if (w.h) out.push(b('sell', `Sell for ${money(SB.buildCost(i) / 2)}`));
    else out.push(w.m ? b('redeem', `Redeem ${money(SB.redeemCost(i))}`) : b('mortgage', `Mortgage for ${money(TILES[i].price / 2)}`));
    return `<div class="acts">${out.join('')}</div>`;
  }

  function deed(i) {
    show(() => {
      const t = TILES[i], w = G.own[i], g = t.group && GROUPS[t.group];
      let body = `<p>${t.note || 'Draw a card and do what it says.'}</p>`;
      if (w) {
        const n = w.o === null ? 0 : SETS[i].filter(j => G.own[j].o === w.o).length;
        const rows = t.type === 'area'
          ? [['Rent', t.rent[0], w.o !== null && !w.h && n < SETS[i].length], ['With the whole colour set', t.rent[0] * 2, !w.h && n === SETS[i].length], ...[1, 2, 3, 4].map(h => [`With ${h} house${h > 1 ? 's' : ''}`, t.rent[h], w.h === h]), ['With an apartment', t.rent[5], w.h === 5]].map(([a, b, c]) => [a, money(b), c])
          : t.type === 'line' ? [1, 2, 3, 4].map(k => [`Owner has ${k} of 4 transports`, money(RULES.lineRent[k - 1]), n === k])
          : [['Owner has one utility', `${money(RULES.utilRent[0])} × dice`, n === 1], ['Owner has both', `${money(RULES.utilRent[1])} × dice`, n === 2]];
        body += `<table>${rows.map(([a, b, c]) => `<tr class="${c && !w.m ? 'now' : ''}"><td>${a}</td><td>${b}</td></tr>`).join('')}</table>
          <p>Price ${money(t.price)}. Mortgage value ${money(t.price / 2)}.${g ? ` Each building costs ${money(g.build)}.` : ''}</p>
          ${g ? `<p>Set: ${SETS[i].map(j => dot(j) + TILES[j].name).join(', ')}</p>` : ''}
          <p class="owner">${w.o === null ? '' : face(G.players[w.o])}<b>${w.o === null ? 'Not owned yet' : `Owned by ${esc(G.players[w.o].name)}${w.m ? ', mortgaged' : ''}`}</b></p>${w.o !== null ? propActs(i) : ''}`;
      } else if (t.type === 'park' && G.opts.jackpot) body += `<p>In the pot: <b>${money(G.pot)}</b></p>`;
      return dhead(t.name, g?.color, g?.ink) + `<div class="dbody">${body}</div>`;
    });
  }

  function holdings(id) {
    show(() => {
      const p = G.players[id], list = SB.owned(G, id), turn = SB.actor(G), him = G.players[turn];
      const deal = id !== turn && !him.bot && yours() && !p.out && canTrade();
      return dhead(esc(p.name)) + `<div class="dbody"><p>${money(p.cash)} in cash, ${money(SB.netWorth(G, id))} in all.${p.passes ? ` Escape cards: ${p.passes}.` : ''}</p>
        ${deal ? `<div class="acts"><button class="btn go" data-u="tradewith" data-i="${id}">Offer a trade</button></div>` : ''}
        <div>${list.map(i => `<div class="holding"><div>${dot(i)}<b>${TILES[i].name}</b><small>${status(i)}</small></div>${propActs(i)}</div>`).join('') || '<p>No property yet.</p>'}</div>
        ${id === turn && !p.bot && list.length ? '<p>Own every area of a colour to build there. Build and sell evenly across the set.</p>' : ''}
        ${!p.bot && !p.out && G.phase !== 'over' && !net?.guest ? `<div class="acts"><button class="btn small" data-u="tobot" data-i="${id}">Let the computer play for ${esc(p.name)}</button></div>` : ''}</div>`;
    });
  }

  const canTrade = () => !busy && yours() && !G.trade && !G.auction && (G.debts.length > 0 || G.phase === 'roll' || G.phase === 'end');
  function trade(to) {
    if (!canTrade()) return toast('Trade before you roll or before you end your turn.');
    const id = SB.actor(G), others = SB.alive(G).filter(p => p.id !== id);
    T = { to: to ?? others[0].id, give: { cash: 0, props: [], passes: 0 }, get: { cash: 0, props: [], passes: 0 } };
    show(() => {
      const col = (who, key, title) => {
        const p = G.players[who], s = T[key];
        return `<div><h3>${title}</h3>${SB.owned(G, who).map(i => {
          const no = SB.hasHouses(G, i);
          return `<label class="${no ? 'no' : ''}"${no ? ' title="Sell the buildings in this set first"' : ''}><input type="checkbox" id="${key}${i}" data-t="${key}" value="${i}"${s.props.includes(i) ? ' checked' : ''}${no ? ' disabled' : ''}><span>${dot(i)}${TILES[i].name}${G.own[i].m ? ' (mortgaged)' : ''}</span></label>`;
        }).join('') || '<p>No property</p>'}
          ${p.passes ? `<label><input type="checkbox" id="${key}pass" data-t="${key}pass"${s.passes ? ' checked' : ''}><span>Escape card</span></label>` : ''}
          <div class="cash"><label for="${key}cash">Cash (has ${money(p.cash)})</label>
            <input type="range" id="${key}slide" data-t="${key}cash" min="0" max="${p.cash}" step="${RULES.unit}" value="${s.cash}" aria-label="${title}: cash slider"${p.cash ? '' : ' disabled'}>
            <input type="number" id="${key}cash" data-t="${key}cash" min="0" max="${p.cash}" step="${RULES.unit}" value="${s.cash}" inputmode="numeric"></div></div>`;
      };
      return dhead('Offer a trade') + `<div class="dbody"><div class="faces" role="group" aria-label="Trade with">${others.map(p => `<button data-u="tradeto" data-i="${p.id}" aria-pressed="${p.id === T.to}">${face(p)}<span>${esc(p.name)}</span></button>`).join('')}</div>
        <label>Trade with <select id="tradeto" data-t="to">${others.map(p => `<option value="${p.id}"${p.id === T.to ? ' selected' : ''}>${esc(p.name)}</option>`).join('')}</select></label>
        <div class="sides">${col(id, 'give', 'You give')}${col(T.to, 'get', 'You get')}</div><div class="acts"><button class="btn go" data-u="send">Send offer</button></div></div>`;
    });
  }
  dlg.addEventListener('input', e => {
    const k = e.target.dataset.t; if (!k || !T) return;
    const s = T[k.slice(0, 4)] || T[k.slice(0, 3)];
    if (k === 'to') does.tradeto(+e.target.value);
    else if (k.endsWith('cash')) {
      // The slider and the box show the same amount
      s.cash = Math.min(+e.target.max, Math.max(0, Math.round(+e.target.value || 0)));
      const key = k.slice(0, -4), twin = $(key + (e.target.type === 'range' ? 'cash' : 'slide'));
      twin.value = s.cash;
      if (+e.target.value > s.cash) e.target.value = s.cash;
    }
    else if (k.endsWith('pass')) s.passes = e.target.checked ? 1 : 0;
    else { const i = +e.target.value; s.props = e.target.checked ? [...s.props, i] : s.props.filter(x => x !== i); }
  });

  const ask = (title, text, yes, u, i = '') => show(() => dhead(title) + `<div class="dbody"><p>${text}</p><div class="acts"><button class="btn bad" data-u="${u}" data-i="${i}">${yes}</button><button class="btn" data-u="close">Keep playing</button></div></div>`);

  const rules = () => show(() => dhead('How to play') + `<div class="dbody"><p>Be the last player with money, or the richest when the rounds run out.</p><ul class="rules">
    <li><b>Roll and move.</b> Doubles earn another roll. Three doubles in a row send you to Silk Board.</li>
    <li><b>Buy</b> any free area you land on, or send it to auction, where everyone can bid.</li>
    <li><b>Collect rent</b> when others land on your property. Owning a whole colour doubles the bare rent.</li>
    <li><b>Build</b> once you own a whole colour: up to four houses per area, then an apartment. Keep the set even.</li>
    <li><b>Trade</b> with anyone before you roll or before you end your turn. Click a player to start.</li>
    <li><b>Short of cash?</b> Sell buildings at half price or mortgage property for half its price. Redeeming costs 10% extra.</li>
    <li><b>Majestic</b> pays ${money(RULES.salary)} each time you pass it.</li>
    <li><b>Gamba</b> squares deal you a card. You may also place one bet on two dice before moving on: under 7 or over 7 wins your stake again, exactly 7 wins four times your stake. The odds favour the house.</li>
    <li><b>Stuck at Silk Board?</b> Roll doubles, pay ${money(RULES.fine)}, or use an escape card. You still collect rent.</li>
    <li><b>Bankrupt</b> players hand everything to whoever they owe. If that is the bank, their property goes back on sale.</li></ul>
    <p>Prices follow the real order of the areas only roughly. Click any square to see its rent.</p></div>`);

  /* ---------- Clicks and keys ---------- */
  const does = {
    token(i) { const p = seats[i]; for (let k = 1; k <= 6; k++) { const t = (p.tok + k) % 6; if (!seats.some(q => q.tok === t) || k === 6) { p.tok = t; break; } } keepOpts(); setup(); },
    kind(i) { const p = seats[i]; p.bot = !p.bot; if (p.bot && /^Player \d$/.test(p.name)) p.name = BOTNAMES.find(n => !seats.some(q => q.name === n)); else if (!p.bot && BOTNAMES.includes(p.name)) p.name = `Player ${i + 1}`; keepOpts(); setup(); },
    drop(i) { seats.splice(i, 1); keepOpts(); setup(); },
    addbot: () => addSeat(true), addman: () => addSeat(false),
    resume: () => open(SB.upgrade(store.get('game', null))),
    rules, deed, close,
    who: i => holdings(i), manage: () => holdings(SB.actor(G)),
    trade: () => trade(), tradewith: i => trade(i),
    tradeto(i) { if (i === T.to) return; T.to = i; T.get = { cash: 0, props: [], passes: 0 }; refresh(); },
    send() {
      if (!T) return;
      const a = { t: 'offer', to: T.to, give: T.give, get: T.get }, no = SB.why(G, { ...a, p: SB.actor(G) });
      if (no) return toast(no);
      close(); go(a);
    },
    bust: () => ask('Go bankrupt?', 'You lose everything you own and leave the game.', 'Go bankrupt', 'bustyes'),
    bustyes() { close(); go({ t: 'bankrupt' }); },
    tobot: i => ask('Hand over to the computer?', `The computer will play for ${esc(G.players[i].name)} ${net ? 'until they take over again' : 'for the rest of this game'}.`, 'Hand over', 'tobotyes', i),
    tobotyes(i) { if (dlg.open) close(); if (!net && busy) return toast('Wait for the move to finish.'); if (!A.players[i].bot && !A.players[i].out && A.phase !== 'over') amend(s => { s.players[i].bot = s.players[i].handed = true; }); },
    takeback() { net.guest ? net.x.send({ t: 'back' }) : takeBack(net.me); },
    fast() { prefs.fast = !prefs.fast; store.set('prefs', prefs); drawTools(); toast(prefs.fast ? 'Fast speed' : 'Normal speed'); },
    mute() { prefs.mute = !prefs.mute; store.set('prefs', prefs); drawTools(); if (!prefs.mute) sfx.gain(); },
    quit() { if (dlg.open) close(); if (net) return leaveAsk(); setup(); },
    leaveyes() { close(); leaveNet(); setup(); },
    endall() { close(); store.set('room', null); leaveNet('The host ended the game.'); setup(); },
    closeroom() { if (net.guest) store.set('joined', null); else store.set('room', null); leaveNet(net.guest ? undefined : 'The host closed the room.'); setup(); },
    newroom() { if (!store.get('room', null)?.game) return newRoom(); keepOpts(); ask('Open a new room?', `This replaces your saved online game, room ${esc(store.get('room', {}).code)}.`, 'Open a new room', 'newroomyes'); },
    newroomyes() { close(); newRoom(); },
    tojoin: () => joinForm(), tosetup() { setHash(''); setup(); },
    reopen: () => hostRoom(store.get('room', null)), rejoin: () => joinRoom(store.get('joined', null), true),
    lobtoken(i) { net.guest ? net.x.send({ t: 'token' }) : net.x.token(i); },
    lobdrop: i => net.x.drop(i),
    lobbot: () => net.x.addBot(BOTNAMES.find(n => !net.room.seats.some(p => p.name === n))),
    async copylink() { try { await navigator.clipboard.writeText(invite()); toast('Invite link copied'); } catch { show(() => dhead('Invite link') + `<div class="dbody"><p>Copy this link and send it to your friends:</p><input readonly class="copy" value="${esc(invite())}"></div>`); } },
    tolobby() { halt(); net.x.toLobby(); },
    again() {
      if (net) return startOnline();
      open(SB.newGame({ players: G.players.map(({ name, token, color, bot, handed }) => ({ name, token, color, bot: bot && !handed })), opts: G.opts }));
    },
    skipend() {
      if (busy) return;
      clearTimeout(timer);
      let s = A;
      for (let k = 0; k < 20000 && s.phase !== 'over'; k++) s = SB.act(s, SB.bot(s)).s;
      commit(s); if (s.phase === 'over') { sfx.win(); petals(); }
    },
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.a) go(JSON.parse(b.dataset.a));
    else if (b.dataset.bet) go({ t: 'bet', pick: b.dataset.bet, stake });
    else if (b.dataset.u) does[b.dataset.u](b.dataset.i ? +b.dataset.i : undefined);
  });
  $('panel').addEventListener('input', e => { if (e.target.id === 'stake') { stake = +e.target.value; $('stakeout').textContent = money(stake); } });
  document.addEventListener('input', e => { if (e.target.dataset.name) { seats[+e.target.dataset.name].name = e.target.value; store.set('seats', seats); }
    if (e.target.id === 'hname') { net.x.name(0, e.target.value); store.set('me', SB.net.nameOf(e.target.value)); } });
  document.addEventListener('change', e => { if (net && !net.guest && e.target.closest('#lobby .opts')) { keepOpts(); net.x.opts(opts); } });
  document.addEventListener('submit', e => {
    e.preventDefault();
    if (e.target.id === 'joinform') {
      const code = SB.net.codeOf($('jcode').value), name = SB.net.nameOf($('jname').value), old = store.get('joined', null);
      if (code.length < 6) return joinForm(code, 'A room code has six letters and numbers.');
      return joinRoom({ code, name, tok: old?.tok, key: old?.code === code ? old.key : SB.net.random(24) }, false);
    }
    if (e.target.id === 'lobby') { if (!net.guest && net.room.seats.length > 1) startOnline(); return; }
    if (e.target.id !== 'form') return;
    keepOpts();
    open(SB.newGame({ opts, players: seats.map((p, i) => ({ name: p.name.trim() || `Player ${i + 1}`, bot: p.bot, token: TOKENS[p.tok].id, color: COLORS[i] })) }));
    store.set('game', G);
  });
  // Space or Enter presses the yellow button
  document.addEventListener('keydown', e => {
    if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat || !G || dlg.open || /^(BUTTON|INPUT|SELECT)$/.test(document.activeElement?.tagName)) return;
    const b = $('panel').querySelector('.btn.go:not(:disabled)'); if (b) { e.preventDefault(); b.click(); }
  });
  new ResizeObserver(placePawns).observe($('board'));

  const hot = window.claude?.hot;
  hot?.snapshot?.(() => ({ game: net ? null : G }));
  // An invite link, or a refresh in the middle of an online game, goes straight back to the room
  function start() {
    const code = hashCode(), joined = store.get('joined', null), room = store.get('room', null);
    if (tab.get() === 'host' && room) return hostRoom(room);
    if (code && joined?.code === code) return joinRoom(joined, true);
    setup(); if (code) joinForm(code);
  }
  const boot = d => d?.game && d.game.phase !== 'over' ? open(SB.upgrade(d.game)) : start();
  addEventListener('hashchange', () => { if (hashCode() && hashCode() !== net?.room.code) location.reload(); });
  addEventListener('pagehide', () => net?.x && (net.guest ? net.x.drop() : net.x.leave()));
  addEventListener('pageshow', e => { if (e.persisted && net) location.reload(); }); // back from the browser's memory, with dead links
  hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
