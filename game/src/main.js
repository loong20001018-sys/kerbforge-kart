// Entrypoint wiring canvas, audio synth, input controller, menu/finish interactions,
// URL shot presets (?shot=cover|grid|finish|variety), and fixed-timestep loop.

import { CANVAS_H, CANVAS_W } from './config.js';
import { CIRCUITS } from './data/circuits.js';
import { createAudioSynth } from './audio/synth.js';
import { createInputController } from './input.js';
import { createGameState, loadTrackAndRace } from './state.js';
import { renderFrame, startGameLoop } from './loop.js';
import { buildFinishHitboxes, buildMenuHitboxes, hitTest } from './ui/menus.js';
import { applyShotPreset } from './capture/shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : 1;
const shotName = params.get('shot');

const audio = createAudioSynth();
const state = createGameState({ seed, audio });

function announce(msg) {
  if (statusEl) statusEl.textContent = msg;
}

function startSelectedRace() {
  loadTrackAndRace(state, state.selectedCircuitIndex, state.selectedReverse, state.selectedKartIndex, {
    mode: 'countdown',
    seed: state.seed,
  });
  const c = CIRCUITS[state.selectedCircuitIndex];
  announce(`Starting race at ${c.name} (${state.selectedReverse ? 'Reverse' : 'Forward'})`);
}

function handleMenuClick(x, y) {
  for (const box of buildMenuHitboxes()) {
    if (!hitTest(box, x, y)) continue;
    if (box.action === 'selectCircuit') {
      loadTrackAndRace(state, box.index, state.selectedReverse, state.selectedKartIndex, { mode: 'menu' });
      announce(`Selected circuit ${CIRCUITS[box.index].name}`);
    } else if (box.action === 'setReverse') {
      loadTrackAndRace(state, state.selectedCircuitIndex, box.value, state.selectedKartIndex, { mode: 'menu' });
      announce(`Layout set to ${box.value ? 'Reverse' : 'Forward'}`);
    } else if (box.action === 'selectKart') {
      state.selectedKartIndex = box.index;
    } else if (box.action === 'startRace') {
      startSelectedRace();
    }
    return;
  }
}

function handleFinishClick(x, y) {
  for (const box of buildFinishHitboxes()) {
    if (!hitTest(box, x, y)) continue;
    if (box.action === 'rematch') {
      startSelectedRace();
    } else if (box.action === 'nextCircuit') {
      const nextIdx = (state.selectedCircuitIndex + 1) % CIRCUITS.length;
      loadTrackAndRace(state, nextIdx, state.selectedReverse, state.selectedKartIndex, { mode: 'countdown' });
    } else if (box.action === 'menu') {
      loadTrackAndRace(state, state.selectedCircuitIndex, state.selectedReverse, state.selectedKartIndex, { mode: 'menu' });
    }
    return;
  }
}

const input = createInputController(canvas, {
  onFirstGesture() {
    audio.unlock();
  },
  onMuteToggle() {
    const m = audio.toggleMute();
    announce(m ? 'Audio muted' : 'Audio enabled');
  },
  onConfirm() {
    if (state.mode === 'menu' || state.mode === 'finished') {
      startSelectedRace();
    }
  },
  onBack() {
    if (state.mode !== 'menu') {
      loadTrackAndRace(state, state.selectedCircuitIndex, state.selectedReverse, state.selectedKartIndex, { mode: 'menu' });
    }
  },
  onToggleReverse() {
    if (state.mode === 'menu') {
      loadTrackAndRace(state, state.selectedCircuitIndex, !state.selectedReverse, state.selectedKartIndex, { mode: 'menu' });
    }
  },
  onClick(x, y) {
    if (state.mode === 'menu') handleMenuClick(x, y);
    else if (state.mode === 'finished') handleFinishClick(x, y);
  },
});

if (shotName) {
  applyShotPreset(state, shotName, (circuitIdx, reverse, kartIdx) => {
    loadTrackAndRace(state, circuitIdx, reverse, kartIdx, { mode: 'racing', seed });
  });
  renderFrame(ctx, state, { x: -1, y: -1 });
}

startGameLoop(ctx, state, input);
