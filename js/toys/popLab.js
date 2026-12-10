import { sound } from '../audio.js';

const POPIT_PALETTE = [
  ['#fb7185', '#f43f5e', '#9f1239'],
  ['#fb923c', '#f97316', '#9a3412'],
  ['#facc15', '#eab308', '#854d0e'],
  ['#4ade80', '#22c55e', '#166534'],
  ['#38bdf8', '#0ea5e9', '#075985'],
  ['#a78bfa', '#8b5cf6', '#5b21b6'],
];

const LEAF_PALETTE = [
  ['#f59e0b', '#b45309'],
  ['#ea580c', '#9a3412'],
  ['#dc2626', '#7f1d1d'],
  ['#d97706', '#78350f'],
  ['#ca8a04', '#713f12'],
];

export function initPopLab(container, { onFidget }) {
  let material = 'bubble';
  let autoRefill = true;
  let sweeping = false;
  let poppedCount = 0;
  let combo = 0;
  let comboTimer = null;
  const ROWS = 6;
  const COLS = 10;
  const TOTAL = ROWS * COLS;

  container.innerHTML = `
    <div class="toy-header">
      <div class="toy-title-group">
        <h1>Infinite Pop &amp; Crunch Lab</h1>
        <p>Tap or press-and-drag to sweep across the sheet. Switch materials anytime.</p>
      </div>
      <div class="control-bar">
        <div class="pill-group" id="pop-materials">
          <button class="pill-btn active" data-mat="bubble">Bubble Wrap</button>
          <button class="pill-btn" data-mat="popit">Pop-It</button>
          <button class="pill-btn" data-mat="leaf">Autumn Leaves</button>
          <button class="pill-btn" data-mat="ice">Thin Ice</button>
        </div>
        <button class="action-btn toggled" id="pop-autorefill">Auto-Refill: ON</button>
        <button class="action-btn" id="pop-fresh">Fresh Sheet</button>
        <div class="pop-stats-badge" id="pop-counter">0 / ${TOTAL}</div>
      </div>
    </div>

    <div class="pop-stage">
      <div class="pop-board" id="pop-board" data-material="bubble"></div>
    </div>
  `;

  const board = container.querySelector('#pop-board');
  const counterEl = container.querySelector('#pop-counter');
  const autoRefillBtn = container.querySelector('#pop-autorefill');

  function updateCounter() {
    counterEl.textContent = `${poppedCount} / ${TOTAL}`;
  }

  function spawnParticles(x, y, mat) {
    const count = mat === 'leaf' ? 7 : mat === 'ice' ? 8 : 5;
    for (let i = 0; i < count; i++) {
      const p = document.createElement('div');
      p.className = 'pop-particle';
      const size = mat === 'ice' ? 4 + Math.random() * 6 : 5 + Math.random() * 5;
      p.style.width = `${size}px`;
      p.style.height = `${size}px`;
      p.style.left = `${x}px`;
      p.style.top = `${y}px`;

      if (mat === 'bubble') {
        p.style.background = 'rgba(200, 235, 255, 0.75)';
        p.style.borderRadius = '50%';
      } else if (mat === 'popit') {
        p.style.background = 'rgba(255, 255, 255, 0.65)';
        p.style.borderRadius = '50%';
      } else if (mat === 'leaf') {
        const c = LEAF_PALETTE[Math.floor(Math.random() * LEAF_PALETTE.length)][0];
        p.style.background = c;
        p.style.borderRadius = '60% 10% 60% 10%';
      } else {
        p.style.background = 'rgba(186, 230, 253, 0.9)';
        p.style.clipPath = 'polygon(50% 0%, 100% 60%, 20% 100%)';
      }

      document.body.appendChild(p);
      const angle = Math.random() * Math.PI * 2;
      const speed = 28 + Math.random() * 58;
      const dx = Math.cos(angle) * speed;
      const dy = Math.sin(angle) * speed + (mat === 'leaf' || mat === 'ice' ? 28 : 0);

      p.animate(
        [
          { transform: 'translate(-50%, -50%) scale(1) rotate(0deg)', opacity: 1 },
          { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.2) rotate(${Math.random() * 240 - 120}deg)`, opacity: 0 },
        ],
        { duration: 360 + Math.random() * 180, easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' }
      ).onfinish = () => p.remove();
    }
  }

  function buildBoard() {
    board.innerHTML = '';
    board.dataset.material = material;
    poppedCount = 0;
    updateCounter();

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = document.createElement('div');
        cell.className = 'pop-cell';
        cell.dataset.state = 'intact'; // intact | cracked | popped

        if (material === 'popit') {
          const [hi, bg, dark] = POPIT_PALETTE[r % POPIT_PALETTE.length];
          cell.style.setProperty('--cell-hi', hi);
          cell.style.setProperty('--cell-bg', bg);
          cell.style.setProperty('--cell-dark', dark);
        } else if (material === 'leaf') {
          const [hi, bg] = LEAF_PALETTE[(r * 3 + c) % LEAF_PALETTE.length];
          cell.style.setProperty('--cell-hi', hi);
          cell.style.setProperty('--cell-bg', bg);
          cell.style.setProperty('--leaf-rot', `${Math.floor(Math.random() * 50 - 25)}deg`);
        }

        board.appendChild(cell);
      }
    }
  }

  function bumpCombo() {
    combo += 1;
    clearTimeout(comboTimer);
    comboTimer = setTimeout(() => { combo = 0; }, 550);
  }

  function interactCell(cell, isSweep = false) {
    if (!cell || !cell.classList.contains('pop-cell')) return;
    const rect = cell.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;

    if (material === 'popit') {
      // Pop-It can be toggled back and forth!
      if (isSweep && cell.dataset.lastSweepId === String(sweepId)) return;
      cell.dataset.lastSweepId = String(sweepId);

      const isPopped = cell.classList.toggle('popped');
      cell.dataset.state = isPopped ? 'popped' : 'intact';
      poppedCount += isPopped ? 1 : -1;
      bumpCombo();
      sound.playPop('popit', combo, !isPopped);
      spawnParticles(cx, cy, 'popit');
      updateCounter();
      onFidget();
      return;
    }

    if (material === 'ice') {
      if (cell.dataset.state === 'popped') return;
      if (isSweep && cell.dataset.lastSweepId === String(sweepId)) return;
      cell.dataset.lastSweepId = String(sweepId);

      if (cell.dataset.state === 'intact') {
        cell.dataset.state = 'cracked';
        cell.classList.add('cracked');
        bumpCombo();
        sound.playPop('ice', combo, true);
        spawnParticles(cx, cy, 'ice');
        onFidget();
        return;
      }
      // Second tap shatters
      cell.dataset.state = 'popped';
      cell.classList.remove('cracked');
      cell.classList.add('popped');
      poppedCount += 1;
      bumpCombo();
      sound.playPop('ice', combo, false);
      spawnParticles(cx, cy, 'ice');
      updateCounter();
      onFidget();
      checkAutoRefill();
      return;
    }

    // Bubble wrap & Autumn leaves
    if (cell.dataset.state === 'popped') return;
    cell.dataset.state = 'popped';
    cell.classList.add('popped');
    poppedCount += 1;
    bumpCombo();
    sound.playPop(material, combo, false);
    spawnParticles(cx, cy, material);
    updateCounter();
    onFidget();
    checkAutoRefill();
  }

  let refillPending = false;
  function checkAutoRefill() {
    if (!autoRefill || refillPending) return;
    if (poppedCount >= Math.floor(TOTAL * 0.88)) {
      refillPending = true;
      setTimeout(() => {
        buildBoard();
        refillPending = false;
      }, 450);
    }
  }

  let sweepId = 0;

  board.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sweeping = true;
    sweepId += 1;
    const cell = e.target.closest('.pop-cell');
    if (cell) interactCell(cell, true);
  });

  window.addEventListener('pointermove', (e) => {
    if (!sweeping || !container.classList.contains('active')) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const cell = el && el.closest ? el.closest('.pop-cell') : null;
    if (cell && board.contains(cell)) {
      interactCell(cell, true);
    }
  });

  window.addEventListener('pointerup', () => { sweeping = false; });
  window.addEventListener('pointercancel', () => { sweeping = false; });

  // Material switcher
  container.querySelectorAll('#pop-materials .pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#pop-materials .pill-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      material = btn.dataset.mat;
      buildBoard();
      sound.playRotaryDetent(1);
    });
  });

  autoRefillBtn.addEventListener('click', () => {
    autoRefill = !autoRefill;
    autoRefillBtn.classList.toggle('toggled', autoRefill);
    autoRefillBtn.textContent = `Auto-Refill: ${autoRefill ? 'ON' : 'OFF'}`;
    sound.playRotaryDetent(1);
  });

  container.querySelector('#pop-fresh').addEventListener('click', () => {
    buildBoard();
    sound.playHeavyToggle(true);
  });

  buildBoard();

  return { onActivate() {}, onDeactivate() { sweeping = false; } };
}
