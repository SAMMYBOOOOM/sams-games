// Finds forced checkmates exactly, by trying everything. Used to make the daily puzzles.
// It works on the Position of a computer player (computer.js), which already knows the rules.
const TOO_MUCH = new Error("too much work");

// checks: every move of the attacker must give check, as in shogi problems. work limits the effort.
export class Solver {
  constructor(position, { checks = false, work = 2e6 } = {}) { Object.assign(this, { p: position, checks, work }); position.keen = false; }
  spend() { if (--this.work < 0) throw TOO_MUCH; }
  moves() { const list = []; this.p.moves(list, false); return list; }
  // Whether the side to move, the defender, is mated within n more moves of the attacker.
  lost(n) {
    const { p } = this;
    let any = false;
    for (const m of this.moves().sort((a, b) => p.gain(b) - p.gain(a))) {
      this.spend();
      if (!p.make(m)) continue;
      any = true;
      const falls = n > 0 && this.wins(n);
      p.undo();
      if (!falls) return false;
    }
    return any || p.stuck() === -1;
  }
  // Whether the side to move can force mate within n moves. Checks are tried first.
  wins(n) {
    const { p } = this, later = [];
    for (const m of this.moves()) {
      this.spend();
      if (!p.make(m)) continue;
      const check = p.check(), good = check && this.lost(n - 1);
      p.undo();
      if (good) return true;
      if (!check && !this.checks) later.push(m);
    }
    for (const m of later) {
      p.make(m);
      const good = this.lost(n - 1);
      p.undo();
      if (good) return true;
    }
    return false;
  }
  answers(n) { // every move that forces mate within n
    const { p } = this;
    return this.moves().filter((m) => {
      this.spend();
      if (!p.make(m)) return false;
      const good = (!this.checks || p.check()) && this.lost(n - 1);
      p.undo();
      return good;
    });
  }
  shortest(most) { for (let n = 1; n <= most; n++) if (this.wins(n)) return n; return null; }
  // Everything the page needs: for each right move, null if it is mate, or the best defence and what
  // is right after it. The best defence lasts longest, and then leaves the fewest right moves.
  tree(n) {
    const { p } = this, found = {};
    for (const m of this.answers(n)) {
      p.make(m);
      let best = null;
      for (const reply of this.moves()) {
        if (!p.make(reply)) continue;
        const length = this.shortest(n - 1), ways = this.answers(length).length;
        if (!best || length > best.length || (length === best.length && ways < best.ways)) best = { reply, length, ways };
        p.undo();
      }
      if (best) { p.make(best.reply); found[m] = [best.reply, this.tree(best.length)]; p.undo(); } else found[m] = null;
      p.undo();
    }
    return found;
  }
}
export const gaveUp = (e) => e === TOO_MUCH;
