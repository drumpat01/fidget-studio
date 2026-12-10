import { sound } from '../audio.js';

export function initSwitchboard(container, { onFidget }) {
  container.innerHTML = `
    <div class="toy-header">
      <div class="toy-title-group">
        <h1>Tactile Switchboard</h1>
        <p>Click, flip, spin, slide, or press <kbd>Q</kbd> <kbd>W</kbd> <kbd>E</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> on your keyboard.</p>
      </div>
      <div class="control-bar">
        <button class="action-btn" id="sb-randomize">Shuffle Board</button>
        <button class="action-btn" id="sb-reset">Reset All</button>
      </div>
    </div>

    <div class="switchboard-grid">
      <!-- Module 1: Mechanical Keycaps -->
      <div class="hw-module">
        <div class="hw-module-head">
          <span class="hw-label">Mechanical Switches</span>
          <span class="hw-sub">Q W E / A S D</span>
        </div>
        <div class="keycap-grid">
          <button class="mech-key" data-switch="blue" data-key="q">
            <div class="mech-key-cap"><span class="key-legend">Q</span><span class="key-type">MX Blue</span></div>
          </button>
          <button class="mech-key" data-switch="brown" data-key="w">
            <div class="mech-key-cap"><span class="key-legend">W</span><span class="key-type">MX Brown</span></div>
          </button>
          <button class="mech-key" data-switch="red" data-key="e">
            <div class="mech-key-cap"><span class="key-legend">E</span><span class="key-type">MX Red</span></div>
          </button>
          <button class="mech-key" data-switch="blue" data-key="a">
            <div class="mech-key-cap"><span class="key-legend">A</span><span class="key-type">Clicky</span></div>
          </button>
          <button class="mech-key" data-switch="brown" data-key="s">
            <div class="mech-key-cap"><span class="key-legend">S</span><span class="key-type">Tactile</span></div>
          </button>
          <button class="mech-key" data-switch="red" data-key="d">
            <div class="mech-key-cap"><span class="key-legend">D</span><span class="key-type">Linear</span></div>
          </button>
        </div>
      </div>

      <!-- Module 2: Industrial Flip Toggles -->
      <div class="hw-module">
        <div class="hw-module-head">
          <span class="hw-label">Heavy Flip Toggles</span>
          <span class="hw-sub">SPRING SNAP</span>
        </div>
        <div class="toggle-bank">
          <div class="toggle-unit" data-color="amber">
            <div class="led-dot"></div>
            <div class="toggle-housing" role="switch" aria-checked="false" tabindex="0">
              <div class="toggle-lever"></div>
            </div>
            <span class="toggle-caption">PWR-01</span>
          </div>
          <div class="toggle-unit on" data-color="cyan">
            <div class="led-dot"></div>
            <div class="toggle-housing" role="switch" aria-checked="true" tabindex="0">
              <div class="toggle-lever"></div>
            </div>
            <span class="toggle-caption">AUX-02</span>
          </div>
          <div class="toggle-unit" data-color="emerald">
            <div class="led-dot"></div>
            <div class="toggle-housing" role="switch" aria-checked="false" tabindex="0">
              <div class="toggle-lever"></div>
            </div>
            <span class="toggle-caption">SYS-03</span>
          </div>
        </div>
      </div>

      <!-- Module 3: Precision Rotary Encoders -->
      <div class="hw-module">
        <div class="hw-module-head">
          <span class="hw-label">Rotary Encoders</span>
          <span class="hw-sub">DRAG OR SCROLL</span>
        </div>
        <div class="rotary-bank">
          <div class="rotary-unit" data-accent="amber" data-step="0">
            <div class="rotary-dial" data-rotary="0">
              <div class="rotary-notch"></div>
            </div>
            <div class="rotary-readout">00 / 24</div>
          </div>
          <div class="rotary-unit" data-accent="cyan" data-step="12">
            <div class="rotary-dial" data-rotary="1">
              <div class="rotary-notch"></div>
            </div>
            <div class="rotary-readout">12 / 24</div>
          </div>
        </div>
      </div>

      <!-- Module 4: Detented Faders -->
      <div class="hw-module">
        <div class="hw-module-head">
          <span class="hw-label">Detented Faders</span>
          <span class="hw-sub">11 NOTCHES</span>
        </div>
        <div class="fader-bank">
          <div class="fader-row" data-fader="0">
            <div class="fader-meta"><span>CH-A GAIN</span><span class="fader-val">50%</span></div>
            <div class="fader-track">
              <div class="fader-ticks">${'<span></span>'.repeat(11)}</div>
              <div class="fader-thumb" style="left: 50%"></div>
            </div>
          </div>
          <div class="fader-row" data-fader="1">
            <div class="fader-meta"><span>CH-B BIAS</span><span class="fader-val">20%</span></div>
            <div class="fader-track">
              <div class="fader-ticks">${'<span></span>'.repeat(11)}</div>
              <div class="fader-thumb" style="left: 20%"></div>
            </div>
          </div>
        </div>
      </div>

      <!-- Module 5: Spring Thumbstick & Arcade Microswitches -->
      <div class="hw-module">
        <div class="hw-module-head">
          <span class="hw-label">Spring Nub &amp; Microswitches</span>
          <span class="hw-sub">360° RETURN</span>
        </div>
        <div class="joystick-wrap">
          <div class="joystick-well" id="sb-joystick">
            <div class="joystick-nub" id="sb-joystick-nub"></div>
          </div>
          <div class="micro-buttons">
            <button class="micro-btn" data-pitch="0.9" aria-label="Amber microswitch"></button>
            <button class="micro-btn cyan" data-pitch="1.08" aria-label="Cyan microswitch"></button>
            <button class="micro-btn violet" data-pitch="1.25" aria-label="Violet microswitch"></button>
            <button class="micro-btn emerald" data-pitch="1.45" aria-label="Emerald microswitch"></button>
          </div>
        </div>
      </div>
    </div>
  `;

  // --- 1. Mechanical Keycaps ---
  const keyEls = Array.from(container.querySelectorAll('.mech-key'));
  const keyMap = new Map();
  keyEls.forEach((el) => {
    keyMap.set(el.dataset.key, el);
    const pressDown = () => {
      if (el.classList.contains('pressed')) return;
      el.classList.add('pressed');
      sound.playKeySwitch(el.dataset.switch, false);
      onFidget();
    };
    const releaseUp = () => {
      if (!el.classList.contains('pressed')) return;
      el.classList.remove('pressed');
      sound.playKeySwitch(el.dataset.switch, true);
    };

    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      pressDown();
    });
    el.addEventListener('pointerup', releaseUp);
    el.addEventListener('pointercancel', releaseUp);
  });

  // Keyboard support when Switchboard panel is active
  window.addEventListener('keydown', (e) => {
    if (!container.classList.contains('active') || e.repeat) return;
    const el = keyMap.get(e.key.toLowerCase());
    if (el) {
      el.classList.add('pressed');
      sound.playKeySwitch(el.dataset.switch, false);
      onFidget();
    }
  });
  window.addEventListener('keyup', (e) => {
    const el = keyMap.get(e.key.toLowerCase());
    if (el && el.classList.contains('pressed')) {
      el.classList.remove('pressed');
      sound.playKeySwitch(el.dataset.switch, true);
    }
  });

  // --- 2. Heavy Flip Toggles ---
  const toggleUnits = Array.from(container.querySelectorAll('.toggle-unit'));
  toggleUnits.forEach((unit) => {
    const housing = unit.querySelector('.toggle-housing');
    const flip = () => {
      const isOn = unit.classList.toggle('on');
      housing.setAttribute('aria-checked', String(isOn));
      sound.playHeavyToggle(isOn);
      onFidget();
    };
    housing.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      flip();
    });
    housing.addEventListener('keydown', (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        flip();
      }
    });
  });

  // --- 3. Precision Rotary Encoders ---
  const rotaryUnits = Array.from(container.querySelectorAll('.rotary-unit'));
  const rotaryStates = rotaryUnits.map((unit) => {
    const dial = unit.querySelector('.rotary-dial');
    const readout = unit.querySelector('.rotary-readout');
    const state = {
      unit,
      dial,
      readout,
      step: parseInt(unit.dataset.step, 10) || 0,
      angle: ((parseInt(unit.dataset.step, 10) || 0) / 24) * 360,
      dragging: false,
      lastAngle: 0,
    };

    const render = () => {
      const normStep = ((state.step % 24) + 24) % 24;
      dial.style.transform = `rotate(${state.step * 15}deg)`;
      readout.textContent = `${String(normStep).padStart(2, '0')} / 24`;
    };
    render();

    const stepBy = (deltaSteps) => {
      if (deltaSteps === 0) return;
      state.step += deltaSteps;
      render();
      sound.playRotaryDetent(Math.abs(deltaSteps));
      onFidget();
    };

    dial.addEventListener('wheel', (e) => {
      e.preventDefault();
      stepBy(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });

    dial.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      dial.setPointerCapture(e.pointerId);
      state.dragging = true;
      const rect = dial.getBoundingClientRect();
      state.lastAngle = Math.atan2(e.clientY - (rect.top + rect.height / 2), e.clientX - (rect.left + rect.width / 2));
      state.accum = 0;
    });

    dial.addEventListener('pointermove', (e) => {
      if (!state.dragging) return;
      const rect = dial.getBoundingClientRect();
      const curr = Math.atan2(e.clientY - (rect.top + rect.height / 2), e.clientX - (rect.left + rect.width / 2));
      let diff = curr - state.lastAngle;
      if (diff > Math.PI) diff -= Math.PI * 2;
      if (diff < -Math.PI) diff += Math.PI * 2;
      state.lastAngle = curr;
      state.accum += diff;
      const stepRad = (Math.PI * 2) / 24;
      while (Math.abs(state.accum) >= stepRad) {
        const dir = state.accum > 0 ? 1 : -1;
        state.accum -= dir * stepRad;
        stepBy(dir);
      }
    });

    const endDrag = () => { state.dragging = false; };
    dial.addEventListener('pointerup', endDrag);
    dial.addEventListener('pointercancel', endDrag);

    state.setStep = (s) => { state.step = s; render(); };
    return state;
  });

  // --- 4. Detented Faders ---
  const faderRows = Array.from(container.querySelectorAll('.fader-row'));
  const faderStates = faderRows.map((row, idx) => {
    const track = row.querySelector('.fader-track');
    const thumb = row.querySelector('.fader-thumb');
    const valEl = row.querySelector('.fader-val');
    const state = { step: idx === 0 ? 5 : 2, dragging: false };

    const setStep = (newStep, silent = false) => {
      const clamped = Math.max(0, Math.min(10, newStep));
      if (clamped === state.step && !silent) return;
      state.step = clamped;
      const pct = 8 + (clamped / 10) * 84;
      thumb.style.left = `${pct}%`;
      valEl.textContent = `${clamped * 10}%`;
      if (!silent) {
        sound.playSliderNotch(clamped);
        onFidget();
      }
    };
    setStep(state.step, true);

    const updateFromClientX = (clientX) => {
      const rect = track.getBoundingClientRect();
      const norm = Math.max(0, Math.min(1, (clientX - rect.left - 16) / (rect.width - 32)));
      setStep(Math.round(norm * 10));
    };

    track.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      track.setPointerCapture(e.pointerId);
      state.dragging = true;
      updateFromClientX(e.clientX);
    });
    track.addEventListener('pointermove', (e) => {
      if (!state.dragging) return;
      updateFromClientX(e.clientX);
    });
    track.addEventListener('pointerup', () => { state.dragging = false; });
    track.addEventListener('pointercancel', () => { state.dragging = false; });

    state.setStep = setStep;
    return state;
  });

  // --- 5. Spring-Return Analog Joystick ---
  const well = container.querySelector('#sb-joystick');
  const nub = container.querySelector('#sb-joystick-nub');
  const joy = { x: 0, y: 0, vx: 0, vy: 0, dragging: false, maxR: 34, animating: false };

  const animateJoy = () => {
    if (joy.dragging) {
      joy.animating = false;
      return;
    }
    // Damped spring back to (0,0)
    const k = 0.24;
    const damp = 0.72;
    joy.vx = (joy.vx - joy.x * k) * damp;
    joy.vy = (joy.vy - joy.y * k) * damp;
    joy.x += joy.vx;
    joy.y += joy.vy;
    nub.style.transform = `translate(${joy.x.toFixed(2)}px, ${joy.y.toFixed(2)}px)`;

    if (Math.hypot(joy.x, joy.y) < 0.2 && Math.hypot(joy.vx, joy.vy) < 0.2) {
      joy.x = joy.y = joy.vx = joy.vy = 0;
      nub.style.transform = 'translate(0px, 0px)';
      joy.animating = false;
    } else {
      requestAnimationFrame(animateJoy);
    }
  };

  const updateJoyFromPointer = (e) => {
    const rect = well.getBoundingClientRect();
    let dx = e.clientX - (rect.left + rect.width / 2);
    let dy = e.clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist > joy.maxR) {
      dx = (dx / dist) * joy.maxR;
      dy = (dy / dist) * joy.maxR;
    }
    joy.x = dx;
    joy.y = dy;
    nub.style.transform = `translate(${dx}px, ${dy}px)`;
  };

  well.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    well.setPointerCapture(e.pointerId);
    joy.dragging = true;
    joy.vx = joy.vy = 0;
    updateJoyFromPointer(e);
    sound.playSliderNotch(3);
    onFidget();
  });
  well.addEventListener('pointermove', (e) => {
    if (!joy.dragging) return;
    updateJoyFromPointer(e);
  });
  const releaseJoy = () => {
    if (!joy.dragging) return;
    joy.dragging = false;
    sound.playRotaryDetent(1.2);
    if (!joy.animating) {
      joy.animating = true;
      requestAnimationFrame(animateJoy);
    }
  };
  well.addEventListener('pointerup', releaseJoy);
  well.addEventListener('pointercancel', releaseJoy);

  // --- Microswitches ---
  container.querySelectorAll('.micro-btn').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      btn.classList.add('pressed');
      sound.playMicroButton(parseFloat(btn.dataset.pitch) || 1);
      onFidget();
    });
    const up = () => btn.classList.remove('pressed');
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointerleave', up);
    btn.addEventListener('pointercancel', up);
  });

  // --- Shuffle & Reset ---
  container.querySelector('#sb-randomize').addEventListener('click', () => {
    toggleUnits.forEach((u) => {
      const on = Math.random() > 0.5;
      u.classList.toggle('on', on);
      u.querySelector('.toggle-housing').setAttribute('aria-checked', String(on));
    });
    rotaryStates.forEach((r) => r.setStep(Math.floor(Math.random() * 24)));
    faderStates.forEach((f) => f.setStep(Math.floor(Math.random() * 11), true));
    sound.playHeavyToggle(true);
    onFidget();
  });

  container.querySelector('#sb-reset').addEventListener('click', () => {
    toggleUnits.forEach((u) => {
      u.classList.remove('on');
      u.querySelector('.toggle-housing').setAttribute('aria-checked', 'false');
    });
    rotaryStates.forEach((r) => r.setStep(0));
    faderStates.forEach((f) => f.setStep(0, true));
    sound.playHeavyToggle(false);
  });

  return { onActivate() {}, onDeactivate() {} };
}
