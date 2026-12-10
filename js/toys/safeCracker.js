import { sound } from '../audio.js';

const NOTCHES = 60;
const STEP_RAD = (Math.PI * 2) / NOTCHES;

export function initSafeCracker(container, { onFidget }) {
  container.innerHTML = `
    <div class="toy-header">
      <div class="toy-title-group">
        <h1>Safe-Cracker Rotary Dial</h1>
        <p>Drag circularly or scroll your mouse wheel. Listen for the heavy sweet-spot click and pause to drop each tumbler.</p>
      </div>
      <div class="control-bar">
        <button class="action-btn" id="safe-freespin">Mode: CRACK LOCK</button>
        <button class="action-btn primary" id="safe-next">New Safe</button>
      </div>
    </div>

    <div class="safe-layout">
      <div class="safe-dial-wrap">
        <canvas id="safe-canvas"></canvas>
      </div>

      <div class="safe-hud">
        <div class="safe-status-bar">
          <span class="hw-label">VAULT STATUS</span>
          <span class="safe-badge" id="safe-badge">LOCKED • STREAK 0</span>
        </div>

        <div class="tumbler-slots" id="safe-tumblers">
          <div class="tumbler-slot active" data-slot="0">
            <span class="tumbler-dir">↻ CW</span>
            <span class="tumbler-val">--</span>
          </div>
          <div class="tumbler-slot" data-slot="1">
            <span class="tumbler-dir">↺ CCW</span>
            <span class="tumbler-val">--</span>
          </div>
          <div class="tumbler-slot" data-slot="2">
            <span class="tumbler-dir">↻ CW</span>
            <span class="tumbler-val">--</span>
          </div>
        </div>

        <div class="tension-meter-wrap">
          <div class="tension-label-row">
            <span>PIN TENSION</span>
            <span id="safe-reading">DIAL: 00</span>
          </div>
          <div class="tension-bar">
            <div class="tension-fill" id="safe-tension"></div>
          </div>
        </div>

        <p class="safe-tip" id="safe-tip">
          Spin slowly in the highlighted direction. Watch the tension bar and listen for the heavier metallic click, then pause (or click the center hub) to set the pin.
        </p>
      </div>
    </div>
  `;

  const canvas = container.querySelector('#safe-canvas');
  const ctx = canvas.getContext('2d');
  const badgeEl = container.querySelector('#safe-badge');
  const slots = Array.from(container.querySelectorAll('.tumbler-slot'));
  const readingEl = container.querySelector('#safe-reading');
  const tensionFill = container.querySelector('#safe-tension');
  const tipEl = container.querySelector('#safe-tip');
  const freeSpinBtn = container.querySelector('#safe-freespin');
  const nextBtn = container.querySelector('#safe-next');

  let active = false;
  let rafId = null;
  let size = 390;

  let freeSpin = false;
  let streak = 0;
  let unlocked = false;
  let boltOpenAnim = 0; // 0 locked -> 1 open

  let combo = [15, 42, 8];
  let stage = 0; // 0, 1, 2
  let dwellTime = 0;

  // Rotational physics
  let angle = 0; // radians; notch 0 at top when angle = 0
  let angularVel = 0;
  let currentNotch = 0;
  let dragging = false;
  let lastPointerAngle = 0;
  let lastDragTime = 0;
  let dialFlash = 0;

  function notchFromAngle(a) {
    // Rotating dial clockwise (+a) brings lower numbers under top index (like a real safe)
    const raw = Math.round((-a / STEP_RAD)) % NOTCHES;
    return (raw + NOTCHES) % NOTCHES;
  }

  function circDist(a, b) {
    const d = Math.abs(a - b);
    return Math.min(d, NOTCHES - d);
  }

  function generateSafe() {
    unlocked = false;
    stage = 0;
    dwellTime = 0;
    const n1 = Math.floor(Math.random() * NOTCHES);
    const n2 = (n1 + 12 + Math.floor(Math.random() * 36)) % NOTCHES;
    const n3 = (n2 + 12 + Math.floor(Math.random() * 36)) % NOTCHES;
    combo = [n1, n2, n3];
    updateHUD();
  }

  function updateHUD() {
    readingEl.textContent = `DIAL: ${String(currentNotch).padStart(2, '0')}`;

    if (freeSpin) {
      badgeEl.textContent = 'FREE-SPIN MODE';
      badgeEl.classList.remove('unlocked');
      slots.forEach((s) => {
        s.classList.remove('active', 'cracked');
        s.querySelector('.tumbler-val').textContent = '••';
      });
      tensionFill.style.width = '0%';
      tipEl.textContent = 'Pure mechanical fidget mode. Drag or scroll freely to enjoy the crisp 60-notch watchmaker detent clicks.';
      return;
    }

    if (unlocked) {
      badgeEl.textContent = `UNLOCKED • STREAK ${streak}`;
      badgeEl.classList.add('unlocked');
      slots.forEach((s, idx) => {
        s.classList.remove('active');
        s.classList.add('cracked');
        s.querySelector('.tumbler-val').textContent = String(combo[idx]).padStart(2, '0');
      });
      tensionFill.style.width = '100%';
      tipEl.textContent = 'Vault cracked! Hit "New Safe" to roll a fresh combination lock.';
      return;
    }

    badgeEl.textContent = `LOCKED • STREAK ${streak}`;
    badgeEl.classList.remove('unlocked');
    slots.forEach((s, idx) => {
      s.classList.toggle('active', idx === stage);
      s.classList.toggle('cracked', idx < stage);
      s.querySelector('.tumbler-val').textContent = idx < stage ? String(combo[idx]).padStart(2, '0') : '--';
    });

    const dist = circDist(currentNotch, combo[stage]);
    const nearness = Math.max(0, 1 - dist / 9);
    tensionFill.style.width = `${Math.round(nearness * 100)}%`;

    const dirLabel = stage === 1 ? 'counter-clockwise (↺)' : 'clockwise (↻)';
    if (dist === 0) {
      tipEl.textContent = 'Sweet spot! Hold steady for a moment or click the center hub to drop the tumbler.';
    } else if (dist <= 3) {
      tipEl.textContent = `Very close! Tiny nudges ${dirLabel} to feel the heavy sweet-spot click.`;
    } else {
      tipEl.textContent = `Turn ${dirLabel} and listen for the heavier metallic tick on tumbler #${stage + 1}.`;
    }
  }

  function dropTumbler() {
    if (freeSpin || unlocked) return;
    if (circDist(currentNotch, combo[stage]) !== 0) return;

    stage += 1;
    dwellTime = 0;
    dialFlash = 1;
    onFidget();

    if (stage >= 3) {
      unlocked = true;
      streak += 1;
      sound.playVaultUnlock();
    } else {
      sound.playTumblerDrop();
    }
    updateHUD();
  }

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    size = Math.max(260, Math.min(rect.width, rect.height));
    canvas.width = Math.floor(size * dpr);
    canvas.height = Math.floor(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function stepPhysics() {
    if (!dragging) {
      angle += angularVel;
      angularVel *= 0.9;

      // Gentle magnetic snap to nearest notch when nearly stopped
      if (Math.abs(angularVel) < 0.012) {
        const nearest = Math.round(angle / STEP_RAD) * STEP_RAD;
        angle += (nearest - angle) * 0.25;
        if (Math.abs(nearest - angle) < 0.0005) {
          angle = nearest;
          angularVel = 0;
        }
      }
    }

    const nextNotch = notchFromAngle(angle);
    if (nextNotch !== currentNotch) {
      currentNotch = nextNotch;
      dwellTime = 0;
      const dist = !freeSpin && !unlocked ? circDist(currentNotch, combo[stage]) : 99;
      const isSweet = dist === 0;
      const nearness = Math.max(0, 1 - dist / 8);
      sound.playDialTick(isSweet, nearness);
      onFidget();
      updateHUD();
    } else if (!freeSpin && !unlocked && circDist(currentNotch, combo[stage]) === 0 && Math.abs(angularVel) < 0.015) {
      dwellTime += 1;
      if (dwellTime >= 26) {
        dropTumbler();
      }
    }

    // Bolt animation
    const targetBolt = unlocked ? 1 : 0;
    boltOpenAnim += (targetBolt - boltOpenAnim) * 0.12;
    if (dialFlash > 0) dialFlash = Math.max(0, dialFlash - 0.05);
  }

  function render() {
    const cx = size / 2;
    const cy = size / 2;
    const outerR = size * 0.44;
    const dialR = size * 0.365;
    const hubR = size * 0.135;

    ctx.clearRect(0, 0, size, size);

    // 4 Vault locking bolts around the outer bezel
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const extend = (1 - boltOpenAnim) * 12;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      ctx.fillStyle = unlocked ? '#34d399' : '#4a5264';
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(outerR - 6 + extend, -9, 18, 18, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Outer heavy vault housing
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    const housingGrad = ctx.createLinearGradient(cx - outerR, cy - outerR, cx + outerR, cy + outerR);
    housingGrad.addColorStop(0, '#2e3442');
    housingGrad.addColorStop(0.5, '#171a22');
    housingGrad.addColorStop(1, '#343b4c');
    ctx.fillStyle = housingGrad;
    ctx.shadowColor = unlocked ? 'rgba(52, 211, 153, 0.35)' : 'rgba(0, 0, 0, 0.7)';
    ctx.shadowBlur = unlocked ? 32 : 24;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Inner recessed ring
    ctx.beginPath();
    ctx.arc(cx, cy, dialR + 10, 0, Math.PI * 2);
    ctx.fillStyle = '#0b0c10';
    ctx.fill();

    // Sweet-spot proximity glow behind dial
    const dist = !freeSpin && !unlocked ? circDist(currentNotch, combo[stage]) : 99;
    if (dist <= 3 || unlocked || dialFlash > 0) {
      ctx.beginPath();
      ctx.arc(cx, cy, dialR + 6, 0, Math.PI * 2);
      ctx.strokeStyle = unlocked || dist === 0 ? 'rgba(52, 211, 153, 0.65)' : 'rgba(255, 140, 56, 0.4)';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Rotating machined dial
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Dial face
    ctx.beginPath();
    ctx.arc(0, 0, dialR, 0, Math.PI * 2);
    const dialGrad = ctx.createRadialGradient(-dialR * 0.25, -dialR * 0.25, 10, 0, 0, dialR);
    dialGrad.addColorStop(0, '#282d39');
    dialGrad.addColorStop(0.7, '#151820');
    dialGrad.addColorStop(1, '#0e1015');
    ctx.fillStyle = dialGrad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.stroke();

    // 60 Precision notches & engraved numbers
    for (let i = 0; i < NOTCHES; i++) {
      const a = i * STEP_RAD - Math.PI / 2;
      const isMajor = i % 5 === 0;
      const innerTick = dialR - (isMajor ? 18 : 10);
      const outerTick = dialR - 3;

      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * innerTick, Math.sin(a) * innerTick);
      ctx.lineTo(Math.cos(a) * outerTick, Math.sin(a) * outerTick);
      ctx.strokeStyle = isMajor ? 'rgba(241, 243, 247, 0.88)' : 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = isMajor ? 2 : 1;
      ctx.stroke();

      if (isMajor) {
        ctx.save();
        ctx.rotate(i * STEP_RAD);
        ctx.fillStyle = i === 0 ? '#ff8c38' : '#cbd2e0';
        ctx.font = '600 12px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(i).padStart(2, '0'), 0, -(dialR - 32));
        ctx.restore();
      }
    }

    // Knurled center hub
    ctx.beginPath();
    ctx.arc(0, 0, hubR, 0, Math.PI * 2);
    const hubGrad = ctx.createRadialGradient(-hubR * 0.3, -hubR * 0.3, 4, 0, 0, hubR);
    hubGrad.addColorStop(0, '#5a6378');
    hubGrad.addColorStop(0.6, '#272c38');
    hubGrad.addColorStop(1, '#14171f');
    ctx.fillStyle = hubGrad;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    ctx.stroke();

    // Grip grooves on hub
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const ga = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ga) * (hubR * 0.55), Math.sin(ga) * (hubR * 0.55));
      ctx.lineTo(Math.cos(ga) * (hubR * 0.85), Math.sin(ga) * (hubR * 0.85));
      ctx.stroke();
    }

    ctx.restore(); // end dial rotation

    // Fixed top index triangle pointer
    ctx.beginPath();
    ctx.moveTo(cx, cy - dialR - 2);
    ctx.lineTo(cx - 8, cy - dialR - 16);
    ctx.lineTo(cx + 8, cy - dialR - 16);
    ctx.closePath();
    ctx.fillStyle = unlocked || dist === 0 ? '#34d399' : '#ff8c38';
    ctx.shadowColor = unlocked || dist === 0 ? '#34d399' : '#ff8c38';
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;

    // Dwell progress ring around hub when holding on sweet spot
    if (!freeSpin && !unlocked && dwellTime > 0) {
      const pct = Math.min(1, dwellTime / 26);
      ctx.beginPath();
      ctx.arc(cx, cy, hubR + 8, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
      ctx.strokeStyle = '#34d399';
      ctx.lineWidth = 3.5;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    ctx.restore();
  }

  function loop() {
    if (!active) return;
    stepPhysics();
    render();
    rafId = requestAnimationFrame(loop);
  }

  function pointerAngle(e) {
    const rect = canvas.getBoundingClientRect();
    return Math.atan2(e.clientY - (rect.top + rect.height / 2), e.clientX - (rect.left + rect.width / 2));
  }

  function pointerDistFromCenter(e) {
    const rect = canvas.getBoundingClientRect();
    return Math.hypot(e.clientX - (rect.left + rect.width / 2), e.clientY - (rect.top + rect.height / 2));
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    sound.ensureContext();
    // Clicking center hub attempts to drop tumbler immediately
    if (pointerDistFromCenter(e) < size * 0.14) {
      dropTumbler();
      return;
    }
    canvas.setPointerCapture(e.pointerId);
    dragging = true;
    angularVel = 0;
    lastPointerAngle = pointerAngle(e);
    lastDragTime = performance.now();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const curr = pointerAngle(e);
    let diff = curr - lastPointerAngle;
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    angle += diff;
    const now = performance.now();
    const dt = Math.max(8, now - lastDragTime);
    angularVel = (diff / dt) * 14;
    lastPointerAngle = curr;
    lastDragTime = now;
  });

  const endDrag = () => { dragging = false; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    sound.ensureContext();
    const dir = e.deltaY > 0 ? 1 : -1;
    angle -= dir * STEP_RAD;
    angularVel = 0;
  }, { passive: false });

  freeSpinBtn.addEventListener('click', () => {
    freeSpin = !freeSpin;
    freeSpinBtn.classList.toggle('toggled', freeSpin);
    freeSpinBtn.textContent = freeSpin ? 'Mode: FREE-SPIN' : 'Mode: CRACK LOCK';
    sound.playHeavyToggle(freeSpin);
    updateHUD();
  });

  nextBtn.addEventListener('click', () => {
    if (freeSpin) {
      freeSpin = false;
      freeSpinBtn.classList.remove('toggled');
      freeSpinBtn.textContent = 'Mode: CRACK LOCK';
    }
    generateSafe();
    sound.playHeavyToggle(true);
  });

  window.addEventListener('resize', () => {
    if (active) resize();
  });

  generateSafe();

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
