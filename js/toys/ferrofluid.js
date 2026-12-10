import { sound } from '../audio.js';

const TINTS = {
  obsidian: {
    core: '#090a0d',
    mid: '#1b1f29',
    rim: 'rgba(130, 170, 220, 0.55)',
    spec: 'rgba(255, 255, 255, 0.55)',
    glow: 'rgba(90, 150, 255, 0.22)',
  },
  mercury: {
    core: '#2c313d',
    mid: '#768299',
    rim: 'rgba(235, 245, 255, 0.8)',
    spec: 'rgba(255, 255, 255, 0.85)',
    glow: 'rgba(200, 225, 255, 0.25)',
  },
  cobalt: {
    core: '#060c1f',
    mid: '#12306b',
    rim: 'rgba(56, 217, 245, 0.72)',
    spec: 'rgba(180, 245, 255, 0.7)',
    glow: 'rgba(56, 217, 245, 0.28)',
  },
  iridescent: {
    core: '#0c0814',
    mid: '#2d164a',
    rim: 'rgba(251, 113, 133, 0.68)',
    spec: 'rgba(167, 243, 208, 0.75)',
    glow: 'rgba(167, 139, 250, 0.3)',
  },
};

export function initFerrofluid(container, { onFidget }) {
  container.innerHTML = `
    <div class="toy-header">
      <div class="toy-title-group">
        <h1>Ferrofluid Magnet Dish</h1>
        <p>Move cursor to drag the magnet beneath the dish. Hold click to boost polarity.</p>
      </div>
      <div class="control-bar">
        <div class="pill-group" id="ferro-tints">
          <button class="pill-btn active" data-tint="obsidian">Obsidian</button>
          <button class="pill-btn" data-tint="mercury">Mercury</button>
          <button class="pill-btn" data-tint="cobalt">Cobalt</button>
          <button class="pill-btn" data-tint="iridescent">Iridescent</button>
        </div>
        <button class="action-btn" id="ferro-polarity">Polarity: ATTRACT</button>
        <label class="slider-control">
          <span>Magnet</span>
          <input type="range" id="ferro-strength" min="0.4" max="2.0" step="0.1" value="1.2" />
        </label>
        <label class="slider-control">
          <span>Spikes</span>
          <input type="range" id="ferro-spikes" min="8" max="26" step="1" value="16" />
        </label>
      </div>
    </div>

    <div class="canvas-stage-wrap">
      <div class="ferro-canvas-box">
        <canvas id="ferro-canvas"></canvas>
        <div class="canvas-hint">MOVE TO PULL • HOLD CLICK FOR BOOST • RIGHT-CLICK TO REPEL</div>
      </div>
    </div>
  `;

  const canvas = container.querySelector('#ferro-canvas');
  const ctx = canvas.getContext('2d');
  const polarityBtn = container.querySelector('#ferro-polarity');
  const strengthInput = container.querySelector('#ferro-strength');
  const spikesInput = container.querySelector('#ferro-spikes');

  let active = false;
  let rafId = null;
  let width = 800;
  let height = 540;
  let cx = 400;
  let cy = 270;
  let dishRadius = 230;

  let tintKey = 'obsidian';
  let repelMode = false;
  let magnetStrength = 1.2;
  let spikeFreq = 16;

  // Soft-body ring
  const N = 160;
  const radii = new Float32Array(N);
  const velR = new Float32Array(N);
  let baseRadius = 96;

  // Blob center with spring inertia
  const blob = { x: 0, y: 0, vx: 0, vy: 0 };

  // Satellite magnetic droplets
  const droplets = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    return {
      x: Math.cos(a) * 60,
      y: Math.sin(a) * 60,
      vx: 0,
      vy: 0,
      r: 5 + (i % 4) * 3.2,
    };
  });

  // Pointer state
  const pointer = {
    x: 0,
    y: 0,
    lastX: 0,
    lastY: 0,
    speed: 0,
    inside: false,
    down: false,
    rightDown: false,
  };

  let time = 0;
  let lastFidgetPulse = 0;

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = Math.max(300, rect.width);
    height = Math.max(300, rect.height);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = width / 2;
    cy = height / 2;
    dishRadius = Math.min(width, height) * 0.44;
    baseRadius = dishRadius * 0.42;
    for (let i = 0; i < N; i++) {
      if (radii[i] === 0) radii[i] = baseRadius;
    }
  }

  function stepPhysics() {
    time += 0.032;

    // Smooth pointer speed decay
    const dxp = pointer.x - pointer.lastX;
    const dyp = pointer.y - pointer.lastY;
    pointer.speed = pointer.speed * 0.82 + Math.min(1, Math.hypot(dxp, dyp) / 30) * 0.18;
    pointer.lastX = pointer.x;
    pointer.lastY = pointer.y;

    const isRepel = repelMode !== pointer.rightDown;
    const boost = pointer.down ? 1.65 : 1.0;
    const effStrength = magnetStrength * boost;

    // Magnet target in dish-centered coords
    const mx = pointer.inside ? pointer.x - cx : Math.cos(time * 0.4) * 18;
    const my = pointer.inside ? pointer.y - cy : Math.sin(time * 0.35) * 14;
    const mDistFromCenter = Math.hypot(mx, my);
    const activeField = pointer.inside && mDistFromCenter < dishRadius * 1.15;

    // Blob center attraction / repulsion
    let targetX = 0;
    let targetY = 0;
    let fieldIntensity = 0;

    if (activeField) {
      const pull = Math.min(1, 1.15 - mDistFromCenter / (dishRadius * 1.25));
      fieldIntensity = pull * (pointer.down ? 1.0 : 0.65);
      if (isRepel) {
        const ang = Math.atan2(blob.y - my, blob.x - mx);
        targetX = Math.cos(ang) * Math.min(dishRadius * 0.32, 65 * effStrength);
        targetY = Math.sin(ang) * Math.min(dishRadius * 0.32, 65 * effStrength);
      } else {
        targetX = mx * 0.48 * Math.min(1.2, effStrength * 0.75);
        targetY = my * 0.48 * Math.min(1.2, effStrength * 0.75);
      }
    }

    // Spring-damper for blob center
    blob.vx = (blob.vx + (targetX - blob.x) * 0.055) * 0.84;
    blob.vy = (blob.vy + (targetY - blob.y) * 0.055) * 0.84;
    blob.x += blob.vx;
    blob.y += blob.vy;

    // Keep blob inside dish
    const bDist = Math.hypot(blob.x, blob.y);
    const maxBlobOffset = dishRadius * 0.42;
    if (bDist > maxBlobOffset) {
      blob.x = (blob.x / bDist) * maxBlobOffset;
      blob.y = (blob.y / bDist) * maxBlobOffset;
    }

    // Update radial vertices (Rosensweig magnetic spike instability)
    const dirToMag = Math.atan2(my - blob.y, mx - blob.x);
    const distToMag = Math.hypot(mx - blob.x, my - blob.y);

    for (let i = 0; i < N; i++) {
      const theta = (i / N) * Math.PI * 2;
      let targetR = baseRadius + Math.sin(theta * 3 + time * 0.9) * 2.5;

      if (activeField) {
        let angDiff = theta - dirToMag;
        while (angDiff > Math.PI) angDiff -= Math.PI * 2;
        while (angDiff < -Math.PI) angDiff += Math.PI * 2;

        // Directional cone facing magnet
        const cone = Math.exp(-(angDiff * angDiff) / (isRepel ? 0.95 : 0.72));
        const proximity = Math.max(0.15, 1 - distToMag / (dishRadius * 1.4));

        // Sharp Rosensweig spikes modulated by harmonic waves
        const spikeWave = Math.pow(Math.max(0, Math.cos(angDiff * spikeFreq + Math.sin(time * 2.2) * 0.35)), 3);
        const microWobble = Math.sin(theta * (spikeFreq * 0.5) - time * 3.1) * 0.5 + 0.5;

        if (isRepel) {
          // Indentation + outer crown spikes
          targetR -= cone * 38 * effStrength * proximity;
          targetR += (1 - cone) * spikeWave * 28 * effStrength * proximity;
        } else {
          // Pull bulge + dramatic spikes toward magnet
          targetR += cone * (26 + spikeWave * 56 + microWobble * 10) * effStrength * proximity;
        }
      }

      // Clamp to dish boundary
      const maxAllowed = Math.max(24, dishRadius - Math.hypot(blob.x + Math.cos(theta) * targetR, blob.y + Math.sin(theta) * targetR) + targetR - 14);
      targetR = Math.max(baseRadius * 0.45, Math.min(targetR, baseRadius * 2.15, maxAllowed));

      // Spring + neighbor surface tension
      const prev = radii[(i - 1 + N) % N];
      const next = radii[(i + 1) % N];
      const tension = ((prev + next) * 0.5 - radii[i]) * 0.32;
      velR[i] = (velR[i] + (targetR - radii[i]) * 0.16 + tension) * 0.78;
    }

    for (let i = 0; i < N; i++) {
      radii[i] += velR[i];
    }

    // Update satellite droplets
    droplets.forEach((d, idx) => {
      const angHome = (idx / droplets.length) * Math.PI * 2 + time * 0.25;
      const homeX = blob.x + Math.cos(angHome) * (baseRadius * 0.78);
      const homeY = blob.y + Math.sin(angHome) * (baseRadius * 0.78);

      let fx = (homeX - d.x) * 0.04;
      let fy = (homeY - d.y) * 0.04;

      if (activeField) {
        const dmx = mx - d.x;
        const dmy = my - d.y;
        const dist = Math.hypot(dmx, dmy) + 18;
        const force = (1600 * effStrength) / (dist * dist + 250);
        if (isRepel) {
          fx -= (dmx / dist) * force * 18;
          fy -= (dmy / dist) * force * 18;
        } else {
          fx += (dmx / dist) * force * 12;
          fy += (dmy / dist) * force * 12;
        }
      }

      d.vx = (d.vx + fx) * 0.85;
      d.vy = (d.vy + fy) * 0.85;
      d.x += d.vx;
      d.y += d.vy;

      // Keep inside dish
      const distC = Math.hypot(d.x, d.y);
      if (distC > dishRadius - d.r - 10) {
        d.x = (d.x / distC) * (dishRadius - d.r - 10);
        d.y = (d.y / distC) * (dishRadius - d.r - 10);
        d.vx *= -0.5;
        d.vy *= -0.5;
      }
    });

    // Update subtle ambient hum
    sound.updateFerroHum(fieldIntensity, pointer.speed);
  }

  function render() {
    const tint = TINTS[tintKey];
    ctx.clearRect(0, 0, width, height);

    // Subtle brushed-metal dish bezel
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, dishRadius + 10, 0, Math.PI * 2);
    const bezelGrad = ctx.createLinearGradient(cx - dishRadius, cy - dishRadius, cx + dishRadius, cy + dishRadius);
    bezelGrad.addColorStop(0, '#2e3340');
    bezelGrad.addColorStop(0.5, '#171920');
    bezelGrad.addColorStop(1, '#343b4a');
    ctx.fillStyle = bezelGrad;
    ctx.fill();

    // Inner dish floor
    ctx.beginPath();
    ctx.arc(cx, cy, dishRadius, 0, Math.PI * 2);
    const floorGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, dishRadius);
    floorGrad.addColorStop(0, '#181c26');
    floorGrad.addColorStop(0.75, '#0e1016');
    floorGrad.addColorStop(1, '#08090c');
    ctx.fillStyle = floorGrad;
    ctx.fill();
    ctx.clip();

    // Concentric subtle calibration rings
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.lineWidth = 1;
    [0.33, 0.66, 0.92].forEach((frac) => {
      ctx.beginPath();
      ctx.arc(cx, cy, dishRadius * frac, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Magnet field glow under cursor
    if (pointer.inside) {
      const isRepel = repelMode !== pointer.rightDown;
      const gRadius = pointer.down ? 140 : 95;
      const mg = ctx.createRadialGradient(pointer.x, pointer.y, 2, pointer.x, pointer.y, gRadius);
      mg.addColorStop(0, isRepel ? 'rgba(251, 113, 133, 0.28)' : tint.glow);
      mg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.arc(pointer.x, pointer.y, gRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw satellite droplets
    droplets.forEach((d) => {
      const px = cx + d.x;
      const py = cy + d.y;
      const dg = ctx.createRadialGradient(px - d.r * 0.3, py - d.r * 0.3, 1, px, py, d.r);
      dg.addColorStop(0, tint.spec);
      dg.addColorStop(0.35, tint.mid);
      dg.addColorStop(1, tint.core);
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.arc(px, py, d.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Build smooth closed spline for ferrofluid blob
    const bx = cx + blob.x;
    const by = cy + blob.y;
    const pts = [];
    for (let i = 0; i < N; i++) {
      const theta = (i / N) * Math.PI * 2;
      pts.push({
        x: bx + Math.cos(theta) * radii[i],
        y: by + Math.sin(theta) * radii[i],
      });
    }

    ctx.beginPath();
    const firstMidX = (pts[N - 1].x + pts[0].x) / 2;
    const firstMidY = (pts[N - 1].y + pts[0].y) / 2;
    ctx.moveTo(firstMidX, firstMidY);
    for (let i = 0; i < N; i++) {
      const next = pts[(i + 1) % N];
      const midX = (pts[i].x + next.x) / 2;
      const midY = (pts[i].y + next.y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
    }
    ctx.closePath();

    // Liquid metal body fill
    const bodyGrad = ctx.createRadialGradient(
      bx - baseRadius * 0.28,
      by - baseRadius * 0.32,
      baseRadius * 0.08,
      bx,
      by,
      baseRadius * 1.7
    );
    bodyGrad.addColorStop(0, tint.mid);
    bodyGrad.addColorStop(0.55, tint.core);
    bodyGrad.addColorStop(1, '#040507');

    ctx.shadowColor = tint.glow;
    ctx.shadowBlur = 24;
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Glossy metallic rim highlight
    ctx.lineWidth = 2;
    ctx.strokeStyle = tint.rim;
    ctx.stroke();

    // Inner specular sheen on raised spikes
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const prev = radii[(i - 1 + N) % N];
      const next = radii[(i + 1) % N];
      if (radii[i] > baseRadius + 14 && radii[i] >= prev && radii[i] >= next) {
        const theta = (i / N) * Math.PI * 2;
        const sx = bx + Math.cos(theta) * (radii[i] - 5);
        const sy = by + Math.sin(theta) * (radii[i] - 5);
        ctx.moveTo(sx + 2.5, sy);
        ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
      }
    }
    ctx.fillStyle = tint.spec;
    ctx.fill();

    // Central glossy dome highlight
    const domeGrad = ctx.createRadialGradient(
      bx - baseRadius * 0.25,
      by - baseRadius * 0.28,
      2,
      bx - baseRadius * 0.15,
      by - baseRadius * 0.18,
      baseRadius * 0.65
    );
    domeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.26)');
    domeGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.05)');
    domeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(bx, by, baseRadius * 0.85, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function loop() {
    if (!active) return;
    stepPhysics();
    render();
    rafId = requestAnimationFrame(loop);
  }

  function updatePointer(e) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.inside = true;
  }

  canvas.addEventListener('pointermove', (e) => {
    updatePointer(e);
    sound.ensureContext();
    const now = performance.now();
    if (now - lastFidgetPulse > 450 && pointer.speed > 0.2) {
      lastFidgetPulse = now;
      onFidget();
    }
  });
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sound.ensureContext();
    updatePointer(e);
    if (e.button === 2) pointer.rightDown = true;
    else pointer.down = true;
    onFidget();
  });
  canvas.addEventListener('pointerup', (e) => {
    if (e.button === 2) pointer.rightDown = false;
    else pointer.down = false;
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.inside = false;
    pointer.down = false;
    pointer.rightDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // Controls
  container.querySelectorAll('#ferro-tints .pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      container.querySelectorAll('#ferro-tints .pill-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      tintKey = btn.dataset.tint;
      sound.playRotaryDetent(1);
    });
  });

  polarityBtn.addEventListener('click', () => {
    repelMode = !repelMode;
    polarityBtn.classList.toggle('toggled', repelMode);
    polarityBtn.textContent = `Polarity: ${repelMode ? 'REPEL' : 'ATTRACT'}`;
    sound.playHeavyToggle(repelMode);
  });

  strengthInput.addEventListener('input', () => {
    magnetStrength = parseFloat(strengthInput.value);
  });
  spikesInput.addEventListener('input', () => {
    spikeFreq = parseInt(spikesInput.value, 10);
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
      sound.stopFerroHum();
    },
  };
}
