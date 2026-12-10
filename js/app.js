import { sound } from './audio.js';
import { initSwitchboard } from './toys/switchboard.js';
import { initFerrofluid } from './toys/ferrofluid.js';
import { initPopLab } from './toys/popLab.js';
import { initPachinko } from './toys/pachinko.js';
import { initSafeCracker } from './toys/safeCracker.js';

const counterEl = document.getElementById('global-counter');
const soundBtn = document.getElementById('sound-toggle');
const iconOn = soundBtn.querySelector('.icon-sound-on');
const iconOff = soundBtn.querySelector('.icon-sound-off');
const tabBtns = Array.from(document.querySelectorAll('.tab-btn'));
const panels = Array.from(document.querySelectorAll('.toy-panel'));

let totalFidgets = 0;
let bumpTimeout = null;

function onFidget() {
  totalFidgets += 1;
  counterEl.textContent = String(totalFidgets).padStart(4, '0');
  counterEl.classList.add('bump');
  clearTimeout(bumpTimeout);
  bumpTimeout = setTimeout(() => counterEl.classList.remove('bump'), 90);
}

const controllers = {
  switchboard: initSwitchboard(document.getElementById('panel-switchboard'), { onFidget }),
  ferrofluid: initFerrofluid(document.getElementById('panel-ferrofluid'), { onFidget }),
  'pop-lab': initPopLab(document.getElementById('panel-pop-lab'), { onFidget }),
  pachinko: initPachinko(document.getElementById('panel-pachinko'), { onFidget }),
  'safe-cracker': initSafeCracker(document.getElementById('panel-safe-cracker'), { onFidget }),
};

let activeToy = 'switchboard';

function switchToy(toyId) {
  if (!controllers[toyId]) return;
  if (activeToy && controllers[activeToy]) {
    controllers[activeToy].onDeactivate();
  }
  activeToy = toyId;

  tabBtns.forEach((btn) => {
    const isMatch = btn.dataset.toy === toyId;
    btn.classList.toggle('active', isMatch);
    btn.setAttribute('aria-selected', String(isMatch));
  });

  panels.forEach((panel) => {
    panel.classList.toggle('active', panel.dataset.toy === toyId);
  });

  controllers[toyId].onActivate();
}

tabBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    sound.playRotaryDetent(1);
    switchToy(btn.dataset.toy);
  });
});

// Sound toggle
function toggleSound() {
  const muted = sound.toggleMute();
  soundBtn.classList.toggle('muted', muted);
  iconOn.classList.toggle('hidden', muted);
  iconOff.classList.toggle('hidden', !muted);
}

soundBtn.addEventListener('click', toggleSound);

// Keyboard shortcuts: 1-5 to switch toys, M to mute
const toyOrder = ['switchboard', 'ferrofluid', 'pop-lab', 'pachinko', 'safe-cracker'];
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  const idx = parseInt(e.key, 10) - 1;
  if (idx >= 0 && idx < toyOrder.length) {
    sound.playRotaryDetent(1);
    switchToy(toyOrder[idx]);
  } else if (e.key.toLowerCase() === 'm') {
    toggleSound();
  }
});

// Activate initial toy
controllers[activeToy].onActivate();
