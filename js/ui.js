/**
 * Taipan! — UI Rendering & Screen Management
 */

'use strict';

const UI = {
  currentScreen: null,

  /**
   * Show a screen by id, hide all others.
   */
  show(screenId) {
    document.querySelectorAll('.screen').forEach(el => {
      el.classList.remove('active');
    });
    const screen = document.getElementById(screenId);
    if (screen) {
      screen.classList.add('active');
      this.currentScreen = screenId;
      // Focus first input or button
      const focusable = screen.querySelector('input, button');
      if (focusable && focusable.type !== 'hidden') {
        setTimeout(() => focusable.focus(), 50);
      }
    }
  },

  /**
   * Set text content by element id.
   */
  text(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  },

  /**
   * Set inner HTML by element id.
   */
  html(id, value) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = value;
  },

  /**
   * Show/hide an element.
   */
  toggle(id, visible) {
    const el = document.getElementById(id);
    if (el) el.style.display = visible ? '' : 'none';
  },

  /**
   * Render the port status bar (shown on multiple screens).
   */
  renderStatus(state) {
    const month = MONTHS[state.month];
    const dateStr = `${month} ${state.year}`;
    const portName = PORTS[state.port];
    const dmgPct = state.capacity > 0 ? Math.floor((state.damage / state.capacity) * 100) : 0;

    this.text('status-date', dateStr);
    this.text('status-port', portName);
    this.text('status-cash', formatNum(state.cash));
    this.text('status-bank', formatNum(state.bank));
    this.text('status-debt', formatNum(state.debt));
    this.text('status-hold', state.hold);
    const holdEl = document.getElementById('status-hold');
    if (holdEl) holdEl.parentElement.classList.toggle('red', state.hold < 0);
    this.text('status-guns', state.guns);
    this.text('status-damage', `${dmgPct}%`);
    this.text('status-capacity', state.capacity);
    this.text('status-networth', formatNum(state.cash + state.bank - state.debt));
  },

  /**
   * Render the price table on the port screen.
   */
  renderPrices(state) {
    let html = '';
    for (let i = 0; i < 4; i++) {
      html += `<tr>
        <td>${GOODS[i]}</td>
        <td class="num">${formatNum(state.prices[i])}</td>
        <td class="num">${state.cargo[i]}</td>
      </tr>`;
    }
    this.html('price-table-body', html);
  },

  /**
   * Render warehouse contents (HK only).
   */
  renderWarehouse(state) {
    let html = '';
    let total = 0;
    for (let i = 0; i < 4; i++) {
      total += state.warehouse[i];
      html += `<tr>
        <td>${GOODS[i]}</td>
        <td class="num">${state.warehouse[i]}</td>
      </tr>`;
    }
    this.html('wh-table-body', html);
    this.text('wh-total', total);
    this.text('wh-max', WAREHOUSE_MAX);
  },

  /**
   * Render the buy/sell good selection buttons.
   */
  renderGoodButtons(containerId, handler) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    GOODS.forEach((name, i) => {
      const btn = document.createElement('button');
      btn.className = 'btn';
      btn.textContent = name;
      btn.addEventListener('click', () => handler(i));
      container.appendChild(btn);
    });
  },

  /**
   * Render the travel port selection buttons.
   */
  renderTravelButtons(currentPort, handler) {
    const container = document.getElementById('travel-ports');
    if (!container) return;
    container.innerHTML = '';
    PORTS.forEach((name, i) => {
      if (i === currentPort) return;
      const btn = document.createElement('button');
      btn.className = 'btn';
      btn.textContent = name;
      btn.addEventListener('click', () => handler(i));
      container.appendChild(btn);
    });
  },

  /**
   * Render combat screen.
   */
  renderCombat(state) {
    const battle = state.battle;
    if (!battle) return;

    const left = Combat.shipsLeft(battle);
    const type = battle.isLiYuen ? "Li Yuen's" : 'Generic';
    const dmgPct = state.capacity > 0 ? Math.floor((state.damage / state.capacity) * 100) : 0;

    this.text('combat-enemies', `${left} ${type} pirate ship${left !== 1 ? 's' : ''}`);
    this.text('combat-damage', `${dmgPct}%`);
    this.text('combat-guns', state.guns);
    this.html('combat-messages', battle.messages.map(m => `<p>${m}</p>`).join(''));

    // Show/hide action buttons based on turn
    this.toggle('combat-actions', battle.playerTurn && !battle.won && !battle.fled && !battle.lost);
    this.toggle('combat-continue', !battle.playerTurn && !battle.won && !battle.fled && !battle.lost);
    this.toggle('combat-done', battle.won || battle.fled);
    this.toggle('combat-gameover', battle.lost);
  },

  /**
   * Show an event message with optional response buttons.
   */
  showEvent(message, buttons, callback) {
    this.html('event-message', message);
    const container = document.getElementById('event-buttons');
    container.innerHTML = '';
    buttons.forEach(({ label, value }) => {
      const btn = document.createElement('button');
      btn.className = 'btn';
      btn.textContent = label;
      btn.addEventListener('click', () => callback(value));
      container.appendChild(btn);
    });
    this.show('screen-event');
  },

  /**
   * Show a message that auto-continues.
   */
  showMessage(message, callback) {
    this.showEvent(message, [{ label: 'Continue', value: true }], callback);
  },

  /**
   * Show amount input screen for buying/selling/banking.
   */
  showAmountInput(title, maxAmount, callback) {
    this.text('amount-title', title);
    this.text('amount-max', formatNum(maxAmount));
    const input = document.getElementById('amount-value');
    input.value = '0';
    input.max = maxAmount;

    // Remove old listeners by replacing buttons
    const setAmount = (val) => {
      const current = parseInt(input.value) || 0;
      const newVal = Math.min(Math.max(0, val), maxAmount);
      input.value = newVal;
    };

    const addAmount = (delta) => {
      const current = parseInt(input.value) || 0;
      setAmount(current + delta);
    };

    document.getElementById('amt-all').onclick = () => setAmount(maxAmount);
    document.getElementById('amt-half').onclick = () => setAmount(Math.floor(maxAmount / 2));
    document.getElementById('amt-100').onclick = () => addAmount(100);
    document.getElementById('amt-10').onclick = () => addAmount(10);
    document.getElementById('amt-1').onclick = () => addAmount(1);
    document.getElementById('amt-clear').onclick = () => setAmount(0);

    document.getElementById('amt-confirm').onclick = () => {
      const val = parseInt(input.value) || 0;
      callback(Math.min(val, maxAmount));
    };
    document.getElementById('amt-cancel').onclick = () => callback(0);

    this.show('screen-amount');
    input.focus();
    input.select();
  },

  /**
   * Render the game over / retirement screen.
   */
  renderGameOver(state, retired) {
    if (retired) {
      const netWorth = state.cash + state.bank - state.debt;
      const score = Math.floor(netWorth / 100 / state.monthsElapsed);
      let rating = RATINGS[RATINGS.length - 1].title;
      for (const r of RATINGS) {
        if (score >= r.min) {
          rating = r.title;
          break;
        }
      }
      this.html('gameover-message', `
        <h2>You retired!</h2>
        <p>Net Worth: $${formatNum(netWorth)}</p>
        <p>Time: ${state.monthsElapsed} months</p>
        <p>Score: ${formatNum(score)}</p>
        <p>Rating: <strong>${rating}</strong></p>
      `);
    } else {
      this.html('gameover-message', `
        <h2>Your ship was destroyed!</h2>
        <p>You were lost at sea...</p>
        <p>${state.firmName} is no more.</p>
      `);
    }
  }
};
