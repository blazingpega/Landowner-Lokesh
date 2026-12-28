// The rules. No screen code here: a game is one plain JSON object, and the only way
// to change it is SB.act(state, action), which returns { s: newState, ev: events }.
// An illegal action throws an Error with a message fit to show the player.
// Online play can later run this same file on a server.
{
  const { TILES, DECKS, GROUPS, RULES, BETS, money } = SB;
  const N = TILES.length, JAM = TILES.findIndex(t => t.type === 'jail');
  const clone = o => JSON.parse(JSON.stringify(o));
  const need = (ok, msg) => { if (!ok) throw new Error(msg); };

  const ownable = i => !!TILES[i].price;
  // Tiles of the same set: an area's colour group, or all metro lines, or both utilities
  const setOf = i => TILES.map((t, j) => j).filter(j => ownable(j) &&
    (TILES[i].type === 'area' ? TILES[j].group === TILES[i].group : TILES[j].type === TILES[i].type));
  const SETS = TILES.map((t, i) => ownable(i) ? setOf(i) : []);
  const alive = s => s.players.filter(p => !p.out);
  const owned = (s, id) => Object.keys(s.own).map(Number).filter(i => s.own[i].o === id);
  const hasSet = (s, id, i) => SETS[i].every(j => s.own[j].o === id);
  const hasHouses = (s, i) => TILES[i].type === 'area' && SETS[i].some(j => s.own[j].h > 0);
  const buildCost = i => GROUPS[TILES[i].group].build;
  const redeemCost = i => Math.ceil(TILES[i].price * 11 / 20);

  function rnd(s) {
    s.rng = (s.rng + 0x6D2B79F5) | 0;
    let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function shuffled(s, n) {
    const a = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  function rent(s, i, special) {
    const t = TILES[i], w = s.own[i];
    if (w.o === null || w.m) return 0;
    const n = SETS[i].filter(j => s.own[j].o === w.o).length;
    if (t.type === 'area') return w.h ? t.rent[w.h] : t.rent[0] * (n === SETS[i].length ? 2 : 1);
    if (t.type === 'line') return RULES.lineRent[n - 1] * (special ? 2 : 1);
    return (s.dice[0] + s.dice[1]) * RULES.utilRent[special || n === 2 ? 1 : 0];
  }

  const netWorth = (s, id) => s.players[id].cash + owned(s, id).reduce((sum, i) =>
    sum + TILES[i].price * (s.own[i].m ? 0.5 : 1) + (s.own[i].h ? s.own[i].h * buildCost(i) : 0), 0);
  // The most cash a player could raise by selling and mortgaging everything
  const raisable = (s, id) => s.players[id].cash + owned(s, id).reduce((sum, i) =>
    sum + (s.own[i].m ? 0 : TILES[i].price / 2) + (s.own[i].h ? s.own[i].h * buildCost(i) / 2 : 0), 0);

  // Whose decision the game is waiting for
  const actor = s => s.trade ? s.trade.to : s.auction ? s.auction.turn : s.debts.length ? s.debts[0].p : s.turn;

  SB.newGame = ({ players, opts = {}, seed = (Math.random() * 2 ** 31) | 0 }) => {
    const o = { startCash: RULES.startCash, auctions: true, jackpot: false, betting: true, rounds: 0, ...opts };
    const s = {
      v: 2, rng: seed, opts: o,
      players: players.map((p, id) => ({ id, name: p.name, bot: !!p.bot, token: p.token, color: p.color, cash: o.startCash, pos: 0, jam: 0, passes: 0, out: false })),
      own: {}, turn: 0, turnNo: 1, round: 1, phase: 'roll', dice: [3, 4], again: false, doubles: 0,
      pendingMove: 0, pot: 0, debts: [], auction: null, trade: null, card: null, offers: {}, offeredTurn: 0,
      winner: null, log: [], decks: {},
    };
    TILES.forEach((t, i) => { if (ownable(i)) s.own[i] = { o: null, h: 0, m: false }; });
    for (const d in DECKS) s.decks[d] = { order: shuffled(s, DECKS[d].cards.length), at: 0 };
    s.turn = Math.floor(rnd(s) * players.length);
    s.first = s.turn;
    s.log.push({ p: s.turn, text: 'goes first' });
    return s;
  };

  SB.act = (state, a) => {
    const s = clone(state), ev = [];
    const say = (p, text) => { s.log.push({ p, text }); if (s.log.length > 120) s.log.shift(); };
    const cash = (id, d) => { if (d) { s.players[id].cash += d; ev.push({ t: 'cash', p: id, d }); } };
    const name = id => s.players[id].name;

    function pay(id, amt, to) {
      cash(id, -amt);
      if (to !== null) cash(to, amt); else if (s.opts.jackpot) s.pot += amt;
    }
    function charge(id, amt, to) {
      if (!amt) return;
      if (s.players[id].cash >= amt) pay(id, amt, to); else { s.debts.push({ p: id, amt, to }); ev.push({ t: 'debt', p: id }); }
    }
    function jamIt(p) {
      p.pos = JAM; p.jam = 1; s.again = false; s.pendingMove = 0;
      ev.push({ t: 'jam', p: p.id }); say(p.id, 'is stuck at Silk Board');
    }
    function move(p, steps, special) {
      const from = p.pos;
      p.pos = (from + steps + N) % N;
      ev.push({ t: 'move', p: p.id, from, steps });
      if (steps > 0 && from + steps >= N) { cash(p.id, RULES.salary); say(p.id, `passed Majestic and collected ${money(RULES.salary)}`); }
      land(p, special);
    }
    function land(p, special) {
      const i = p.pos, t = TILES[i];
      s.phase = 'moving';
      if (ownable(i)) {
        const w = s.own[i];
        if (w.o === null) { s.phase = 'buy'; return; }
        if (w.o === p.id || w.m) return;
        const r = rent(s, i, special);
        say(p.id, `owes ${name(w.o)} ${money(r)} rent for ${t.name}`);
        ev.push({ t: 'rent', p: p.id, to: w.o, amt: r, i });
        charge(p.id, r, w.o);
      } else if (t.type === 'tax') {
        say(p.id, `paid ${money(t.amount)} for ${t.name.toLowerCase()}`);
        charge(p.id, t.amount, null);
      } else if (t.type === 'card') {
        const d = s.decks[t.deck];
        s.card = { deck: t.deck, i: d.order[d.at] };
        d.at = (d.at + 1) % d.order.length;
        s.phase = 'card';
        ev.push({ t: 'card', p: p.id });
      } else if (t.type === 'gojail') jamIt(p);
      else if (t.type === 'park' && s.pot) {
        say(p.id, `found ${money(s.pot)} in Cubbon Park`); cash(p.id, s.pot); s.pot = 0;
      }
    }
    // Move the game on to the next thing that needs a decision
    function settle() {
      if (s.phase === 'over' || s.debts.length) return;
      if (s.pendingMove) { const n = s.pendingMove; s.pendingMove = 0; move(s.players[s.turn], n); return settle(); }
      if (s.phase === 'moving') s.phase = s.again ? 'roll' : 'end';
    }
    function finish(id) {
      s.winner = id; s.phase = 'over'; s.debts = []; s.trade = s.auction = s.card = null;
      say(id, 'owns this city now'); ev.push({ t: 'over', p: id });
    }
    function nextTurn() {
      let k = s.turn;
      do {
        k = (k + 1) % s.players.length;
        if (k === s.first) s.round++;
      } while (s.players[k].out);
      s.turn = k; s.turnNo++; s.phase = 'roll'; s.again = false; s.doubles = 0;
      if (s.opts.rounds && s.round > s.opts.rounds)
        finish(alive(s).reduce((b, p) => netWorth(s, p.id) > netWorth(s, b.id) ? p : b).id);
    }
    function award() {
      const u = s.auction; s.auction = null; s.phase = 'moving';
      if (u.by === null) say(null, `Nobody wanted ${TILES[u.i].name}`);
      else {
        cash(u.by, -u.bid); s.own[u.i].o = u.by;
        say(u.by, `won ${TILES[u.i].name} at auction for ${money(u.bid)}`);
        ev.push({ t: 'buy', p: u.by, i: u.i });
      }
      settle();
    }
    // Hand the auction to the next bidder who can still afford to raise
    function nextBidder(from) {
      const u = s.auction, n = s.players.length;
      for (const id of [...u.in]) if (id !== u.by && s.players[id].cash < u.bid + RULES.auctionStep) u.in = u.in.filter(x => x !== id);
      if (!u.in.length || (u.in.length === 1 && u.in[0] === u.by)) return award();
      let k = from;
      do k = (k + 1) % n; while (!u.in.includes(k));
      u.turn = k;
    }
    function bankrupt(p, to) {
      for (const i of owned(s, p.id)) {
        const w = s.own[i];
        if (w.h) p.cash += w.h * buildCost(i) / 2;
        w.h = 0; w.o = to;
        if (to === null) w.m = false;
      }
      if (to !== null) { if (p.cash) cash(to, p.cash); s.players[to].passes += p.passes; }
      p.cash = 0; p.passes = 0; p.out = true; p.jam = 0;
      say(p.id, to === null ? 'went bankrupt. Everything goes back to the bank' : `went bankrupt. ${name(to)} takes everything`);
      ev.push({ t: 'out', p: p.id });
      s.debts = s.debts.filter(d => d.p !== p.id && d.to !== p.id);
      const left = alive(s);
      if (left.length === 1) return finish(left[0].id);
      if (p.id === s.turn) { s.pendingMove = 0; s.debts = []; nextTurn(); } else settle();
    }

    need(s.phase !== 'over', 'The game is over.');
    const id = actor(s), me = s.players[id];
    need(a.p === id, `It is ${name(id)}'s move.`);
    const inDebt = s.debts.length > 0;
    const free = !s.trade && !s.auction && (inDebt || ['roll', 'end', 'buy'].includes(s.phase));
    const at = phase => need(!s.trade && !s.auction && !inDebt && s.phase === phase, 'Not now.');
    const mine = () => { need(free, 'Not now.'); need(s.own[a.i] && s.own[a.i].o === id, 'That is not yours.'); };

    switch (a.t) {
      case 'roll': {
        at('roll');
        const d = s.dice = [1 + Math.floor(rnd(s) * 6), 1 + Math.floor(rnd(s) * 6)];
        const sum = d[0] + d[1], dbl = d[0] === d[1];
        ev.push({ t: 'dice', d }); say(id, `rolled ${d[0]} + ${d[1]}`);
        s.again = false; s.phase = 'moving';
        if (me.jam) {
          if (dbl) { me.jam = 0; say(id, 'rolled doubles and got out of the jam'); move(me, sum); }
          else if (me.jam >= 3) { me.jam = 0; s.pendingMove = sum; say(id, `paid ${money(RULES.fine)} to get out of the jam`); charge(id, RULES.fine, null); }
          else me.jam++;
        } else {
          if (dbl) s.doubles++;
          if (s.doubles >= 3) { say(id, 'rolled three doubles in a row. Overspeeding!'); jamIt(me); }
          else { s.again = dbl; move(me, sum); }
        }
        settle(); break;
      }
      case 'fine':
        at('roll'); need(me.jam, 'You are not stuck.'); need(me.cash >= RULES.fine, 'Not enough cash.');
        me.jam = 0; pay(id, RULES.fine, null); say(id, `paid ${money(RULES.fine)} to get out of the jam`); break;
      case 'pass':
        at('roll'); need(me.jam && me.passes, 'No escape card.');
        me.jam = 0; me.passes--; say(id, 'used an escape card'); break;
      case 'buy': {
        at('buy'); const t = TILES[me.pos]; need(me.cash >= t.price, 'Not enough cash.');
        cash(id, -t.price); s.own[me.pos].o = id; say(id, `bought ${t.name} for ${money(t.price)}`);
        ev.push({ t: 'buy', p: id, i: me.pos }); s.phase = 'moving'; settle(); break;
      }
      case 'skip':
        at('buy');
        if (s.opts.auctions) {
          s.auction = { i: me.pos, bid: 0, by: null, in: alive(s).map(p => p.id), turn: id };
          say(id, `sent ${TILES[me.pos].name} to auction`); ev.push({ t: 'auction' }); nextBidder(id);
        } else { say(id, `left ${TILES[me.pos].name}`); s.phase = 'moving'; settle(); }
        break;
      case 'bid': {
        const u = s.auction; need(u && !s.trade, 'No auction is running.');
        need(Number.isInteger(a.amt) && a.amt >= u.bid + RULES.auctionStep, `Bid at least ${money(u.bid + RULES.auctionStep)}.`);
        need(a.amt <= me.cash, 'Not enough cash.');
        u.bid = a.amt; u.by = id; ev.push({ t: 'bid', p: id, amt: a.amt }); nextBidder(id); break;
      }
      case 'fold':
        need(s.auction && !s.trade, 'No auction is running.');
        s.auction.in = s.auction.in.filter(x => x !== id); nextBidder(id); break;
      case 'bet': {
        // Optional, once per Gamba card, before the card takes effect
        at('card'); const b = Object.hasOwn(BETS, a.pick) && BETS[a.pick];
        need(s.card.deck === 'gamba' && s.opts.betting !== false, 'No betting here.');
        need(!s.card.bet, 'One bet per visit.'); need(b, 'Pick under 7, 7 or over 7.');
        need(Number.isInteger(a.stake) && a.stake >= RULES.minBet, `Bet at least ${money(RULES.minBet)}.`);
        need(a.stake <= me.cash, 'Not enough cash.');
        const d = [1 + Math.floor(rnd(s) * 6), 1 + Math.floor(rnd(s) * 6)], win = b.wins(d[0] + d[1]);
        s.card.bet = { pick: a.pick, stake: a.stake, d, win };
        ev.push({ t: 'dice', d });
        if (win) cash(id, a.stake * b.pays); else pay(id, a.stake, null);
        say(id, `bet ${money(a.stake)} on ${b.name.toLowerCase()}, rolled ${d[0] + d[1]} and ${win ? `won ${money(a.stake * b.pays)}` : 'lost it'}`);
        break;
      }
      case 'card': {
        at('card');
        const c = DECKS[s.card.deck].cards[s.card.i]; s.card = null; s.phase = 'moving';
        if (c.cash > 0) { cash(id, c.cash); say(id, `collected ${money(c.cash)}`); }
        if (c.cash < 0) { say(id, `has to pay ${money(-c.cash)}`); charge(id, -c.cash, null); }
        if (c.each) for (const p of alive(s)) if (p.id !== id) c.each > 0 ? charge(p.id, c.each, id) : charge(id, -c.each, p.id);
        if (c.pass) { me.passes++; say(id, 'kept an escape card'); }
        if (c.repairs) {
          const bill = owned(s, id).reduce((n, i) => n + (s.own[i].h === 5 ? c.repairs[1] : s.own[i].h * c.repairs[0]), 0);
          say(id, bill ? `has a repair bill of ${money(bill)}` : 'has nothing to repair'); charge(id, bill, null);
        }
        if (c.jam) jamIt(me);
        if (c.back) move(me, -c.back);
        if (c.to !== undefined) move(me, (c.to - me.pos + N) % N || N);
        if (c.near) { let n = 1; while (TILES[(me.pos + n) % N].type !== c.near) n++; move(me, n, true); }
        settle(); break;
      }
      case 'pay': {
        need(inDebt && !s.trade, 'Nothing to pay.'); const d = s.debts[0]; need(me.cash >= d.amt, 'Not enough cash yet.');
        s.debts.shift(); pay(id, d.amt, d.to); say(id, `paid ${money(d.amt)}`); settle(); break;
      }
      case 'bankrupt': need(inDebt && !s.trade, 'You are not in debt.'); bankrupt(me, s.debts[0].to); break;
      case 'end': at('end'); nextTurn(); break;

      case 'build': {
        mine(); const w = s.own[a.i], cost = TILES[a.i].type === 'area' ? buildCost(a.i) : 0;
        need(cost, 'You can only build on areas.'); need(!inDebt, 'Settle your debt first.');
        need(hasSet(s, id, a.i), 'Own the whole colour set first.');
        need(SETS[a.i].every(j => !s.own[j].m), 'Redeem the mortgages in this set first.');
        need(w.h < 5, 'Already has an apartment.');
        need(SETS[a.i].every(j => s.own[j].h >= w.h), 'Build evenly across the set.');
        need(me.cash >= cost, 'Not enough cash.');
        cash(id, -cost); w.h++; ev.push({ t: 'build', p: id, i: a.i });
        say(id, `built a${w.h === 5 ? 'n apartment' : ' house'} in ${TILES[a.i].name}`); break;
      }
      case 'sell': {
        mine(); const w = s.own[a.i]; need(w.h > 0, 'Nothing built here.');
        need(SETS[a.i].every(j => s.own[j].h <= w.h), 'Sell evenly across the set.');
        w.h--; cash(id, buildCost(a.i) / 2); ev.push({ t: 'sell', p: id, i: a.i });
        say(id, `sold a building in ${TILES[a.i].name}`); break;
      }
      case 'mortgage':
        mine(); need(!s.own[a.i].m, 'Already mortgaged.'); need(!hasHouses(s, a.i), 'Sell the buildings in this set first.');
        s.own[a.i].m = true; cash(id, TILES[a.i].price / 2); say(id, `mortgaged ${TILES[a.i].name}`); break;
      case 'redeem':
        mine(); need(s.own[a.i].m, 'Not mortgaged.'); need(!inDebt, 'Settle your debt first.'); need(me.cash >= redeemCost(a.i), 'Not enough cash.');
        s.own[a.i].m = false; cash(id, -redeemCost(a.i)); say(id, `redeemed ${TILES[a.i].name}`); break;

      case 'offer': {
        need(free && s.phase !== 'buy', 'Not now.');
        const o = { from: id, to: a.to, give: a.give, get: a.get };
        checkTrade(s, o); s.trade = o; s.offeredTurn = s.turnNo;
        s.offers[`${id}>${a.to}:${a.get.props}`] = s.turnNo;
        ev.push({ t: 'offer', p: id, to: a.to }); say(id, `offered ${name(a.to)} a deal`); break;
      }
      case 'accept': {
        const o = s.trade; need(o, 'No offer to accept.'); checkTrade(s, o); s.trade = null;
        const pass = (side, from, to) => {
          cash(from, -side.cash); cash(to, side.cash);
          s.players[from].passes -= side.passes; s.players[to].passes += side.passes;
          for (const i of side.props) s.own[i].o = to;
        };
        pass(o.give, o.from, o.to); pass(o.get, o.to, o.from);
        const list = x => [...x.props.map(i => TILES[i].name), x.cash && money(x.cash), x.passes && 'an escape card'].filter(Boolean).join(', ') || 'nothing';
        say(id, `accepted: ${name(o.from)} gave ${list(o.give)} for ${list(o.get)}`);
        ev.push({ t: 'deal', p: o.from, to: o.to }); break;
      }
      case 'decline': need(s.trade, 'No offer to decline.'); say(id, `turned down ${name(s.trade.from)}'s offer`);
        ev.push({ t: 'nodeal', p: s.trade.from, to: id }); s.trade = null; break;
      default: need(false, 'Unknown action.');
    }
    return { s, ev };
  };

  function checkTrade(s, o) {
    const other = s.players[o.to];
    need(other && !other.out && o.to !== o.from, 'Pick another player.');
    for (const [side, who] of [[o.give, o.from], [o.get, o.to]]) {
      need(Number.isInteger(side.cash) && side.cash >= 0 && side.cash <= s.players[who].cash, `${s.players[who].name} does not have that much cash.`);
      need(Number.isInteger(side.passes) && side.passes >= 0 && side.passes <= s.players[who].passes, 'Not enough escape cards.');
      need(new Set(side.props).size === side.props.length, 'Pick each area once.');
      for (const i of side.props) {
        need(s.own[i] && s.own[i].o === who, 'That has changed hands.');
        need(!hasHouses(s, i), `Sell the buildings in ${TILES[i].name}'s set first.`);
      }
    }
    need(o.give.props.length + o.get.props.length + o.give.passes + o.get.passes > 0, 'Add at least one area or card to the deal.');
  }

  // Games saved before version 2 counted money in thousands and called the Gamba deck something else
  SB.upgrade = old => {
    if (!old || old.v !== 1) return old;
    const s = clone(old), K = RULES.unit;
    s.v = 2; s.pot *= K; s.opts.startCash *= K;
    s.players.forEach(p => { p.cash *= K; });
    s.debts.forEach(d => { d.amt *= K; });
    if (s.auction) s.auction.bid *= K;
    if (s.trade) { s.trade.give.cash *= K; s.trade.get.cash *= K; }
    s.decks.gamba = s.decks.swalpa; delete s.decks.swalpa;
    if (s.card?.deck === 'swalpa') s.card.deck = 'gamba';
    return s;
  };

  // Why an action is not allowed right now, or null if it is
  SB.why = (s, a) => { try { SB.act(s, a); return null; } catch (e) { return e.message; } };
  Object.assign(SB, { SETS, JAM, ownable, alive, owned, hasSet, hasHouses, buildCost, redeemCost, rent, netWorth, raisable, actor });
}
