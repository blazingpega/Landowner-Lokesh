// Computer players. SB.bot(state) returns the action the waiting player would take.
{
  const { TILES, SETS, RULES, alive, owned, hasSet, hasHouses, buildCost, redeemCost, rent, raisable, actor } = SB;

  const K = RULES.unit;

  // What a set of holdings is worth to a player: nearly complete and complete sets count for more
  function value(s, id, ownerOf, cash) {
    let v = cash + Math.min(0, cash - 150 * K) * 0.5;
    for (const k in s.own) {
      const i = +k, w = s.own[i], t = TILES[i];
      if (ownerOf(i) !== id) continue;
      const size = SETS[i].length, n = SETS[i].filter(j => ownerOf(j) === id).length;
      const mult = t.type === 'line' ? [1, 1.15, 1.35, 1.5][n - 1] : t.type === 'util' ? [0.8, 1.1][n - 1]
        : n === size ? 2.3 : n === size - 1 ? 1.25 : 1;
      v += t.price * mult - (w.m ? t.price * 0.55 : 0);
    }
    return v;
  }
  const now = s => i => s.own[i].o;

  // How much better off `id` is after trade `o`, less the harm of completing the other side's set
  function gain(s, id, o) {
    const other = id === o.from ? o.to : o.from;
    const after = i => o.give.props.includes(i) ? o.to : o.get.props.includes(i) ? o.from : s.own[i].o;
    const net = o.get.cash - o.give.cash + (o.get.passes - o.give.passes) * 40 * K;
    const cash = s.players[id].cash + (id === o.from ? net : -net);
    let g = value(s, id, after, cash) - value(s, id, now(s), s.players[id].cash);
    const got = id === o.from ? o.give.props : o.get.props, done = new Set();
    for (const i of got) {
      const key = SETS[i][0];
      if (TILES[i].type !== 'area' || done.has(key)) continue;
      done.add(key);
      if (SETS[i].every(j => after(j) === other)) g -= SETS[i].reduce((n, j) => n + TILES[j].price, 0) * 0.45;
    }
    return g;
  }
  SB.tradeGain = gain;

  // What this tile adds for `id` if bought now, including keeping it from a rival
  function worthTo(s, id, i) {
    const cash = s.players[id].cash, add = value(s, id, j => j === i ? id : s.own[j].o, cash) - value(s, id, now(s), cash);
    const rival = alive(s).some(p => p.id !== id && SETS[i].every(j => j === i || s.own[j].o === p.id));
    return add + (rival ? TILES[i].price * 0.4 : 0);
  }

  // Cash to keep back, based on the worst rent waiting on the board
  function reserve(s, id) {
    const worst = Math.max(0, ...Object.keys(s.own).map(Number).filter(i => s.own[i].o !== null && s.own[i].o !== id && TILES[i].type !== 'util').map(i => rent(s, i)));
    return Math.min(400 * K, Math.max(100 * K, worst * 0.45));
  }

  function raiseCash(s, id) {
    const mine = owned(s, id), d = s.debts[0];
    if (s.players[id].cash >= d.amt) return { t: 'pay' };
    if (raisable(s, id) < d.amt) return { t: 'bankrupt' };
    const cheapest = list => list.sort((a, b) => TILES[a].price - TILES[b].price)[0];
    const loose = cheapest(mine.filter(i => !s.own[i].m && !hasHouses(s, i) && !(TILES[i].type === 'area' && hasSet(s, id, i))));
    if (loose !== undefined) return { t: 'mortgage', i: loose };
    const built = mine.filter(i => s.own[i].h && SETS[i].every(j => s.own[j].h <= s.own[i].h));
    if (built.length) return { t: 'sell', i: cheapest(built) };
    return { t: 'mortgage', i: cheapest(mine.filter(i => !s.own[i].m)) };
  }

  function improve(s, id) {
    const cash = s.players[id].cash - reserve(s, id), mine = owned(s, id);
    let best = null, top = 0;
    for (const i of mine) {
      const w = s.own[i], t = TILES[i];
      if (t.type !== 'area' || w.h >= 5 || !hasSet(s, id, i) || buildCost(i) > cash) continue;
      if (SETS[i].some(j => s.own[j].m || s.own[j].h < w.h)) continue;
      const score = (t.rent[w.h + 1] - t.rent[w.h]) / buildCost(i);
      if (score > top) { top = score; best = { t: 'build', i }; }
    }
    if (best) return best;
    const back = mine.filter(i => s.own[i].m && redeemCost(i) + 100 * K < cash).sort((a, b) => hasSet(s, id, b) - hasSet(s, id, a) || TILES[b].price - TILES[a].price)[0];
    return back === undefined ? null : { t: 'redeem', i: back };
  }

  // Look for one deal that finishes a set and leaves the other side slightly ahead too
  function propose(s, id) {
    if (s.offeredTurn === s.turnNo) return null;
    const me = s.players[id]; let best = null, top = 25 * K;
    for (const first of new Set(owned(s, id).filter(i => TILES[i].type === 'area').map(i => SETS[i][0]))) {
      const miss = SETS[first].filter(j => s.own[j].o !== id);
      if (!miss.length || hasHouses(s, first)) continue;
      const to = s.own[miss[0]].o;
      if (to === null || miss.some(j => s.own[j].o !== to)) continue;
      const last = s.offers[`${id}>${to}:${miss}`];
      if (last && s.turnNo - last < alive(s).length * 6) continue;
      const spare = owned(s, id).filter(i => !SETS[first].includes(i) && !hasHouses(s, i) && !(TILES[i].type === 'area' && hasSet(s, id, i)));
      for (const props of [[], ...spare.map(i => [i])]) {
        const o = { from: id, to, give: { cash: 0, props, passes: 0 }, get: { cash: 0, props: miss, passes: 0 } };
        const short = 20 * K - gain(s, to, o);
        if (short > 0) o.give.cash = Math.ceil(short / (10 * K)) * 10 * K;
        else o.get.cash = Math.max(0, Math.min(Math.floor(-short / (20 * K)) * 10 * K, s.players[to].cash - 150 * K));
        if (o.give.cash > me.cash - 80 * K || gain(s, to, o) < 10 * K) continue;
        const g = gain(s, id, o);
        if (g > top) { top = g; best = { t: 'offer', to, give: o.give, get: o.get }; }
      }
    }
    return best;
  }

  function decide(s, id) {
    const me = s.players[id];
    if (s.trade) return { t: gain(s, id, s.trade) >= 10 * K ? 'accept' : 'decline' };
    if (s.auction) {
      const u = s.auction, max = Math.min(Math.floor(worthTo(s, id, u.i) * 0.09 / K) * 10 * K, me.cash - 40 * K);
      const room = max - u.bid;
      if (room < RULES.auctionStep) return { t: 'fold' };
      return { t: 'bid', amt: u.bid + (room > 150 * K ? 50 : room > 60 * K ? 20 : 10) * K };
    }
    if (s.debts.length) return raiseCash(s, id);
    const loose = Object.values(s.own).filter(w => w.o === null).length;
    switch (s.phase) {
      case 'card':
        // Now and then a comfortable computer player risks a little
        if (s.card.deck === 'gamba' && s.opts.betting !== false && !s.card.bet && me.cash > 300 * K && (s.turnNo + id) % 3 === 0)
          return { t: 'bet', stake: Math.floor(me.cash * 0.08 / RULES.minBet) * RULES.minBet, pick: ['low', 'high', 'seven', 'high', 'low'][s.turnNo % 5] };
        return { t: 'card' };
      case 'buy': {
        const price = TILES[me.pos].price, keep = worthTo(s, id, me.pos) > price * 1.4 ? 10 : loose > 14 ? 60 : 130;
        return { t: me.cash - price >= keep * K ? 'buy' : 'skip' };
      }
      case 'roll':
        // Early on, get back out and buy. Late in the game the jam is the safest place in town.
        if (me.jam && loose > 6) { if (me.passes) return { t: 'pass' }; if (me.cash > 250 * K) return { t: 'fine' }; }
        return { t: 'roll' };
      default: return propose(s, id) || improve(s, id) || { t: 'end' };
    }
  }

  SB.bot = s => { const p = actor(s); return { ...decide(s, p), p }; };
}
