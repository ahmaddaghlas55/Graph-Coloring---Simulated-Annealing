// CONTROLLER
// All mouse/DOM handling lives here. Reads events, calls Model methods, tells View to redraw.
//
// Interaction rules (see instructions panel in HTML too):
//   MOVE mode (default): left-click empty space = add node. left-click + drag a node = move it.
//   CONNECT mode:        left-click a node, then another node = add edge between them.
//                         left-click near an edge = remove that edge.
//   PAINT mode:           left-click a node = apply the currently selected palette color.
//   ANY mode:             right-click a node = delete it.

class GraphController {
  constructor(model, view) {
    this.model = model;
    this.view = view;

    this.mode = 'move';          // 'move' | 'connect' | 'paint'
    this.selectedNode = null;    // first node picked while connecting an edge
    this.currentColor = '#e74c3c';

    this.dragIndex = null;       // index of node currently being dragged, or null
    this.dragMoved = false;      // did the mouse actually move during this drag?

    const canvas = this.view.canvas;
    canvas.addEventListener('mousedown', this.handleMouseDown.bind(this));
    canvas.addEventListener('mousemove', this.handleMouseMove.bind(this));
    canvas.addEventListener('mouseup', this.handleMouseUp.bind(this));
    canvas.addEventListener('click', this.handleClick.bind(this));
    canvas.addEventListener('contextmenu', this.handleRightClick.bind(this));

    document.getElementById('moveModeBtn').addEventListener('click', () => this.setMode('move'));
    document.getElementById('connectModeBtn').addEventListener('click', () => this.setMode('connect'));
    document.getElementById('paintModeBtn').addEventListener('click', () => this.setMode('paint'));

    document.getElementById('colorCount').addEventListener('change', () => this.buildPalette());
    document.getElementById('randomizeBtn').addEventListener('click', () => {
      this.model.randomizeColors(this.activePalette);
      this.refresh();
    });

    // Random Graph: wipes the current graph and builds a new random one sized to
    // whatever the canvas currently measures (CSS pixels, same space mouse coords use).
    // Nodes are kept out from under the fixed panel and instructions box via exclusion rects.
    document.getElementById('randomGraphBtn').addEventListener('click', () => {
      this.model.generateRandomGraph(canvas.clientWidth, canvas.clientHeight, null, this.getExclusionRects());
      this.selectedNode = null;
      this.refresh();
    });

    this.buildPalette();
    this.wireParamSliders();
  }

  setMode(mode) {
    this.mode = mode;
    this.selectedNode = null;
    ['moveModeBtn', 'connectModeBtn', 'paintModeBtn'].forEach(id => {
      document.getElementById(id).classList.remove('active');
    });
    document.getElementById(mode + 'ModeBtn').classList.add('active');
  }

  // Builds the color swatch buttons based on how many colors the user wants to use.
  buildPalette() {
    const fullPalette = ['#e74c3c', '#2ecc71', '#3498db', '#f1c40f', '#9b59b6', '#e67e22'];
    const count = parseInt(document.getElementById('colorCount').value, 10);
    const activeColors = fullPalette.slice(0, count);
    this.activePalette = activeColors; // remembered for the Randomize button

    const container = document.getElementById('palette');
    container.innerHTML = '';
    activeColors.forEach(color => {
      const swatch = document.createElement('div');
      swatch.className = 'swatch';
      swatch.style.backgroundColor = color;
      if (color === this.currentColor) swatch.classList.add('selected');
      swatch.addEventListener('click', () => {
        this.currentColor = color;
        document.querySelectorAll('.swatch').forEach(s => s.classList.remove('selected'));
        swatch.classList.add('selected');
      });
      container.appendChild(swatch);
    });

    // if the previously selected color got removed from the palette, default to the first one
    if (!activeColors.includes(this.currentColor)) {
      this.currentColor = activeColors[0];
      container.firstChild.classList.add('selected');
    }
  }

