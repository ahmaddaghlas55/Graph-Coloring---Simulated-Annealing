
class SimulatedAnnealer {
  constructor(model) {
    this.model = model;

    this.onStep = null;   // (state) => {}  called after every iteration, for live UI updates
    this.onFinish = null; // (state) => {}  called once when a run reaches maxIterations

    this.timer = null;    // setTimeout handle for the running loop, or null when paused/idle
    this.running = false;
  }

  // Starts a brand-new run: fresh random initial coloring, temperature reset to T0,
  // and a clean slate for tracking the best solution found so far.
  // params: { T0, coolingRate, maxIterations, palette }
  init({ T0, coolingRate, maxIterations, palette }) {
    this.T0 = T0;
    this.coolingRate = coolingRate;
    this.maxIterations = maxIterations;
    this.palette = palette;

    this.T = T0;
    this.iteration = 0;

    // "Initial Solution" step required by the assignment: every vertex gets a random
    // color from the palette before annealing begins.
    //this.model.randomizeColors(palette);

    this.currentConflicts = this.model.countConflicts();

    // Best solution seen so far, snapshotted as a plain array of colors (not live node
    // refs) so it survives further mutation of the model while annealing keeps running.
    this.bestConflicts = this.currentConflicts;
    this.bestColoring = this._snapshotColors();
  }

  // Runs (or resumes) the annealing loop. delayMs is the pause between iterations —
  // the "Speed (ms/step)" slider — so the UI has time to redraw and stay responsive.
  start(delayMs = 20) {
    if (this.running) return;
    this.running = true;
    this._loop(delayMs);
  }

  // Stops the loop without discarding progress — start() picks up again from here.
  pause() {
    this.running = false;
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  // Copies the best coloring found back onto the live model. Called once a run finishes
  // so the graph on screen matches the best solution found, not wherever the random
  // walk (which can wander uphill) happened to end up.
  applyBestColoring() {
    this.model.nodes.forEach((node, i) => {
      node.color = this.bestColoring[i];
    });
  }

  _snapshotColors() {
    return this.model.nodes.map(node => node.color);
  }

  _loop(delayMs) {
    if (!this.running) return;

    this._step();

    if (this.iteration >= this.maxIterations) {
      this.running = false;
      this.timer = null;
      if (this.onFinish) this.onFinish(this._state());
      return;
    }

    this.timer = setTimeout(() => this._loop(delayMs), delayMs);
  }

  // One SA iteration: propose a random recoloring of a single vertex, then accept it
  // outright if it doesn't make things worse, or accept it anyway with probability
  // exp(-delta/T) if it does — letting the search escape local minima while T is high,
  // and settle down as T cools.
  _step() {
    const nodeIndex = Math.floor(Math.random() * this.model.nodes.length);
    const oldColor = this.model.nodes[nodeIndex].color;
    const newColor = this.palette[Math.floor(Math.random() * this.palette.length)];

    if (newColor !== oldColor) {
      const beforeConflicts = this.currentConflicts;

      this.model.colorNode(nodeIndex, newColor);
      const afterConflicts = this.model.countConflicts();
      const delta = afterConflicts - beforeConflicts;

      const accept = delta <= 0 || Math.random() < Math.exp(-delta / this.T);

      if (accept) {
        this.currentConflicts = afterConflicts;
      } else {
        this.model.colorNode(nodeIndex, oldColor); // reject: revert the move
      }
    }

    if (this.currentConflicts < this.bestConflicts) {
      this.bestConflicts = this.currentConflicts;
      this.bestColoring = this._snapshotColors();
    }

    this.iteration++;
    this.T *= this.coolingRate;

    if (this.onStep) this.onStep(this._state());
  }

  _state() {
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