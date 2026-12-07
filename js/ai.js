/*
 * Bid Whist AI — heuristic bidding and play. No DOM; usable from Node for
 * simulation. Depends on engine.js.
 */
(function (root, factory) {
  if (typeof module !== 'undefined' && module.exports)
    module.exports = factory(require('./engine.js'));
  else root.AI = factory(root.Engine);
})(typeof self !== 'undefined' ? self : this, function (Engine) {
  'use strict';

  // How much bolder a 'sharp' computer bids than a 'regular' one. Measured in
  // tests/levels.js: 0.7 (with void-burying) wins ~62% of auctions and still
  // makes ~76% of its bids; bolder adds little and gets set more.
  const SHARP_BID_BIAS = 0.7;

  // ---- hand evaluation ------------------------------------------------------

  function bySuit(hand) {
    const map = { S: [], H: [], D: [], C: [], J: [] };
    for (const c of hand) map[c.suit].push(c);
    return map;
  }

  // Estimated books this hand wins with `trump` as trump in `direction`.
  // Tuned against simulation, not theory — see tests/simulate.js.
  function evalTrump(hand, trump, direction) {
    const suits = bySuit(hand);
    const jokers = suits.J.length;
    const trumps = suits[trump];
    let est = jokers * 1.0;

    const power = (r) => Engine.rankPower(r, direction);
    const top3 = direction === 'uptown' ? [14, 13, 12] : [14, 2, 3];

    for (const c of trumps) {
      if (c.rank === top3[0]) est += 1.0;
      else if (c.rank === top3[1]) est += 0.7;
      else if (c.rank === top3[2]) est += 0.45;
    }
    est += Math.max(0, trumps.length + jokers - 3) * 0.65;

    for (const s of ['S', 'H', 'D', 'C']) {
      if (s === trump) continue;
      const cards = suits[s];
      for (const c of cards) {
        if (c.rank === top3[0]) est += 0.85;
        else if (c.rank === top3[1] && cards.length >= 2) est += 0.4;
      }
      if (trumps.length + jokers >= 4) {
        if (cards.length === 0) est += 0.8;
        else if (cards.length === 1) est += 0.45;
      }
      void power; // direction is fully captured by top3
    }
    return est;
  }

  function evalNoTrump(hand, direction) {
    const suits = bySuit(hand);
    const top3 = direction === 'uptown' ? [14, 13, 12] : [14, 2, 3];
    let est = 0;
    for (const s of ['S', 'H', 'D', 'C']) {
      const cards = suits[s];
      for (const c of cards) {
        if (c.rank === top3[0]) est += 1.0;
        else if (c.rank === top3[1]) est += cards.length >= 2 ? 0.65 : 0.3;
        else if (c.rank === top3[2]) est += cards.length >= 3 ? 0.35 : 0.15;
      }
      est += Math.max(0, cards.length - 4) * 0.5; // long-suit tricks once bosses run
    }
    return est; // jokers are dead weight in no-trump
  }

  // Best available contract for this hand, with an estimated team book count.
  // Team estimate = own post-kitty strength + partner + kitty book. `bias` is
  // the session learner's running correction (see createLearner).
  function bestPlan(hand, bias) {
    let best = null;
    for (const trump of ['S', 'H', 'D', 'C']) {
      for (const direction of ['uptown', 'downtown']) {
        const est = evalTrump(hand, trump, direction);
        if (!best || est > best.est)
          best = { type: direction, trump, direction, est };
      }
    }
    for (const direction of ['uptown', 'downtown']) {
      const est = evalNoTrump(hand, direction) - 0.2; // NT is riskier: no ruffs
      if (est > best.est) best = { type: 'notrump', trump: null, direction, est };
    }
    // Own tricks improve after ditching 6 of 18 cards; partner ~2; kitty book 1.
    best.teamBooks = best.est * 1.15 + 4.2 + (bias || 0);
    return best;
  }

  // ---- session learning -----------------------------------------------------
  // Honest, measurable self-tuning — no neural nets, no training loop. The
  // static heuristics are already well-tuned for standard play, so the learner
  // is built to *stay out of the way* when results are healthy and only correct
  // when the table's outcomes actually drift:
  //  1. Bid calibration — a dead-zone controller on an EWMA of the make-rate.
  //     Inside a healthy band it decays back to neutral (bias → 0), so it never
  //     degrades normal play; outside it, it pulls the AI's aggression back into
  //     line (e.g. after a mistuned rule set or a lopsided run).
  //  2. Per-seat opponent model — observational: each player's average bid and
  //     over/under-shoot, surfaced to the UI as the table's "read" on you.

  // Wide band + slow EWMA: natural make-rate variance stays inside the band, so
  // bidBias holds at 0 during healthy play. (With 4 as the lowest bid, bots make
  // ~65% of the contracts they choose — forced dealer bids aren't counted; the
  // band straddles that, and its top sits well above, so a good run doesn't goad
  // them into overbidding.) Only a sustained drift (a rule set
  // the static tuning doesn't fit) pushes the EWMA out far enough to react.
  const HEALTHY_LO = 0.48, HEALTHY_HI = 0.97;

  function seatModel() { return { declares: 0, avgBid: 0, surplus: 0, madeRate: 0.6 }; }

  function createLearner(opts) {
    opts = opts || {};
    return {
      hands: 0,
      alpha: opts.alpha != null ? opts.alpha : 0.07, // EWMA responsiveness (slow)
      madeEWMA: opts.madeEWMA != null ? opts.madeEWMA : 0.75,
      bidBias: opts.bidBias || 0,
      seats: [seatModel(), seatModel(), seatModel(), seatModel()],
    };
  }

  // Fold one finished hand into the learner. `calibrate` should be false for a
  // human declarer, so the AI tunes itself off its own results, not the human's.
  function observeHand(learner, info) {
    if (!learner) return learner;
    learner.hands++;
    const { declarerSeat, amount, needed, bidTeamBooks, made, calibrate } = info;
    if (calibrate !== false) {
      learner.madeEWMA += learner.alpha * ((made ? 1 : 0) - learner.madeEWMA);
      if (learner.madeEWMA > HEALTHY_HI)
        learner.bidBias = Math.min(1.8, learner.bidBias + 0.10); // winning too easily → bid up
      else if (learner.madeEWMA < HEALTHY_LO)
        learner.bidBias = Math.max(-1.8, learner.bidBias - 0.14); // getting set → pull back
      else
        learner.bidBias *= 0.90; // calm water → drift back to the tuned baseline
    }
    if (declarerSeat != null) {
      const m = learner.seats[declarerSeat];
      const n = ++m.declares;
      m.avgBid += (amount - m.avgBid) / n;
      m.surplus += ((bidTeamBooks - needed) - m.surplus) / n; // +underbid / −overreach
      m.madeRate += ((made ? 1 : 0) - m.madeRate) / n;
    }
    return learner;
  }

  // ---- bidding --------------------------------------------------------------

  // Returns {pass:true} or {amount, type} plus a private plan for later.
  // `learner` (optional) is a session model from createLearner; `seat` is the
  // bidder's seat, used only for opponent-aware contesting.
  function chooseBid(hand, currentHigh, rules, mustBid, rng, learner, seat) {
    rng = rng || Math.random;
    void seat;
    // Easy computers misjudge their hands more (wider noise, a touch timid).
    const easy = rules && rules.aiLevel === 'easy';
    const sharpBid = rules && rules.aiLevel === 'sharp';
    const plan = bestPlan(hand, (learner ? learner.bidBias : 0) + (easy ? -0.4 : 0) + (sharpBid ? SHARP_BID_BIAS : 0));
    const noise = (rng() - 0.5) * (easy ? 2.4 : 0.8);
    let maxAmount = Math.floor(plan.teamBooks + noise) - 6;
    maxAmount = Math.min(7, maxAmount);

    // Minimum bid that beats the table. Our type matters: no-trump can match
    // the current number; uptown/downtown must exceed it.
    // The bid itself is just the number (or the number + No-Trump); trump and
    // direction get named after the kitty (see chooseDeclare).
    const type = Engine.bidKind(plan.type);
    const cur = Engine.bidValue(currentHigh);
    let amount = rules.minBid;
    while (
      amount <= 7 &&
      !Engine.isLegalBid({ amount, type }, currentHigh, rules)
    ) amount++;

    if (amount <= 7 && amount <= maxAmount)
      return { bid: { amount, type }, plan };

    if (mustBid) {
      // Dealer stuck by three passes: bid the floor with the best plan.
      let a = rules.minBid;
      while (!Engine.isLegalBid({ amount: a, type }, currentHigh, rules)) a++;
      return { bid: { amount: Math.min(a, 7), type }, plan };
    }
    void cur;
    return { bid: { pass: true }, plan };
  }

  // ---- naming trump ---------------------------------------------------------

  // After winning the bid and picking up the kitty (all 18 cards in hand): a
  // plain bid names the best trump suit AND direction; a No-Trump bid picks
  // the better direction.
  function chooseDeclare(hand, bidType) {
    if (bidType === 'notrump') {
      return { trump: null, direction: evalNoTrump(hand, 'uptown') >= evalNoTrump(hand, 'downtown') ? 'uptown' : 'downtown' };
    }
    let best = null;
    for (const trump of ['S', 'H', 'D', 'C'])
      for (const direction of ['uptown', 'downtown']) {
        const est = evalTrump(hand, trump, direction);
        if (!best || est > best.est) best = { trump, direction, est };
      }
    return { trump: best.trump, direction: best.direction };
  }

  // ---- kitty discard --------------------------------------------------------

  // From 18 cards keep the best 12 for the contract; return the 6 discards.
  function chooseDiscards(hand, contract, level) {
    // Sharp bidders bury short side suits to make voids they can trump into.
    if (level === 'sharp' && contract.type !== 'notrump') return buryForVoids(hand, contract);
    const keepValue = (c) => {
      if (c.joker) return contract.type === 'notrump' ? -1 : 2000;
      const dir = contract.type === 'notrump' ? contract.direction : contract.type;
      const p = Engine.rankPower(c.rank, dir);
      if (contract.type !== 'notrump' && c.suit === contract.trump) return 1000 + p;
      return p;
    };
    // Keep 12; bury the rest (6 with jokers in the deck, 4 without).
    return hand.slice().sort((a, b) => keepValue(a) - keepValue(b)).slice(0, Math.max(0, hand.length - 12));
  }

  // Trump contracts: bury whole short side suits (keeping aces/bosses) so the
  // bidder can trump in early, then the weakest of what's left.
  function buryForVoids(hand, contract) {
    const need = Math.max(0, hand.length - 12);
    const dir = contract.type;
    const isTrump = (c) => c.joker || c.suit === contract.trump;
    const top = (c) => Engine.rankPower(c.rank, dir) >= Engine.rankPower(dir === 'downtown' ? 2 : 13, dir); // A,K (up) / A,2 (down)
    const out = [];
    const side = ['S', 'H', 'D', 'C'].filter((s) => s !== contract.trump)
      .map((s) => hand.filter((c) => c.suit === s && !c.joker))
      .filter((cs) => cs.length && !cs.some(top))
      .sort((a, b) => a.length - b.length);
    for (const cs of side) if (out.length + cs.length <= need) out.push(...cs);
    const rest = hand.filter((c) => !out.includes(c) && !isTrump(c))
      .sort((a, b) => Engine.rankPower(a.rank, dir) - Engine.rankPower(b.rank, dir));
    while (out.length < need && rest.length) out.push(rest.shift());
    const tr = hand.filter((c) => !out.includes(c) && isTrump(c)).sort((a, b) => (a.joker ? 1000 : Engine.rankPower(a.rank, dir)) - (b.joker ? 1000 : Engine.rankPower(b.rank, dir)));
    while (out.length < need && tr.length) out.push(tr.shift());
    return out;
  }

  // ---- trick play -----------------------------------------------------------

  function currentWinner(trick, contract) {
    if (!trick.length) return null;
    return Engine.trickWinner(trick, contract);
  }

  // memory = Set of card ids already played this hand (shared, updated by app).
  // Returns the card to play. `seat` is this AI's seat; partner = (seat+2)%4.
  // `level` (optional): 'easy' plays a loose card about a third of the time;
  // 'sharp' draws trump (holding 4+ trumps while opponents may still have
  // some, it leads its top trump) and won't overtake a partner who already
  // holds the best card left. With its bolder bidding and void-burying, sharp
  // is worth ~+0.6 pt/hand over 'regular' in a paired simulation
  // (tests/levels.js). Second-hand-low and void-building discards in play
  // measured negative, and drawing trump with 3 or 5+ was worse than 4.
  function choosePlay(hand, trick, contract, seat, memory, level, rng) {
    const legal = Engine.legalPlays(hand, trick, contract);
    if (legal.length === 1) return legal[0];
    rng = rng || Math.random;
    if (level === 'easy' && rng() < 0.35) return legal[Math.floor(rng() * legal.length)];
    const sharp = level === 'sharp';
    const dir = contract.type === 'notrump' ? contract.direction : contract.type;
    const power = (c) => Engine.cardPower(c, contract, Engine.trickLedSuit(trick, contract) || Engine.effectiveSuit(c, contract));
    const inSuitPower = (c) => c.joker ? (contract.type === 'notrump' ? 0 : (c.joker === 'big' ? 1000 : 999)) : Engine.rankPower(c.rank, dir);

    // Is `card` the strongest still-unseen card of its suit? (boss card)
    const isBoss = (card) => {
      if (card.joker) return contract.type !== 'notrump';
      for (let r = 2; r <= 14; r++) {
        if (r === card.rank) continue;
        if (Engine.rankPower(r, dir) > Engine.rankPower(card.rank, dir) &&
            !memory.has(card.suit + r)) return false;
      }
      if (contract.type !== 'notrump' && card.suit === contract.trump)
        return !(!memory.has('JB') || !memory.has('JL'));
      return true;
    };

    if (sharp && trick.length === 0 && contract.type !== 'notrump') {
      const tr = legal.filter((c) => c.joker || c.suit === contract.trump);
      let out = 15 - tr.length; // 13 trumps + 2 jokers not in my hand (an overcount with no jokers — harmless)
      for (const id of memory) if (id[0] === 'J' || id[0] === contract.trump) out--;
      if (tr.length >= 4 && out > 0) {
        const pw = (c) => (c.joker ? (c.joker === 'big' ? 1000 : 999) : Engine.rankPower(c.rank, dir));
        return tr.sort((a, b) => pw(b) - pw(a))[0];
      }
    }
    if (trick.length === 0) {
      // Leading. Prefer a boss card; declarer-side leads trumps to pull them.
      const bosses = legal.filter(isBoss);
      if (bosses.length) {
        const trumpBoss = bosses.find((c) => contract.type !== 'notrump' &&
          (c.joker || c.suit === contract.trump));
        return trumpBoss || bosses.sort((a, b) => inSuitPower(b) - inSuitPower(a))[0];
      }
      // No boss: lead low from the longest side suit toward partner.
      const suits = {};
      for (const c of legal) {
        const s = Engine.effectiveSuit(c, contract) || 'J';
        (suits[s] = suits[s] || []).push(c);
      }
      let bestSuit = null;
      for (const s of Object.keys(suits)) {
        if (contract.type !== 'notrump' && s === contract.trump) continue;
        if (!bestSuit || suits[s].length > suits[bestSuit].length) bestSuit = s;
      }
      const pool = bestSuit ? suits[bestSuit] : legal;
      return pool.sort((a, b) => inSuitPower(a) - inSuitPower(b))[0];
    }

    const winnerSeat = currentWinner(trick, contract);
    const partnerWinning = winnerSeat === (seat + 2) % 4;
    const lastToPlay = trick.length === 3;
    const winnerPower = Math.max(...trick.map((p) =>
      Engine.cardPower(p.card, contract, Engine.trickLedSuit(trick, contract))));
    const led = Engine.trickLedSuit(trick, contract);
    const beats = legal.filter((c) => Engine.cardPower(c, contract, led) > winnerPower);

    if (partnerWinning) {
      // Partner has it: only overtake if partner's card is weak and we are last.
      const pc = trick.find((p) => p.player === (seat + 2) % 4);
      // Sharp: partner holds the best card left in the suit — don't waste a high one.
      if (sharp && pc && winnerPower < 500 && isBoss(pc.card))
        return legal.sort((a, b) => power(a) - power(b))[0];
      if (lastToPlay || winnerPower >= 500 || (led && winnerPower >= Engine.rankPower(dir === 'downtown' ? 3 : 12, dir)))
        return legal.sort((a, b) => power(a) - power(b))[0];
    }
    if (beats.length) {
      // Win as cheaply as possible.
      return beats.sort((a, b) => power(a) - power(b))[0];
    }
    // Can't win: throw the least valuable card (in NT, jokers first).
    return legal.sort((a, b) => {
      const va = a.joker && contract.type === 'notrump' ? -1 : inSuitPower(a);
      const vb = b.joker && contract.type === 'notrump' ? -1 : inSuitPower(b);
      return va - vb;
    })[0];
  }

  return {
    bestPlan, evalTrump, evalNoTrump, chooseBid, chooseDeclare, chooseDiscards, choosePlay,
    createLearner, observeHand,
  };
});
