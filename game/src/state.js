// Central game state container and race initialization factory.

import { COUNTDOWN_SECONDS } from './config.js';
import { CIRCUITS } from './data/circuits.js';
import { createRng } from './rng.js';
import { buildRaceTrack, spawnRaceKarts } from './sim/race.js';
import { renderStaticTrackCanvas } from './track/renderer.js';

export function createGameState(options = {}) {
  const seed = options.seed ?? 1;
  const state = {
    seed,
    rng: createRng(seed),
    mode: 'menu', // 'menu' | 'countdown' | 'racing' | 'finished'
    paused: false,
    enableFx: options.enableFx !== false,
    selectedCircuitIndex: 0,
    selectedReverse: false,
    selectedKartIndex: 0,
    track: null,
    karts: [],
    standings: [],
    crates: [],
    hazards: {
      bolts: [],
      tars: [],
      pulses: [],
      beams: [],
    },
    fx: {
      particles: [],
      rings: [],
      confetti: [],
    },
    hud: {
      cornerName: '',
      cornerTimer: 0,
      gradeText: '',
      gradeSub: '',
      gradeColor: '#D94326',
      gradeTimer: 0,
      itemAlert: '',
      itemAlertTimer: 0,
      forgeFlash: 0,
    },
    countdownTimer: COUNTDOWN_SECONDS,
    goBannerTimer: 0,
    raceTime: 0,
    elapsed: 0,
    audio: options.audio || null,
  };

  loadTrackAndRace(state, 0, false, 0, { mode: 'menu', seed });
  return state;
}

export function loadTrackAndRace(state, circuitIndex, reverse, playerKartIndex, opts = {}) {
  const safeCircuitIdx = ((circuitIndex % CIRCUITS.length) + CIRCUITS.length) % CIRCUITS.length;
  const circuit = CIRCUITS[safeCircuitIdx];
  const seed = opts.seed ?? state.seed ?? 1;

  state.selectedCircuitIndex = safeCircuitIdx;
  state.selectedReverse = Boolean(reverse);
  state.selectedKartIndex = playerKartIndex;
  state.rng = createRng(seed + safeCircuitIdx * 97 + (reverse ? 503 : 0));

  const track = buildRaceTrack(circuit.id, Boolean(reverse));
  if (opts.renderStatic !== false) {
    track.staticCanvas = renderStaticTrackCanvas(track);
  }
  state.track = track;
  state.crates = track.initialCrates.map((c) => ({ ...c }));
  state.karts = spawnRaceKarts(track, playerKartIndex, state.rng);
  state.standings = [...state.karts];
  state.hazards = { bolts: [], tars: [], pulses: [], beams: [] };
  state.fx = { particles: [], rings: [], confetti: [] };
  state.hud = {
    cornerName: '',
    cornerTimer: 0,
    gradeText: '',
    gradeSub: '',
    gradeColor: '#D94326',
    gradeTimer: 0,
    itemAlert: '',
    itemAlertTimer: 0,
    forgeFlash: 0,
  };
  state.countdownTimer = COUNTDOWN_SECONDS;
  state.goBannerTimer = 0;
  state.raceTime = 0;
  state.elapsed = 0;
  state.paused = false;
  state.mode = opts.mode || 'countdown';
  return state;
}
