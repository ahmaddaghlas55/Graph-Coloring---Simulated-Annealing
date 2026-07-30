// ANNEALER
// Implements Simulated Annealing for the graph coloring problem.
// Knows about Model (data + conflict counting), but nothing about the DOM/controls —
// main.js wires Run/Pause/Reset buttons and the parameter sliders to the methods here.

class SimulatedAnnealer {
  constructor(model) {
    this.model = model;

    this.palette = [];        // candidate colors the annealer is allowed to use
    this.T = 0;                // current temperature
    this.T0 = 0;                // initial temperature (kept so progress can be shown as T / T0)
    this.coolingRate = 0.95;
    this.maxIterations = 5000;
    this.iteration = 0;

    this.currentConflicts = 0;
    this.bestConflicts = Infinity;
    this.bestColoring = null;   // snapshot (array of colors, one per node) of the best state seen

    this.timer = null;
    this.running = false;

    // optional hooks main.js can set to react to progress without this file touching the DOM
    this.onStep = null;   // called with getState() after every step
    this.onFinish = null; // called with getState() once the run stops (max iterations or T ~ 0)
  }

  // Called once per Run (after a Reset, or on first Run). Picks a fresh random initial
  // solution — the "initial solution" step the assignment requires before annealing starts.
  init({ T0, coolingRate, maxIterations, palette }) {
    this.T0 = T0;
    this.T = T0;
    this.coolingRate = coolingRate;
    this.maxIterations = maxIterations;
    this.palette = palette;
    this.iteration = 0;

    this.model.randomizeColors(this.palette);
    this.currentConflicts = this.model.countConflicts();
    this.bestConflicts = this.currentConflicts;
    this.bestColoring = this.model.nodes.map(n => n.color);
  }

  // One SA iteration:
  //   1. neighbor move: pick a random node, propose a random *different* color for it
  //   2. Metropolis rule: always accept improvements/sideways moves, sometimes accept
  //      worsening moves with probability e^(-delta / T) so the search can escape local minima
  //   3. track best-so-far separately from the current (possibly worse) working state
  //   4. cool down: T *= coolingRate
  step() {
    if (this.model.nodes.length === 0) return;

    const nodeIndex = Math.floor(Math.random() * this.model.nodes.length);
    const oldColor = this.model.nodes[nodeIndex].color;

    let newColor = this.palette[Math.floor(Math.random() * this.palette.length)];
    if (this.palette.length > 1) {
      while (newColor === oldColor) {
        newColor = this.palette[Math.floor(Math.random() * this.palette.length)];
      }
    }

    this.model.colorNode(nodeIndex, newColor);
    const newConflicts = this.model.countConflicts();
    const delta = newConflicts - this.currentConflicts;

    const accept = delta <= 0 || Math.random() < Math.exp(-delta / this.T);

    if (accept) {
      this.currentConflicts = newConflicts;
      if (newConflicts < this.bestConflicts) {
        this.bestConflicts = newConflicts;
        this.bestColoring = this.model.nodes.map(n => n.color);
      }
    } else {
      this.model.colorNode(nodeIndex, oldColor); // reject: revert the move
    }

    this.iteration++;
    this.T *= this.coolingRate;
  }

  isDone() {
    return this.iteration >= this.maxIterations || this.T < 0.001;
  }

  // Runs step() on a timer paced by speedMs (milliseconds between steps) so the
  // Speed slider controls how fast the visualization plays out.
  start(speedMs) {
    if (this.running) return;
    this.running = true;

    this.timer = setInterval(() => {
      if (this.isDone()) {
        this.pause();
        if (this.onFinish) this.onFinish(this.getState());
        return;
      }
      this.step();
      if (this.onStep) this.onStep(this.getState());
    }, speedMs);
  }

  pause() {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  // Snaps the model's coloring to the best one seen so far, so the canvas reflects the
  // best answer found rather than wherever the last accepted move happened to land.
  applyBestColoring() {
    if (!this.bestColoring) return;
    this.bestColoring.forEach((color, i) => {
      if (this.model.nodes[i]) this.model.nodes[i].color = color;
    });
  }

  getState() {
    return {
      T: this.T,
      T0: this.T0,
      iteration: this.iteration,
      maxIterations: this.maxIterations,
      currentConflicts: this.currentConflicts,
      bestConflicts: this.bestConflicts
    };
  }
}