  // The SA parameter panel now uses <input type="range"> instead of number inputs.
  // This just keeps the little value readout next to each label in sync as you drag.
  // annealer.js will still read the raw .value off these same input ids later.
  wireParamSliders() {
    const sliders = [
      { inputId: 'initialTemp', labelId: 'initialTempVal', format: v => v },
      { inputId: 'coolingRate', labelId: 'coolingRateVal', format: v => parseFloat(v).toFixed(3) },
      { inputId: 'maxIterations', labelId: 'maxIterationsVal', format: v => v },
      { inputId: 'speed', labelId: 'speedVal', format: v => v }
    ];

    sliders.forEach(({ inputId, labelId, format }) => {
      const input = document.getElementById(inputId);
      const label = document.getElementById(labelId);
      if (!input || !label) return;
      label.textContent = format(input.value);
      input.addEventListener('input', () => {
        label.textContent = format(input.value);
      });
    });
  }

  // Returns the on-screen rects of the fixed panel and the instructions box, both padded
  // a bit, so nodes can be kept from being placed or dragged underneath either of them
  // (where they'd be invisible/unreachable since the canvas can't render "through" them).
  getExclusionRects(margin = 20) {
    return ['panel', 'instructions'].map(id => {
      const rect = document.getElementById(id).getBoundingClientRect();
      return {
        left: rect.left - margin,
        right: rect.right + margin,
        top: rect.top - margin,
        bottom: rect.bottom + margin
      };
    });
  }

  isUnderPanel(x, y) {
    return this.getExclusionRects().some(r => x > r.left && x < r.right && y > r.top && y < r.bottom);
  }

  getMousePos(event) {
    const rect = this.view.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  handleMouseDown(event) {
    if (event.button !== 0) return; // only left button starts drag/add/connect/paint
    const { x, y } = this.getMousePos(event);
    const nodeIndex = this.model.findNodeAt(x, y);

    if (this.mode === 'move') {
      if (nodeIndex !== null) {
        this.dragIndex = nodeIndex;
        this.dragMoved = false;
      } else {
        if (this.isUnderPanel(x, y)) return; // don't place a node where the panel covers it
        this.model.addNode(x, y);
        this.refresh();
      }
    }
  }

  handleMouseMove(event) {
    if (this.dragIndex === null) return;
    const { x, y } = this.getMousePos(event);
    if (this.isUnderPanel(x, y)) return; // stop right at the panel's edge instead of sliding under it
    this.model.moveNode(this.dragIndex, x, y);
    this.dragMoved = true;
    this.refresh();
  }

  handleMouseUp(event) {
    this.dragIndex = null;
    this.dragMoved = false;
  }

  // click fires after mouseup; used for connect/paint modes since those don't involve dragging.
  // 'move' mode is intentionally excluded here — it's fully handled in mousedown/mouseup
  // so that dragging doesn't also trigger a click side-effect.
  handleClick(event) {
    if (this.mode === 'move') return;
    if (this.dragMoved) return; // just finished a drag, ignore the trailing click

    const { x, y } = this.getMousePos(event);
    const nodeIndex = this.model.findNodeAt(x, y);

    if (this.mode === 'connect') {
      if (nodeIndex !== null) {
        if (this.selectedNode === null) {
          this.selectedNode = nodeIndex;
        } else {
          this.model.addEdge(this.selectedNode, nodeIndex);
          this.selectedNode = null;
        }
        this.refresh();
      } else {
        // clicked empty space / near an edge: try removing an edge there
        const edgeIndex = this.model.findEdgeAt(x, y);
        if (edgeIndex !== null) {
          this.model.removeEdge(edgeIndex);
          this.refresh();
        }
      }
    }

    else if (this.mode === 'paint') {
      if (nodeIndex !== null) {
        this.model.colorNode(nodeIndex, this.currentColor);
        this.refresh();
      }
    }
  }

  handleRightClick(event) {
    event.preventDefault(); // stop the browser context menu from popping up
    const { x, y } = this.getMousePos(event);
    const nodeIndex = this.model.findNodeAt(x, y);
    if (nodeIndex !== null) {
      this.model.removeNode(nodeIndex);
      this.selectedNode = null;
      this.refresh();
      return;
    }
    const edgeIndex = this.model.findEdgeAt(x, y);
    if (edgeIndex !== null) {
      this.model.removeEdge(edgeIndex);
      this.refresh();
    }
  }

  refresh() {
    this.view.render(this.model, this.selectedNode);
    this.view.renderConflictCount(this.model.countConflicts());
  }
}