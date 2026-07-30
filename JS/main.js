// MAIN
// Wires Model + View + Controller + Annealer together and connects the
// SA parameter panel (Run/Pause/Reset + sliders + temperature gauge + best-result output).

const model = new GraphModel();
const view = new GraphView('canvas');
const controller = new GraphController(model, view);
const annealer = new SimulatedAnnealer(model);

view.render(model);
view.renderConflictCount(model.countConflicts());

const runBtn = document.getElementById('runBtn');
const pauseBtn = document.getElementById('pauseBtn');
const resetBtn = document.getElementById('resetBtn');

const initialTempInput = document.getElementById('initialTemp');
const coolingRateInput = document.getElementById('coolingRate');
const maxIterationsInput = document.getElementById('maxIterations');
const speedInput = document.getElementById('speed');

const gaugeFill = document.getElementById('gaugeFill');
const gaugeGlow = document.getElementById('gaugeGlow');
const roTemp = document.getElementById('roTemp');
const roIter = document.getElementById('roIter');
const bestConflictsEl = document.getElementById('bestConflicts');

// annealer.js exists now, so the buttons no longer need to stay disabled
runBtn.disabled = false;
pauseBtn.disabled = true;
resetBtn.disabled = false;

let hasStarted = false; // false = next Run should pick a fresh random initial solution

function currentParams() {
  return {
    T0: parseFloat(initialTempInput.value),
    coolingRate: parseFloat(coolingRateInput.value),
    maxIterations: parseInt(maxIterationsInput.value, 10),
    palette: controller.activePalette
  };
}

// Colors the gauge fill hot -> cold as temperature drops, matching the ember/cool
// theme used everywhere else in the panel.
function gaugeColorFor(frac) {
  if (frac > 0.66) return '#ffb347';
  if (frac > 0.33) return '#ff7a29';
  return '#4fb0ff';
}

function updateGauge(state) {
  if (!state) {
    gaugeFill.style.height = '100%';
    gaugeFill.style.background = '#ff7a29';
    gaugeGlow.style.boxShadow = '0 0 16px 2px rgba(255,122,41,0.4) inset';
    roTemp.textContent = '—';
    roIter.textContent = '0 / 0';
    return;
  }

  const frac = Math.max(0, Math.min(1, state.T / state.T0));
  const color = gaugeColorFor(frac);
  gaugeFill.style.height = (frac * 100).toFixed(1) + '%';
  gaugeFill.style.background = color;
  gaugeGlow.style.boxShadow = `0 0 16px 2px ${color}88 inset`;

  roTemp.textContent = state.T.toFixed(3);
  roIter.textContent = `${state.iteration} / ${state.maxIterations}`;
}

function updateBestOutput(state) {
  bestConflictsEl.textContent = state ? state.bestConflicts : '—';
}

annealer.onStep = (state) => {
  view.render(model);
  view.renderConflictCount(state.currentConflicts);
  updateGauge(state);
  updateBestOutput(state);
};

annealer.onFinish = (state) => {
  annealer.applyBestColoring();
  view.render(model);
  view.renderConflictCount(model.countConflicts());
  updateGauge(state);
  updateBestOutput(state);

  runBtn.disabled = false;
  pauseBtn.disabled = true;
  hasStarted = false; // next Run starts a brand new random initial solution
};

runBtn.addEventListener('click', () => {
  if (model.nodes.length === 0) return; // nothing to color yet

  if (!hasStarted) {
    annealer.init(currentParams());
    hasStarted = true;
  }

  annealer.start(parseInt(speedInput.value, 10));
  runBtn.disabled = true;
  pauseBtn.disabled = false;
});

pauseBtn.addEventListener('click', () => {
  annealer.pause();
  runBtn.disabled = false;
  pauseBtn.disabled = true;
});

resetBtn.addEventListener('click', () => {
  annealer.pause();
  hasStarted = false;

  runBtn.disabled = false;
  pauseBtn.disabled = true;

  updateGauge(null);
  updateBestOutput(null);
  view.render(model);
  view.renderConflictCount(model.countConflicts());
});