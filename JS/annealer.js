// ANNEALER
// Implements Simulated Annealing for graph coloring, following the Metropolis rule from
// Kose/Sonmez/Balaban's "Simulated Annealing Algorithm for Graph Coloring" and the
// delta-based conflict check used in the graphcoloring_mcmc C++ repo (delta_h).
//
// Knows about Model (data + conflict counting) but nothing about the DOM —
// main.js/controller.js wire Run/Pause/Reset and the parameter inputs to the methods here.

class SimulatedAnnealer {
  constructor(model) {
    this.model = model; //the graph data

    this.palette = []; //the list of allowed colors
    this.T = 0; // temperature
    this.T0 = 0; // starting temperature (used to show progress as T/T0)
    this.coolingRate = 0.95; // alpha
    this.maxIterations = 5000;
    this.iteration = 0;

    this.currentConflicts = 0; // H(x) for whatever the current coloring is
    this.bestConflicts = Infinity; //track the best H(x) seen so far --lower the better
    this.bestColoring = null; // snapshot: array of colors, one per node

    this.timer = null; // for play/pause
    this.running = false; //same as timer --for loop not algo

    // optional hooks main.js can set to react to progress without this file touching the DOM
    this.onStep = null; //for UI 
    this.onFinish = null;
  }

  // Called once per Run. Respects whatever is already drawn:
  //   - nodes you've already colored (by hand or via Randomize) are left untouched
  //   - only nodes still uncolored (null) get filled in randomly, so SA always has
  //     a full starting state to work with, without silently overwriting your work.
  init({ T0, coolingRate, maxIterations, palette }) { //to start fresh run
    this.T0 = T0;
    this.T = T0;
    this.coolingRate = coolingRate;
    this.maxIterations = maxIterations;
    this.palette = palette;
    this.iteration = 0;

    this.model.nodes.forEach(node => { //color empty nodes rand 
      if (node.color === null) {
        node.color = palette[Math.floor(Math.random() * palette.length)];
      }
    });

    this.currentConflicts = this.model.countConflicts(); //compute H(x) for the current coloring
    this.bestConflicts = this.currentConflicts; //first time give what we have 
    this.bestColoring = this.model.nodes.map(n => n.color);
  }

  // One SA iteration, using the delta-based (not full-recount) conflict check:
  //   1. neighbor move: pick a random node, propose a random *different* color for it
  //   2. delta = conflicts at that node AFTER the move - conflicts at that node BEFORE it
  //      (only the moved node's edges can possibly change, so this is enough — same
  //      trick as delta_h() in the C++ repo, no need to recount the whole graph)
  //   3. Metropolis rule: delta <= 0 always accepted; delta > 0 accepted with
  //      probability e^(-delta/T), so the search can escape local minima
  //   4. track best-so-far separately from the current (possibly worse) working state
  //   5. cool down: T *= coolingRate
  step() {
    if (this.model.nodes.length === 0) return;

    // pick a random node 
    const nodeIndex = Math.floor(Math.random() * this.model.nodes.length);
    const oldColor = this.model.nodes[nodeIndex].color;

    //give it a new color, must be different from the old one
    let newColor = this.palette[Math.floor(Math.random() * this.palette.length)];
    if (this.palette.length > 1) {
      while (newColor === oldColor) {
        newColor = this.palette[Math.floor(Math.random() * this.palette.length)];
      }
    }

    //counts conflicts only along this node's edges, not the whole graph
    const conflictsBefore = this.model.conflictsAt(nodeIndex);
    this.model.colorNode(nodeIndex, newColor);
    const conflictsAfter = this.model.conflictsAt(nodeIndex);
    const delta = conflictsAfter - conflictsBefore;

    //give the color or do the rand
    const accept = delta <= 0 || Math.random() < Math.exp(-delta / this.T);

    if (accept) { //If accepted: keep the new color
      this.currentConflicts += delta;
      if (this.currentConflicts < this.bestConflicts) {
        this.bestConflicts = this.currentConflicts;
        this.bestColoring = this.model.nodes.map(n => n.color);
      }
    } else { //If rejected: undo the speculative color change
      this.model.colorNode(nodeIndex, oldColor); // reject: revert the move
    }

    //Advance the iteration counter
    this.iteration++;
    this.T *= this.coolingRate;
  }

  // Stops early once a perfect coloring is found (0 conflicts is the best possible
  // outcome for this problem), or once max iterations / near-zero temperature is hit.
  isDone() { //the combined stopping condition
    return this.bestConflicts === 0 ||
           this.iteration >= this.maxIterations ||
           this.T < 0.001;
  }

  // Runs step() on a timer paced by speedMs so the Speed slider controls playback rate.
  //run this callback function repeatedly, 
  // once every speedMs milliseconds, forever, until something stops it
  start(speedMs) {
    if (this.running) return;
    this.running = true;

    this.timer = setInterval(() => {
      if (this.isDone()) {
        this.pause();
        this.applyBestColoring();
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