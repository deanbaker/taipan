/**
 * Taipan! — Sea Battle System
 */

'use strict';

const Combat = {
  /**
   * Initialize a battle. Returns a battle sub-object for state.
   */
  init(numShips, isLiYuen, state) {
    const ships = [];
    for (let i = 0; i < numShips; i++) {
      ships.push(Math.floor(state.ec * (rand() + 0.5)));
    }
    return {
      ships: ships,
      isLiYuen: isLiYuen,
      ok: 0,           // run success accumulator
      booty: 0,
      fled: false,
      won: false,
      lost: false,
      playerTurn: true,
      messages: []
    };
  },

  /**
   * Count remaining (alive) enemy ships.
   */
  shipsLeft(battle) {
    return battle.ships.filter(hp => hp > 0).length;
  },

  /**
   * Player fires guns. Each gun does 10-39 damage to a random living ship.
   */
  fight(state) {
    const battle = state.battle;
    battle.messages = [];

    if (state.guns <= 0) {
      battle.messages.push("We have no guns, Taipan!");
      return;
    }

    let sunk = 0;
    for (let g = 0; g < state.guns; g++) {
      const alive = battle.ships.map((hp, i) => ({ hp, i })).filter(s => s.hp > 0);
      if (alive.length === 0) break;

      const target = alive[randInt(0, alive.length - 1)];
      const dmg = randInt(10, 39);
      battle.ships[target.i] -= dmg;

      if (battle.ships[target.i] <= 0) {
        battle.ships[target.i] = 0;
        sunk++;
        battle.booty += randInt(10, 50) * state.ec;
      }
    }

    if (sunk > 0) {
      battle.messages.push(`Sunk ${sunk} ship${sunk > 1 ? 's' : ''}!`);
    }

    const left = this.shipsLeft(battle);
    if (left === 0) {
      battle.won = true;
      battle.messages.push(`We won! Booty: $${formatNum(battle.booty)}`);
      state.cash += Math.floor(battle.booty);
    } else {
      battle.messages.push(`${left} ship${left > 1 ? 's' : ''} remaining.`);
      battle.playerTurn = false;
    }
  },

  /**
   * Attempt to run away.
   */
  run(state) {
    const battle = state.battle;
    battle.messages = [];
    battle.ok++;

    const escapeChance = battle.ok / (battle.ok + this.shipsLeft(battle));
    if (rand() < escapeChance) {
      battle.fled = true;
      battle.messages.push("We escaped!");
    } else {
      battle.messages.push("Can't escape!");
      battle.playerTurn = false;
    }
  },

  /**
   * Throw cargo overboard to improve escape chances.
   */
  throwCargo(state, goodIdx, amount) {
    const battle = state.battle;
    battle.messages = [];

    const actual = Math.min(amount, state.cargo[goodIdx]);
    if (actual <= 0) {
      battle.messages.push("No cargo to throw!");
      return;
    }

    state.cargo[goodIdx] -= actual;
    state.hold += actual;
    battle.ok += Math.floor(actual / 10);
    battle.messages.push(`Threw ${actual} ${GOODS[goodIdx]}.`);
  },

  /**
   * Enemy turn — ships fire at player.
   */
  enemyTurn(state) {
    const battle = state.battle;
    battle.messages = [];

    const left = this.shipsLeft(battle);
    if (left === 0) return;

    let totalDmg = 0;
    const dmgMult = battle.isLiYuen ? state.ed * 2 : state.ed;

    for (let i = 0; i < left; i++) {
      totalDmg += Math.floor(dmgMult * (rand() + 0.5));
    }

    state.damage += totalDmg;
    battle.messages.push(`Hit for ${totalDmg} damage!`);

    // Check for guns knocked out
    if (state.guns > 0 && rand() < 0.1 * left) {
      state.guns--;
      state.hold += 10;
      battle.messages.push("They shot out a gun!");
    }

    if (state.damage >= state.capacity) {
      battle.lost = true;
      battle.messages.push("We're going down, Taipan!");
    } else {
      const pct = Math.floor((state.damage / state.capacity) * 100);
      battle.messages.push(`Ship damage: ${pct}%`);
      battle.playerTurn = true;
    }
  },

  /**
   * Check if Li Yuen intervenes to stop the battle.
   */
  checkLiYuenIntervention(state) {
    if (state.li && !state.battle.isLiYuen && rand() < 0.3) {
      state.battle.messages.push("Li Yuen's pirates come to our rescue!");
      state.battle.won = true;
      return true;
    }
    return false;
  }
};
