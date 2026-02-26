/**
 * Taipan! — Main Game Engine & State Machine
 */

'use strict';

const Game = {
  state: null,

  // ─── State Factory ──────────────────────────────────────

  newState(firmName, startCash) {
    const guns = startCash === 0 ? 5 : 0;
    const cash = startCash === 0 ? 0 : 400;
    const debt = startCash === 0 ? 0 : 5000;
    const capacity = INITIAL_CAPACITY;
    const hold = capacity - (guns * 10);

    return {
      version: 1,
      phase: 'PORT_ARRIVE',
      firmName: firmName || 'Doofus',
      year: START_YEAR,
      month: 0,
      monthsElapsed: 0,
      port: HK,
      capacity: capacity,
      hold: hold,
      guns: guns,
      damage: 0,
      cargo: [0, 0, 0, 0],
      warehouse: [0, 0, 0, 0],
      cash: cash,
      bank: 0,
      debt: debt,
      prices: calcAllPrices(HK),
      ec: 20,   // enemy health base
      ed: 1.0,  // enemy damage coefficient
      li: false, // Li Yuen protection
      liCountdown: 0,
      bp: 7,     // base pirate probability denominator
      bailoutCount: 0,
      wuWarned: false,
      battle: null,
      pendingEvents: []
    };
  },

  // ─── Calculated Properties ──────────────────────────────

  netWorth() {
    return this.state.cash + this.state.bank - this.state.debt;
  },

  totalCargo() {
    return this.state.cargo.reduce((a, b) => a + b, 0);
  },

  totalWarehouse() {
    return this.state.warehouse.reduce((a, b) => a + b, 0);
  },

  recalcHold() {
    const s = this.state;
    s.hold = s.capacity - (s.guns * 10) - this.totalCargo();
    // hold can be negative (overburdened) — travel is blocked until resolved
  },

  // ─── Init & Entry Points ─────────────────────────────────

  init() {
    this.bindTitleScreen();
  },

  bindTitleScreen() {
    document.getElementById('btn-new-game').addEventListener('click', () => {
      UI.show('screen-setup-name');
      document.getElementById('input-firm-name').focus();
    });

    document.getElementById('btn-continue').addEventListener('click', () => {
      const saved = Storage.load();
      if (saved) {
        this.state = saved;
        this.enterPhase(this.state.phase);
      }
    });

    // Toggle continue button visibility
    UI.toggle('btn-continue', Storage.exists());

    // Setup name screen
    document.getElementById('btn-name-confirm').addEventListener('click', () => {
      this.confirmName();
    });
    document.getElementById('input-firm-name').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.confirmName();
    });

    // Setup choice screen
    document.getElementById('btn-cash').addEventListener('click', () => {
      this.state = this.newState(this._firmName, 400);
      this.enterPhase('PORT_ARRIVE');
    });
    document.getElementById('btn-guns').addEventListener('click', () => {
      this.state = this.newState(this._firmName, 0);
      this.enterPhase('PORT_ARRIVE');
    });

    // Port action buttons
    document.getElementById('btn-buy').addEventListener('click', () => this.startBuy());
    document.getElementById('btn-sell').addEventListener('click', () => this.startSell());
    document.getElementById('btn-travel').addEventListener('click', () => this.startTravel());
    document.getElementById('btn-bank').addEventListener('click', () => this.startBank());
    document.getElementById('btn-warehouse').addEventListener('click', () => this.startWarehouse());
    document.getElementById('btn-wu').addEventListener('click', () => this.startWu());
    document.getElementById('btn-retire').addEventListener('click', () => this.tryRetire());

    // Combat buttons
    document.getElementById('btn-fight').addEventListener('click', () => this.combatFight());
    document.getElementById('btn-run').addEventListener('click', () => this.combatRun());
    document.getElementById('btn-throw').addEventListener('click', () => this.combatThrow());
    document.getElementById('btn-enemy-turn').addEventListener('click', () => this.combatEnemyTurn());
    document.getElementById('btn-combat-done').addEventListener('click', () => this.combatFinish());
    document.getElementById('btn-combat-gameover').addEventListener('click', () => this.gameOver(false));

    // Game over
    document.getElementById('btn-new-after-end').addEventListener('click', () => {
      Storage.delete();
      location.reload();
    });

    // Show title
    UI.show('screen-title');
  },

  confirmName() {
    const name = document.getElementById('input-firm-name').value.trim();
    this._firmName = name || 'Doofus';
    UI.text('setup-firm-display', this._firmName);
    UI.show('screen-setup-choice');
  },

  // ─── Phase Router ────────────────────────────────────────

  enterPhase(phase) {
    this.state.phase = phase;
    Storage.save(this.state);

    switch (phase) {
      case 'PORT_ARRIVE':    this.phasePortArrive(); break;
      case 'PORT_ARRIVE_NO_TIME': this.phasePortArriveNoTime(); break;
      case 'PROCESS_EVENTS': this.phaseProcessEvents(); break;
      case 'PORT_ACTIONS':   this.phasePortActions(); break;
      case 'COMBAT':         this.phaseCombat(); break;
      case 'SAILING':        this.phaseSailing(); break;
      case 'GAME_OVER':      this.gameOver(false); break;
      default:
        console.error('Unknown phase:', phase);
        this.phasePortActions();
    }
  },

  // ─── Port Arrival ────────────────────────────────────────

  phasePortArrive() {
    const s = this.state;

    // Apply monthly interest
    s.debt = Math.floor(s.debt * DEBT_INTEREST);
    s.bank = Math.floor(s.bank * BANK_INTEREST);

    // Advance time
    s.month++;
    s.monthsElapsed++;
    if (s.month >= 12) {
      s.month = 0;
      s.year++;
      // Scale enemies each year
      s.ec += 10;
      s.ed += 0.5;
    }

    // Li Yuen countdown
    if (s.li && s.liCountdown > 0) {
      s.liCountdown--;
      if (s.liCountdown <= 0) {
        s.li = false;
      }
    }

    // Recalculate prices
    s.prices = calcAllPrices(s.port);

    // Generate random events
    s.pendingEvents = [];
    this.generateEvents();

    this.enterPhase('PROCESS_EVENTS');
  },

  /**
   * Arrival after combat/storm — skip time advancement and interest.
   * Prices already set during initial departure; just process events.
   */
  phasePortArriveNoTime() {
    const s = this.state;
    s.prices = calcAllPrices(s.port);
    s.pendingEvents = [];
    this.generateEvents();
    this.enterPhase('PROCESS_EVENTS');
  },

  // ─── Event Generation ────────────────────────────────────

  generateEvents() {
    const s = this.state;

    // HK-only events
    if (s.port === HK) {
      // Li Yuen extortion
      if (!s.li && rand() < 0.25) {
        s.pendingEvents.push({ type: 'LI_YUEN_EXTORT' });
      }

      // McHenry offers repairs
      if (s.damage > 0 && rand() < 0.3) {
        s.pendingEvents.push({ type: 'MCHENRY' });
      }

      // Wu warning (once only)
      if (!s.wuWarned && s.debt > 10000 && rand() < 0.5) {
        s.pendingEvents.push({ type: 'WU_WARNING' });
        s.wuWarned = true;
      }
    }

    // New ship offer
    if (rand() < 0.25) {
      const increase = randInt(10, 50);
      const cost = increase * randInt(100, 300);
      if (cost <= s.cash) {
        s.pendingEvents.push({ type: 'NEW_SHIP', increase, cost });
      }
    }

    // New gun offer
    if (rand() < 0.25 && s.hold >= 10) {
      const cost = randInt(500, 2000);
      if (cost <= s.cash) {
        s.pendingEvents.push({ type: 'NEW_GUN', cost });
      }
    }

    // Opium seizure (not in HK)
    if (s.port !== HK && s.cargo[0] > 0 && rand() < 0.055) {
      s.pendingEvents.push({ type: 'OPIUM_SEIZED' });
    }

    // Warehouse theft
    if (this.totalWarehouse() > 0 && rand() < 0.02) {
      s.pendingEvents.push({ type: 'WH_THEFT' });
    }

    // Robbery
    if (s.cash > 25000 && rand() < 0.05) {
      s.pendingEvents.push({ type: 'ROBBERY' });
    }

    // Price spike or crash
    if (rand() < 0.11) {
      const good = randInt(0, 3);
      const spike = rand() < 0.5;
      s.pendingEvents.push({ type: 'PRICE_EVENT', good, spike });
    }
  },

  // ─── Event Processing ────────────────────────────────────

  phaseProcessEvents() {
    const s = this.state;

    if (s.pendingEvents.length === 0) {
      // Wu bailout check
      if (s.cash <= 0 && this.totalCargo() === 0 && s.bank <= 0) {
        this.wuBailout();
        return;
      }
      this.enterPhase('PORT_ACTIONS');
      return;
    }

    const event = s.pendingEvents.shift();
    this.processEvent(event);
  },

  processEvent(event) {
    const s = this.state;

    switch (event.type) {
      case 'LI_YUEN_EXTORT': {
        const cost = Math.floor(s.cash * 0.1) + randInt(100, 500);
        UI.showEvent(
          `Li Yuen asks for $${formatNum(cost)} in protection money. Pay?`,
          [{ label: 'Pay', value: 'pay' }, { label: 'Refuse', value: 'refuse' }],
          (choice) => {
            if (choice === 'pay' && s.cash >= cost) {
              s.cash -= cost;
              s.li = true;
              s.liCountdown = 3;
              UI.showMessage('Li Yuen will protect you for 3 months.', () => {
                this.enterPhase('PROCESS_EVENTS');
              });
            } else if (choice === 'pay') {
              UI.showMessage("You can't afford it!", () => {
                this.enterPhase('PROCESS_EVENTS');
              });
            } else {
              UI.showMessage('Li Yuen is not pleased.', () => {
                this.enterPhase('PROCESS_EVENTS');
              });
            }
          }
        );
        break;
      }

      case 'MCHENRY': {
        const repairCost = Math.floor(s.damage * randInt(2, 5));
        UI.showEvent(
          `McHenry offers to repair your ship for $${formatNum(repairCost)}. (Damage: ${Math.floor((s.damage/s.capacity)*100)}%)`,
          [{ label: 'Repair', value: 'yes' }, { label: 'Decline', value: 'no' }],
          (choice) => {
            if (choice === 'yes' && s.cash >= repairCost) {
              s.cash -= repairCost;
              s.damage = 0;
              UI.showMessage('Ship repaired!', () => this.enterPhase('PROCESS_EVENTS'));
            } else if (choice === 'yes') {
              UI.showMessage("You can't afford repairs!", () => this.enterPhase('PROCESS_EVENTS'));
            } else {
              this.enterPhase('PROCESS_EVENTS');
            }
          }
        );
        break;
      }

      case 'WU_WARNING':
        UI.showMessage(
          "Elder Brother Wu warns: pay your debts soon or face consequences!",
          () => this.enterPhase('PROCESS_EVENTS')
        );
        break;

      case 'NEW_SHIP':
        UI.showEvent(
          `A merchant offers to upgrade your ship (+${event.increase} capacity) for $${formatNum(event.cost)}.`,
          [{ label: 'Buy', value: 'yes' }, { label: 'Decline', value: 'no' }],
          (choice) => {
            if (choice === 'yes') {
              s.cash -= event.cost;
              s.capacity += event.increase;
              this.recalcHold();
              UI.showMessage(`Ship upgraded! Capacity: ${s.capacity}`, () => this.enterPhase('PROCESS_EVENTS'));
            } else {
              this.enterPhase('PROCESS_EVENTS');
            }
          }
        );
        break;

      case 'NEW_GUN':
        UI.showEvent(
          `A merchant offers a cannon for $${formatNum(event.cost)}.`,
          [{ label: 'Buy', value: 'yes' }, { label: 'Decline', value: 'no' }],
          (choice) => {
            if (choice === 'yes') {
              s.cash -= event.cost;
              s.guns++;
              this.recalcHold();
              UI.showMessage(`Bought a gun! Guns: ${s.guns}`, () => this.enterPhase('PROCESS_EVENTS'));
            } else {
              this.enterPhase('PROCESS_EVENTS');
            }
          }
        );
        break;

      case 'OPIUM_SEIZED': {
        const seized = s.cargo[0];
        s.cargo[0] = 0;
        this.recalcHold();
        const fine = randInt(100, 1000);
        s.cash = Math.max(0, s.cash - fine);
        UI.showMessage(
          `The authorities seized ${seized} units of opium and fined you $${formatNum(fine)}!`,
          () => this.enterPhase('PROCESS_EVENTS')
        );
        break;
      }

      case 'WH_THEFT': {
        const goodIdx = randInt(0, 3);
        if (s.warehouse[goodIdx] > 0) {
          const stolen = Math.floor(s.warehouse[goodIdx] * rand() * 0.5) + 1;
          s.warehouse[goodIdx] = Math.max(0, s.warehouse[goodIdx] - stolen);
          UI.showMessage(
            `Thieves stole ${stolen} ${GOODS[goodIdx]} from your warehouse!`,
            () => this.enterPhase('PROCESS_EVENTS')
          );
        } else {
          this.enterPhase('PROCESS_EVENTS');
        }
        break;
      }

      case 'ROBBERY': {
        const stolen = Math.floor(s.cash * rand() * 0.3) + randInt(100, 500);
        s.cash = Math.max(0, s.cash - stolen);
        UI.showMessage(
          `Robbers stole $${formatNum(stolen)} from you!`,
          () => this.enterPhase('PROCESS_EVENTS')
        );
        break;
      }

      case 'PRICE_EVENT': {
        const goodName = GOODS[event.good];
        if (event.spike) {
          s.prices[event.good] = Math.floor(s.prices[event.good] * randInt(3, 8));
          UI.showMessage(`${goodName} prices have skyrocketed!`, () => this.enterPhase('PROCESS_EVENTS'));
        } else {
          s.prices[event.good] = Math.max(1, Math.floor(s.prices[event.good] / randInt(2, 5)));
          UI.showMessage(`${goodName} prices have crashed!`, () => this.enterPhase('PROCESS_EVENTS'));
        }
        break;
      }

      default:
        this.enterPhase('PROCESS_EVENTS');
    }
  },

  wuBailout() {
    const s = this.state;
    s.bailoutCount++;
    const loan = randInt(500, 2000);
    s.cash += loan;
    s.debt += loan * 2;
    UI.showMessage(
      `Elder Brother Wu takes pity and lends you $${formatNum(loan)}. But you owe $${formatNum(loan * 2)}.`,
      () => this.enterPhase('PORT_ACTIONS')
    );
  },

  // ─── Port Actions ────────────────────────────────────────

  phasePortActions() {
    const s = this.state;
    this.recalcHold();
    UI.renderStatus(s);
    UI.renderPrices(s);

    // HK-only buttons
    const isHK = s.port === HK;
    UI.toggle('btn-bank', isHK);
    UI.toggle('btn-warehouse', isHK);
    UI.toggle('btn-wu', isHK);
    UI.toggle('btn-retire', isHK && this.netWorth() >= RETIRE_MIN);

    // Overburdened state — show warning, swap travel button
    const overburdened = s.hold < 0;
    UI.toggle('overburdened-warning', overburdened);
    UI.toggle('btn-travel', !overburdened);
    UI.toggle('btn-travel-blocked', overburdened);

    UI.show('screen-port');
  },

  // ─── Buy ─────────────────────────────────────────────────

  startBuy() {
    UI.renderGoodButtons('buy-goods', (goodIdx) => {
      const s = this.state;
      const price = s.prices[goodIdx];
      const maxAfford = price > 0 ? Math.floor(s.cash / price) : 0;
      const maxBuy = s.port === HK ? maxAfford : Math.min(maxAfford, Math.max(0, s.hold));

      UI.showAmountInput(
        `Buy ${GOODS[goodIdx]} @ $${formatNum(price)} (Hold: ${s.hold})`,
        maxBuy,
        (amount) => {
          if (amount > 0) {
            s.cash -= amount * price;
            s.cargo[goodIdx] += amount;
            this.recalcHold();
          }
          this.enterPhase('PORT_ACTIONS');
        }
      );
    });
    UI.show('screen-buy');
  },

  // ─── Sell ────────────────────────────────────────────────

  startSell() {
    UI.renderGoodButtons('sell-goods', (goodIdx) => {
      const s = this.state;
      const price = s.prices[goodIdx];
      const maxSell = s.cargo[goodIdx];

      UI.showAmountInput(
        `Sell ${GOODS[goodIdx]} @ $${formatNum(price)} (Have: ${maxSell})`,
        maxSell,
        (amount) => {
          if (amount > 0) {
            s.cash += amount * price;
            s.cargo[goodIdx] -= amount;
            this.recalcHold();
          }
          this.enterPhase('PORT_ACTIONS');
        }
      );
    });
    UI.show('screen-sell');
  },

  // ─── Bank ────────────────────────────────────────────────

  startBank() {
    UI.showEvent(
      `Bank — Cash: $${formatNum(this.state.cash)} | In Bank: $${formatNum(this.state.bank)}`,
      [
        { label: 'Deposit', value: 'deposit' },
        { label: 'Withdraw', value: 'withdraw' },
        { label: 'Back', value: 'back' }
      ],
      (choice) => {
        if (choice === 'deposit') {
          UI.showAmountInput(`Deposit (Cash: $${formatNum(this.state.cash)})`, this.state.cash, (amt) => {
            this.state.cash -= amt;
            this.state.bank += amt;
            this.enterPhase('PORT_ACTIONS');
          });
        } else if (choice === 'withdraw') {
          UI.showAmountInput(`Withdraw (Bank: $${formatNum(this.state.bank)})`, this.state.bank, (amt) => {
            this.state.bank -= amt;
            this.state.cash += amt;
            this.enterPhase('PORT_ACTIONS');
          });
        } else {
          this.enterPhase('PORT_ACTIONS');
        }
      }
    );
  },

  // ─── Warehouse ───────────────────────────────────────────

  startWarehouse() {
    UI.renderWarehouse(this.state);
    UI.renderGoodButtons('wh-to-ship-goods', (goodIdx) => {
      const max = this.state.warehouse[goodIdx];
      // No hold limit — player can overburden to sell at HK prices
      UI.showAmountInput(
        `Take ${GOODS[goodIdx]} from warehouse (Have: ${max}, Hold: ${this.state.hold})`,
        max,
        (amt) => {
          if (amt > 0) {
            this.state.warehouse[goodIdx] -= amt;
            this.state.cargo[goodIdx] += amt;
            this.recalcHold();
          }
          this.startWarehouse();
        }
      );
    });
    UI.renderGoodButtons('wh-to-wh-goods', (goodIdx) => {
      const max = this.state.cargo[goodIdx];
      const whSpace = WAREHOUSE_MAX - this.totalWarehouse();
      UI.showAmountInput(
        `Store ${GOODS[goodIdx]} in warehouse (Cargo: ${max}, Space: ${whSpace})`,
        Math.min(max, whSpace),
        (amt) => {
          if (amt > 0) {
            this.state.cargo[goodIdx] -= amt;
            this.state.warehouse[goodIdx] += amt;
            this.recalcHold();
          }
          this.startWarehouse();
        }
      );
    });

    document.getElementById('btn-wh-back').onclick = () => this.enterPhase('PORT_ACTIONS');
    UI.show('screen-warehouse');
  },

  // ─── Elder Brother Wu ───────────────────────────────────

  startWu() {
    UI.showEvent(
      `Elder Brother Wu — Debt: $${formatNum(this.state.debt)} | Cash: $${formatNum(this.state.cash)}`,
      [
        { label: 'Borrow', value: 'borrow' },
        { label: 'Repay', value: 'repay' },
        { label: 'Back', value: 'back' }
      ],
      (choice) => {
        if (choice === 'borrow') {
          const maxBorrow = Math.max(0, Math.floor(this.netWorth() * 2));
          UI.showAmountInput(`Borrow (Max: $${formatNum(maxBorrow)})`, maxBorrow, (amt) => {
            this.state.cash += amt;
            this.state.debt += amt;
            this.enterPhase('PORT_ACTIONS');
          });
        } else if (choice === 'repay') {
          const maxRepay = Math.min(this.state.cash, this.state.debt);
          UI.showAmountInput(`Repay debt (Owe: $${formatNum(this.state.debt)})`, maxRepay, (amt) => {
            this.state.cash -= amt;
            this.state.debt -= amt;
            this.enterPhase('PORT_ACTIONS');
          });
        } else {
          this.enterPhase('PORT_ACTIONS');
        }
      }
    );
  },

  // ─── Travel ──────────────────────────────────────────────

  startTravel() {
    if (this.state.hold < 0) {
      UI.showMessage('Your ship is overburdened! Store cargo in the warehouse or sell goods first.',
        () => this.enterPhase('PORT_ACTIONS'));
      return;
    }
    UI.renderTravelButtons(this.state.port, (destPort) => {
      this.state._destPort = destPort;
      this.enterPhase('SAILING');
    });
    UI.show('screen-travel');
  },

  // ─── Sailing ─────────────────────────────────────────────

  phaseSailing() {
    const s = this.state;
    const dest = s._destPort;

    // If resuming from a save during sailing, skip animation and go to destination
    if (s._sailingResumed) {
      delete s._sailingResumed;
      s.port = dest;
      delete s._destPort;
      this.enterPhase('PORT_ARRIVE');
      return;
    }
    // Mark as resumed so a reload during the animation won't re-roll
    s._sailingResumed = true;
    Storage.save(this.state);

    UI.text('sailing-from', PORTS[s.port]);
    UI.text('sailing-to', PORTS[dest]);
    UI.show('screen-sailing');

    // Check for pirate encounter
    const pirateChance = 1 / s.bp;
    const liYuenChance = 1 / (4 + 8 * (s.li ? 1 : 0));

    setTimeout(() => {
      delete s._sailingResumed;

      // Storm check (10%)
      if (rand() < 0.10) {
        this.stormEvent(dest);
        return;
      }

      // Pirate check - generic (Li Yuen protection blocks this)
      if (!s.li && rand() < pirateChance) {
        const numShips = randInt(1, Math.floor(s.monthsElapsed / 4) + 3);
        s.battle = Combat.init(numShips, false, s);
        s.port = dest;
        delete s._destPort;
        this.enterPhase('COMBAT');
        return;
      }

      // Li Yuen pirate check (protection eliminates this)
      if (!s.li && rand() < liYuenChance) {
        const numShips = randInt(3, Math.floor(s.monthsElapsed / 3) + 5);
        s.battle = Combat.init(numShips, true, s);
        s.port = dest;
        delete s._destPort;
        this.enterPhase('COMBAT');
        return;
      }

      // Safe arrival
      s.port = dest;
      delete s._destPort;
      this.enterPhase('PORT_ARRIVE');
    }, 800);
  },

  stormEvent(dest) {
    const s = this.state;
    const stormDmg = randInt(5, 30);
    s.damage += stormDmg;

    if (s.damage >= s.capacity) {
      delete s._destPort;
      UI.showMessage(
        `A storm strikes! Your ship takes ${stormDmg} damage and breaks apart!`,
        () => this.gameOver(false)
      );
      return;
    }

    // Chance of being blown off course
    if (rand() < 0.3) {
      const randomPort = randInt(0, PORTS.length - 1);
      s.port = randomPort;
      delete s._destPort;
      UI.showMessage(
        `A storm strikes! ${stormDmg} damage! You're blown off course to ${PORTS[randomPort]}!`,
        () => this.enterPhase('PORT_ARRIVE')
      );
    } else {
      s.port = dest;
      delete s._destPort;
      UI.showMessage(
        `A storm strikes! Your ship takes ${stormDmg} damage!`,
        () => this.enterPhase('PORT_ARRIVE')
      );
    }
  },

  // ─── Retire ──────────────────────────────────────────────

  tryRetire() {
    if (this.netWorth() >= RETIRE_MIN) {
      this.gameOver(true);
    }
  },

  // ─── Combat ──────────────────────────────────────────────

  phaseCombat() {
    UI.renderCombat(this.state);
    UI.show('screen-combat');
  },

  combatFight() {
    Combat.fight(this.state);
    UI.renderCombat(this.state);
  },

  combatRun() {
    Combat.run(this.state);
    UI.renderCombat(this.state);
  },

  combatThrow() {
    // Let player pick a cargo to throw
    const cargoAvail = this.state.cargo.map((qty, i) => ({ qty, i })).filter(c => c.qty > 0);
    if (cargoAvail.length === 0) {
      this.state.battle.messages = ['No cargo to throw!'];
      UI.renderCombat(this.state);
      return;
    }

    const buttons = cargoAvail.map(c => ({
      label: `${GOODS[c.i]} (${c.qty})`,
      value: c.i
    }));
    buttons.push({ label: 'Cancel', value: -1 });

    UI.showEvent('Throw which cargo?', buttons, (goodIdx) => {
      if (goodIdx >= 0) {
        UI.showAmountInput(
          `Throw ${GOODS[goodIdx]} (Have: ${this.state.cargo[goodIdx]})`,
          this.state.cargo[goodIdx],
          (amt) => {
            if (amt > 0) {
              Combat.throwCargo(this.state, goodIdx, amt);
            }
            UI.renderCombat(this.state);
            UI.show('screen-combat');
          }
        );
      } else {
        UI.show('screen-combat');
      }
    });
  },

  combatEnemyTurn() {
    // Check Li Yuen intervention first
    if (Combat.checkLiYuenIntervention(this.state)) {
      UI.renderCombat(this.state);
      return;
    }

    Combat.enemyTurn(this.state);
    UI.renderCombat(this.state);
  },

  combatFinish() {
    this.state.battle = null;
    this.recalcHold();
    Storage.save(this.state);
    this.enterPhase('PORT_ARRIVE_NO_TIME');
  },

  // ─── Game Over ───────────────────────────────────────────

  gameOver(retired) {
    UI.renderGameOver(this.state, retired);
    Storage.delete();
    UI.show('screen-gameover');
  }
};

// ─── Boot ────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  Game.init();
});
