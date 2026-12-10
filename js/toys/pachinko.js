import { sound } from '../audio.js';

const MARBLE_COLORS = ['#ff8c38', '#38d9f5', '#34d399', '#fb7185', '#a78bfa', '#facc15'];

export function initPachinko(container, { onFidget }) {
  container.innerHTML = `
    <div class="toy-header">
      <div class="toy-title-group">
        <h1>Rhythmic Pachinko &amp; Clackers</h1>
        <p>Click to drop or drag to flick marbles. Drag pegs in Move mode to tune the melody.</p>
      </div>
      <div class="control-bar">
        <div class="pill-group" id="pach-tools">
          <button class="pill-btn active" data-tool="drop">Drop / Flick</button>
          <button class="pill-btn" data-tool="move">Move Pegs</button>
          <button class="pill-btn" data-tool="peg">+ Peg</button>
          <button class="pill-btn" data-tool="bumper">+ Bumper</button>
          <button class="pill-btn" data-tool="erase">Erase</button>
        </div>

        <div class="pill-group" id="pach-inst">
          <button class="pill-btn active" data-inst="marimba">Marimba</button>
          <button class="pill-btn" data-inst="glass">Glass</button>
          <button class="pill-btn" data-inst="kalimba">Kalimba</button>
        </div>

        <button class="action-btn" id="pach-autodrop">Auto-Drop: OFF</button>
        <button class="action-btn" id="pach-preset">Next Preset</button>
        <button class="action-btn" id="pach-clear">Clear Balls</button>

        <label class="slider-control">
          <span>Gravity</span>
          <input type="range" id="pach-gravity" min="0" max="0.65" step="0.05" value="0.32" />
        </label>
      </div>
    </div>

    <div class="canvas-stage-wrap">
      <div class="pachinko-canvas-box">
        <canvas id="pach-canvas"></canvas>
        <div class="canvas-hint" id="pach-hint">CLICK TO DROP • DRAG TO SLINGSHOT MARBLES</div>
      </div>
    </div>
  `;

  const canvas = container.querySelector('#pach-canvas');
  const ctx = canvas.getContext('2d');
  const hintEl = container.querySelector('#pach-hint');
  const autoDropBtn = container.querySelector('#pach-autodrop');
  const gravityInput = container.querySelector('#pach-gravity');

  let active = false;
  let rafId = null;
  let width = 920;
  let height = 560;

  let tool = 'drop';
  let instrument = 'marimba';
  let gravity = 0.32;
  let autoDrop = false;
  let autoDropTimer = 0;
  let presetIndex = 0;

  let pegs = [];
  let marbles = [];
  let ripples = [];
  let sparks = [];

  // Interaction state
  let draggingPeg = null;
  let slingshot = null; // { startX, startY, currX, currY }

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(320, rect.width);
    height = Math.max(300, rect.height);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (pegs.length === 0) loadPreset(0);
  }

  function loadPreset(idx) {
    presetIndex = idx % 3;
    pegs = [];
    marbles = [];
    const padX = width * 0.14;
    const usableW = width - padX * 2;

    if (presetIndex === 0) {
      // Classic Plinko staggered grid
      const rows = 6;
      const cols = 8;
      for (let r = 0; r < rows; r++) {
        const isOdd = r % 2 === 1;
        const count = isOdd ? cols - 1 : cols;
        const rowY = height * 0.22 + r * ((height * 0.62) / (rows - 1));
        for (let c = 0; c < count; c++) {
          const frac = (c + (isOdd ? 0.5 : 0)) / (cols - 1);
          pegs.push({
            x: padX + frac * usableW,
            y: rowY,
            r: 8,
            type: (r === 2 && (c === 2 || c === 5)) ? 'bumper' : 'peg',
            glow: 0,
          });
        }
      }
      gravity = 0.32;
      gravityInput.value = '0.32';
    } else if (presetIndex === 1) {
      // Polyrhythm V-Cascade with bouncy bumpers
      const cx = width / 2;
      for (let i = 0; i < 6; i++) {
        const y = height * 0.22 + i * (height * 0.11);
        const spread = 48 + i * 44;
        pegs.push({ x: cx - spread, y, r: 9, type: i % 2 === 0 ? 'peg' : 'bumper', glow: 0 });
        pegs.push({ x: cx + spread, y, r: 9, type: i % 2 === 0 ? 'peg' : 'bumper', glow: 0 });
        if (i % 2 === 1) {
          pegs.push({ x: cx, y: y + 18, r: 14, type: 'bumper', glow: 0 });
        }
      }
      gravity = 0.28;
      gravityInput.value = '0.28';
    } else {
      // Zero-G Orbit ring
      const cx = width / 2;
      const cy = height / 2;
      const ringR = Math.min(width, height) * 0.32;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        pegs.push({
          x: cx + Math.cos(a) * ringR,
          y: cy + Math.sin(a) * ringR,
          r: i % 3 === 0 ? 14 : 8,
          type: i % 3 === 0 ? 'bumper' : 'peg',
          glow: 0,
        });
      }
      pegs.push({ x: cx, y: cy, r: 18, type: 'bumper', glow: 0 });
      gravity = 0.0;
      gravityInput.value = '0';
      // Launch 3 initial orbiting marbles
      for (let i = 0; i < 3; i++) {
        spawnMarble(cx - 70 + i * 70, cy - 75, (Math.random() - 0.5) * 6, 3 + Math.random() * 2);
      }
    }
  }

  function spawnMarble(x, y, vx = 0, vy = 0) {
    if (marbles.length >= 28) marbles.shift();
    const color = MARBLE_COLORS[Math.floor(Math.random() * MARBLE_COLORS.length)];
    marbles.push({
      x,
      y,
      vx,
      vy,
      r: 9,
      color,
      trail: [],
      age: 0,
    });
    onFidget();
  }

  function addImpactFX(x, y, color, isBumper) {
    ripples.push({ x, y, r: isBumper ? 14 : 8, maxR: isBumper ? 54 : 34, alpha: 0.85, color });
    const count = isBumper ? 8 : 4;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.5 + Math.random() * 3.5;
      sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 1,
        color,
      });
    }
  }

  function stepPhysics() {
    if (autoDrop) {
      autoDropTimer += 1;
      if (autoDropTimer >= 34) {
        autoDropTimer = 0;
        const dropX = width * 0.25 + Math.random() * (width * 0.5);
        spawnMarble(dropX, 26, (Math.random() - 0.5) * 2.2, 0.5);
      }
    }

    const subSteps = 2;
    const dt = 1 / subSteps;

    for (let s = 0; s < subSteps; s++) {
      for (let i = marbles.length - 1; i >= 0; i--) {
        const m = marbles[i];
        m.vy += gravity * dt;
        m.vx *= 0.9985;
        m.vy *= 0.9985;
        m.x += m.vx * dt;
        m.y += m.vy * dt;

        // Walls
        if (m.x < m.r) {
          m.x = m.r;
          m.vx = Math.abs(m.vx) * 0.86;
        } else if (m.x > width - m.r) {
          m.x = width - m.r;
          m.vx = -Math.abs(m.vx) * 0.86;
        }
        if (m.y < m.r) {
          m.y = m.r;
          m.vy = Math.abs(m.vy) * 0.86;
        }

        // Bottom handling: bounce in Zero-G, recycle/remove with gravity
        if (m.y > height - m.r) {
          if (gravity < 0.05) {
            m.y = height - m.r;
            m.vy = -Math.abs(m.vy) * 0.94;
          } else if (m.y > height + 30) {
            marbles.splice(i, 1);
            continue;
          }
        }

        // Collisions with pegs & bumpers
        for (const p of pegs) {
          const dx = m.x - p.x;
          const dy = m.y - p.y;
          const dist = Math.hypot(dx, dy);
          const minDist = m.r + p.r;
          if (dist < minDist && dist > 0.001) {
            const nx = dx / dist;
            const ny = dy / dist;
            // Push out
            m.x = p.x + nx * minDist;
            m.y = p.y + ny * minDist;

            const vn = m.vx * nx + m.vy * ny;
            if (vn < 0) {
              const restitution = p.type === 'bumper' ? 1.18 : 0.78;
              m.vx -= (1 + restitution) * vn * nx;
              m.vy -= (1 + restitution) * vn * ny;

              // Cap max velocity
              const spd = Math.hypot(m.vx, m.vy);
              if (spd > 15) {
                m.vx = (m.vx / spd) * 15;
                m.vy = (m.vy / spd) * 15;
              }

              p.glow = 1.0;
              const normVel = Math.min(1, Math.abs(vn) / 8);
              if (normVel > 0.08) {
                sound.playChime(p.x / width, normVel, instrument);
                addImpactFX(p.x, p.y, m.color, p.type === 'bumper');
              }
            }
          }
        }
      }

      // Marble-to-marble clacks
      for (let i = 0; i < marbles.length; i++) {
        for (let j = i + 1; j < marbles.length; j++) {
          const a = marbles[i];
          const b = marbles[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          const minDist = a.r + b.r;
          if (dist < minDist && dist > 0.001) {
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = (minDist - dist) * 0.5;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;

            const dvx = b.vx - a.vx;
            const dvy = b.vy - a.vy;
            const vn = dvx * nx + dvy * ny;
            if (vn < 0) {
              const imp = -0.92 * vn;
              a.vx -= imp * nx;
              a.vy -= imp * ny;
              b.vx += imp * nx;
              b.vy += imp * ny;
            }
          }
        }
      }
    }

    // Trails & decay
    for (const m of marbles) {
      m.trail.push({ x: m.x, y: m.y });
      if (m.trail.length > 12) m.trail.shift();
    }
    for (const p of pegs) {
      if (p.glow > 0) p.glow = Math.max(0, p.glow - 0.055);
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.r += (r.maxR - r.r) * 0.16;
      r.alpha -= 0.045;
      if (r.alpha <= 0) ripples.splice(i, 1);
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.life -= 0.05;
      if (sp.life <= 0) sparks.splice(i, 1);
    }
  }

  function render() {
    ctx.clearRect(0, 0, width, height);

    // Subtle pitch zone guidelines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 10; i++) {
      const x = (i / 10) * width;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    // Ripples
    for (const r of ripples) {
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = Math.max(0, r.alpha);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Sparks
    for (const sp of sparks) {
      ctx.fillStyle = sp.color;
      ctx.globalAlpha = Math.max(0, sp.life);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Pegs & Bumpers
    for (const p of pegs) {
      const isBumper = p.type === 'bumper';
      ctx.save();
      if (p.glow > 0.05) {
        ctx.shadowColor = isBumper ? '#ff8c38' : '#38d9f5';
        ctx.shadowBlur = 18 * p.glow;
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      if (isBumper) {
        ctx.fillStyle = p.glow > 0.2 ? '#ff8c38' : '#2b2438';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = p.glow > 0.2 ? '#ffd2a8' : '#a78bfa';
        ctx.stroke();
      } else {
        ctx.fillStyle = p.glow > 0.2 ? '#38d9f5' : '#2a303d';
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = p.glow > 0.2 ? '#e0faff' : 'rgba(255, 255, 255, 0.28)';
        ctx.stroke();
      }
      ctx.restore();
    }

    // Slingshot aim line
    if (slingshot) {
      const dx = slingshot.startX - slingshot.currX;
      const dy = slingshot.startY - slingshot.currY;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 140, 56, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(slingshot.startX, slingshot.startY);
      ctx.lineTo(slingshot.startX + dx, slingshot.startY + dy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ff8c38';
      ctx.beginPath();
      ctx.arc(slingshot.startX, slingshot.startY, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Marbles + trails
    for (const m of marbles) {
      if (m.trail.length > 1) {
        for (let i = 1; i < m.trail.length; i++) {
          ctx.beginPath();
          ctx.moveTo(m.trail[i - 1].x, m.trail[i - 1].y);
          ctx.lineTo(m.trail[i].x, m.trail[i].y);
          ctx.strokeStyle = m.color;
          ctx.globalAlpha = (i / m.trail.length) * 0.35;
          ctx.lineWidth = (i / m.trail.length) * m.r * 1.1;
          ctx.lineCap = 'round';
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      const grad = ctx.createRadialGradient(m.x - 3, m.y - 3, 1, m.x, m.y, m.r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.35, m.color);
      grad.addColorStop(1, '#101218');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function loop() {
    if (!active) return;
    stepPhysics();
    render();
    rafId = requestAnimationFrame(loop);
  }

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function findPegAt(x, y) {
    return pegs.find((p) => Math.hypot(p.x - x, p.y - y) <= p.r + 10);
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sound.ensureContext();
    const { x, y } = getPos(e);

    if (tool === 'drop') {
      slingshot = { startX: x, startY: y, currX: x, currY: y };
    } else if (tool === 'move') {
      const p = findPegAt(x, y);
      if (p) {
        draggingPeg = p;
        canvas.setPointerCapture(e.pointerId);
      }
    } else if (tool === 'peg') {
      pegs.push({ x, y, r: 8, type: 'peg', glow: 0.9 });
      sound.playChime(x / width, 0.5, instrument);
      onFidget();
    } else if (tool === 'bumper') {
      pegs.push({ x, y, r: 14, type: 'bumper', glow: 0.9 });
      sound.playChime(x / width, 0.75, instrument);
      onFidget();
    } else if (tool === 'erase') {
      const idx = pegs.findIndex((p) => Math.hypot(p.x - x, p.y - y) <= p.r + 12);
      if (idx !== -1) {
        pegs.splice(idx, 1);
        sound.playRotaryDetent(1);
        onFidget();
      }
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    const { x, y } = getPos(e);
    if (slingshot) {
      slingshot.currX = x;
      slingshot.currY = y;
    } else if (draggingPeg) {
      draggingPeg.x = Math.max(20, Math.min(width - 20, x));
      draggingPeg.y = Math.max(20, Math.min(height - 20, y));
    }
  });

  const endPointer = () => {
    if (slingshot) {
      const dx = (slingshot.startX - slingshot.currX) * 0.14;
      const dy = (slingshot.startY - slingshot.currY) * 0.14;
      const vx = Math.max(-12, Math.min(12, dx + (Math.random() - 0.5) * 0.8));
      const vy = Math.max(-12, Math.min(12, dy));
      spawnMarble(slingshot.startX, slingshot.startY, vx, vy);
      slingshot = null;
    }
    draggingPeg = null;
  };

  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);

  // Tool controls
  const hints = {
    drop: 'CLICK TO DROP • DRAG TO SLINGSHOT MARBLES',
    move: 'DRAG ANY PEG OR BUMPER TO REARRANGE THE RHYTHM',
    peg: 'CLICK ANYWHERE TO PLACE A CHIME PEG',
    bumper: 'CLICK ANYWHERE TO PLACE A BOUNCY BUMPER',
    erase: 'CLICK ANY PEG OR BUMPER TO REMOVE IT',
  };

  container.querySelectorAll('#pach-tools .pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#pach-tools .pill-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      tool = btn.dataset.tool;
      hintEl.textContent = hints[tool];
      sound.playRotaryDetent(1);
    });
  });

  container.querySelectorAll('#pach-inst .pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#pach-inst .pill-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      instrument = btn.dataset.inst;
      sound.playChime(0.5, 0.7, instrument);
    });
  });

  autoDropBtn.addEventListener('click', () => {
    autoDrop = !autoDrop;
    autoDropBtn.classList.toggle('toggled', autoDrop);
    autoDropBtn.textContent = `Auto-Drop: ${autoDrop ? 'ON' : 'OFF'}`;
    sound.playHeavyToggle(autoDrop);
  });

  container.querySelector('#pach-preset').addEventListener('click', () => {
    loadPreset(presetIndex + 1);
    sound.playHeavyToggle(true);
  });

  container.querySelector('#pach-clear').addEventListener('click', () => {
    marbles = [];
    sound.playRotaryDetent(1);
  });

  gravityInput.addEventListener('input', () => {
    gravity = parseFloat(gravityInput.value);
  });

  window.addEventListener('resize', () => {
    if (active) resize();
  });

  return {
    onActivate() {
      active = true;
      resize();
      rafId = requestAnimationFrame(loop);
    },
    onDeactivate() {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
    },
  };
}
