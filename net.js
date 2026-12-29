// Online rooms. The host's browser holds the real game; every guest has one direct link to it.
// PeerJS only introduces the browsers to each other. No rules and no drawing here: ui.js passes in
// functions (on.lobby, on.play...) that are called when something arrives.
{
  const PRE = 'silkboard-room-', VER = 1, MAX = 6, ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const BEAT = 3000, SILENT = 14000; // a sign of life every 3 s; 14 s without one means the link is gone
  const random = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => ABC[b % ABC.length]).join('');
  const codeOf = t => String(t).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  // Text from another computer never carries anything that could act as HTML
  const scrub = x => typeof x === 'string' ? x.slice(0, 400).replace(/[<>"'`]/g, c => c === "'" ? '’' : '')
    : Array.isArray(x) ? x.map(scrub) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [scrub(k), scrub(v)])) : x;
  const nameOf = t => scrub(String(t ?? '')).trim().slice(0, 18) || 'Friend';
  const int = v => Number.isInteger(v) ? v : -1;
  const side = x => ({ cash: int(x?.cash), passes: int(x?.passes), props: Array.isArray(x?.props) ? x.props.slice(0, 40).map(int) : [] });
  // Keep only the parts of a move that the rules know, in the types they expect
  const tidy = a => ({ t: String(a?.t), i: int(a?.i), amt: int(a?.amt), stake: int(a?.stake), pick: String(a?.pick), to: int(a?.to), give: side(a?.give), get: side(a?.get) });
  // What guests may see: not the dice to come, nor the order of the cards
  const veil = s => ({ ...s, rng: 0, decks: {}, log: s.log.slice(-60) });

  // One link: messages as text, a regular sign of life, and a single "gone" at the end
  function link(conn, on) {
    let last = Date.now(), tick = last, over = false;
    const me = {
      send(m) { if (conn.open) try { conn.send(JSON.stringify(m)); } catch { /* the check below notices a dead link */ } },
      end() { if (over) return; over = true; clearInterval(beat); try { conn.close(); } catch { /* already closed */ } },
      part(m) { me.send(m); over = true; clearInterval(beat); setTimeout(() => { try { conn.close(); } catch { /* already closed */ } }, 600); },
    };
    const gone = () => { if (over) return; me.end(); on.gone(); };
    const beat = setInterval(() => {
      const now = Date.now();
      if (now - tick > BEAT * 2.5) last = now; // this device was asleep, so give the other side time to answer
      tick = now;
      if (now - last > SILENT) return gone();
      me.send({ t: 'beat' });
    }, BEAT);
    conn.on('data', d => {
      if (over || typeof d !== 'string' || d.length > 200000) return;
      last = Date.now();
      let m; try { m = scrub(JSON.parse(d)); } catch { return; }
      if (m && typeof m === 'object' && m.t !== 'beat') on.msg(m);
    });
    conn.on('close', gone); conn.on('error', gone);
    return me;
  }

  /* room: { code, seats: [{ kind: 'host' | 'guest' | 'bot', name, tok, key }], game, n }. Links stay out of it, so it can be saved. */
  function host(room, on) {
    const links = new Map(); // seat -> link
    let peer = null, stop = false, timer = 0, fails = 0, waiting = 0;
    const online = () => room.seats.map(s => s.kind !== 'guest' || links.has(s));
    const tell = f => { for (const [s, l] of links) l.send(f(room.seats.indexOf(s))); };
    const full = me => ({ t: 'state', s: veil(room.game), n: room.n, me, on: online() });
    const freeTok = () => SB.TOKENS.findIndex((_, t) => !room.seats.some(s => s.tok === t));
    const pub = () => room.seats.map(({ kind, name, tok }, i) => ({ kind, name, tok, on: online()[i] }));
    const lobby = () => { on.save(room); tell(me => ({ t: 'lobby', seats: pub(), opts: room.opts, me })); on.lobby(); };
    const presence = () => { if (room.game) { tell(() => ({ t: 'who', on: online() })); on.who(online()); } else lobby(); };

    function hello(l, m) {
      if (m.v !== VER) return l.part({ t: 'end', msg: 'You and the host have different versions of the game. Both refresh the page and try again.' });
      const key = String(m.key || '');
      if (key.length < 12) return l.part({ t: 'end', msg: 'That did not work. Refresh the page and try again.' });
      let s = room.seats.find(x => x.kind === 'guest' && x.key === key);
      if (!s) {
        if (room.game) return l.part({ t: 'end', msg: 'That game has already started.' });
        if (room.seats.length >= MAX) { // a person takes the place of the last computer player
          const b = room.seats.findLastIndex(x => x.kind === 'bot');
          if (b < 0) return l.part({ t: 'end', msg: 'That room is full.' });
          room.seats.splice(b, 1);
        }
        s = { kind: 'guest', name: nameOf(m.name), key, tok: freeTok() };
        room.seats.push(s);
        if (Number.isInteger(m.tok)) pick(s, m.tok);
      } else if (!room.game && m.name) s.name = nameOf(m.name);
      links.get(s)?.part({ t: 'end', msg: 'This game is now open in another tab or window.' });
      links.set(s, l);
      if (room.game) { l.send(full(room.seats.indexOf(s))); presence(); on.back(room.seats.indexOf(s)); } else lobby();
      return s;
    }
    const pick = (s, tok) => { if (SB.TOKENS[tok] && !room.seats.some(x => x !== s && x.tok === tok)) s.tok = tok; };
    const nextTok = s => { for (let k = 1; k <= MAX; k++) { const t = (s.tok + k) % MAX; if (!room.seats.some(x => x.tok === t)) { s.tok = t; return; } } };

    function arrive(conn) {
      if (waiting > 12) return conn.close();
      waiting++;
      let seat = null, counted = true;
      const known = () => { if (counted) { counted = false; waiting--; } };
      const late = setTimeout(() => { if (!seat) { known(); l.end(); } }, 15000);
      const l = link(conn, {
        msg(m) {
          if (!seat) { if (m.t === 'hello') { clearTimeout(late); known(); seat = hello(l, m); } return; }
          const i = room.seats.indexOf(seat);
          if (i < 0 || links.get(seat) !== l) return;
          if (m.t === 'act' && room.game) {
            const no = m.n !== room.n ? 'That came too late. Here is the game now.' : on.act(i, tidy(m.a));
            if (no) { l.send({ t: 'no', msg: no }); l.send(full(i)); }
          }
          else if (m.t === 'back' && room.game) on.back(i);
          else if (m.t === 'token' && !room.game) { nextTok(seat); lobby(); }
          else if (m.t === 'bye') { links.delete(seat); l.end(); if (!room.game) room.seats.splice(i, 1); presence(); }
        },
        gone() { clearTimeout(late); known(); if (seat && links.get(seat) === l) { links.delete(seat); if (!stop) presence(); } },
      });
    }

    function open() {
      if (stop) return;
      if (!window.Peer) return on.link('failed', 'The file peerjs.min.js is missing, so online play is off.');
      on.link('opening');
      const p = peer = new Peer(PRE + room.code);
      const again = ms => { clearTimeout(timer); timer = setTimeout(open, ms); };
      const slow = setTimeout(() => { if (!p.open && p === peer) { p.destroy(); retry('Could not reach the service that connects players. Check your internet.'); } }, 15000);
      const retry = why => { clearTimeout(slow); if (stop || p !== peer) return; fails++; on.link('failed', why); again(Math.min(15000, 2500 * fails)); };
      p.on('open', () => { clearTimeout(slow); fails = 0; on.link('open'); });
      p.on('connection', arrive);
      p.on('disconnected', () => { // links to players stay up; only new arrivals need this
        if (stop || p.destroyed || p !== peer) return;
        setTimeout(() => { if (!stop && !p.destroyed && p === peer && p.disconnected) p.reconnect(); }, 3000);
      });
      p.on('error', e => {
        if (p !== peer || stop || !p.destroyed && e.type !== 'unavailable-id') return;
        p.destroy();
        if (e.type === 'unavailable-id') {
          if (room.fresh) { room.code = random(6); return open(); }
          return retry('This room looks open in another tab. Close that one, or wait a minute.');
        }
        retry('Could not reach the service that connects players. Check your internet.');
      });
    }
    open();

    return {
      room, online, lobby,
      start(s) { delete room.fresh; room.game = s; room.n++; on.save(room); tell(full); },
      play(item) { room.game = item.s; room.n = item.n; on.save(room); const s = veil(item.s); tell(() => ({ t: 'play', ev: item.ev, s, n: item.n, bet: item.bet })); },
      toLobby() { room.game = null; lobby(); },
      token(i) { nextTok(room.seats[i]); lobby(); },
      name(i, t) { room.seats[i].name = nameOf(t); on.save(room); tell(me => ({ t: 'lobby', seats: pub(), opts: room.opts, me })); },
      opts(o) { room.opts = o; on.save(room); tell(me => ({ t: 'lobby', seats: pub(), opts: o, me })); },
      addBot(name) { if (room.seats.length < MAX) { room.seats.push({ kind: 'bot', name, tok: freeTok() }); lobby(); } },
      drop(i) { const [s] = room.seats.splice(i, 1); links.get(s)?.part({ t: 'end', msg: 'The host removed you from the room.', over: true }); links.delete(s); lobby(); },
      leave(msg) { // with a message, the room is closed for good; without, guests keep trying to come back
        stop = true; clearTimeout(timer);
        for (const l of links.values()) msg ? l.part({ t: 'end', msg, over: true }) : l.end();
        const p = peer; msg ? setTimeout(() => p?.destroy(), 700) : p?.destroy();
      },
    };
  }

  const BLOCKED = 'Found the room, but could not connect to the host. One of your networks may be blocking it. Try another network, such as mobile data.';
  /* who: { code, name, tok, key }. patient: keep trying even if the room is not there yet. */
  function join(who, patient, on) {
    let peer = null, l = null, stop = false, timer = 0, tries = 0, inside = false;
    function attempt() {
      if (stop) return;
      if (!window.Peer) { stop = true; return on.end('The file peerjs.min.js is missing, so online play is off.'); }
      peer?.destroy(); l = null;
      on.link(inside || patient ? 'lost' : 'joining');
      const p = peer = new Peer();
      let met = false, done = false;
      const fail = why => {
        if (done || stop || p !== peer) return;
        done = true; clearTimeout(slow); p.destroy();
        if (inside || patient) { tries++; on.link('lost', why); timer = setTimeout(attempt, Math.min(10000, 1500 + tries * 1000)); }
        else { stop = true; on.end(why); }
      };
      const slow = setTimeout(() => fail(met ? BLOCKED : 'Could not reach the service that connects players. Check your internet.'), 20000);
      p.on('error', e => fail(e.type === 'peer-unavailable' ? 'No open room has that code. Check it, and ask the host to keep the game open.' : 'Could not connect. Check your internet and try again.'));
      p.on('open', () => {
        met = true;
        const c = p.connect(PRE + who.code, { reliable: true });
        const mine = link(c, {
          msg(m) {
            if (p !== peer || stop) return;
            if (m.t === 'end') { stop = true; clearTimeout(slow); mine.end(); setTimeout(() => p.destroy(), 100); return on.end(m.msg, m.over); }
            if (!inside || !done) { inside = true; done = true; tries = 0; clearTimeout(slow); on.link('open'); }
            if (['lobby', 'state', 'play', 'who', 'no'].includes(m.t)) on[m.t](m);
          },
          gone() { if (stop || p !== peer) return; done = false; fail(inside ? 'The link to the host dropped.' : BLOCKED); },
        });
        c.on('open', () => { l = mine; mine.send({ t: 'hello', v: VER, key: who.key, name: who.name, tok: who.tok }); });
      });
    }
    attempt();
    return {
      send: m => l?.send(m),
      leave() { stop = true; clearTimeout(timer); l?.part({ t: 'bye' }); const p = peer; setTimeout(() => p?.destroy(), 700); },
      drop() { stop = true; clearTimeout(timer); l?.end(); peer?.destroy(); },
    };
  }

  SB.net = { host, join, random, codeOf, nameOf, MAX };
}
