// MODEL
// Pure data + rules. Knows nothing about canvas, mouse, or colors palette UI.

class GraphModel {
  constructor() {
    this.nodes = []; // each node: { x, y, color }
    this.edges = []; // each edge: { from, to }  (indexes into nodes[])
  }

  // color is null until the user paints it or hits Randomize — makes it obvious
  // at a glance which nodes still need a color.
  addNode(x, y, color = null) {
    this.nodes.push({ x, y, color });
  }

  // Assigns every node a random color from the given palette (array of hex strings).
  // This is the "Initial Solution" step the assignment requires before annealing starts.
  randomizeColors(palette) {
    this.nodes.forEach(node => {
      node.color = palette[Math.floor(Math.random() * palette.length)];
    });
  }

  // Clears the current graph and builds a random one from scratch: a handful of nodes
  // scattered across the canvas, connected first by a random spanning tree (guarantees
  // the graph is connected, so the coloring problem isn't trivially conflict-free),
  // then a few extra random edges sprinkled on top for more interesting conflicts.
  // excludeRects (optional): array of {left, right, top, bottom} — nodes won't be placed
  // inside any of them, used so random nodes never land underneath fixed UI elements
  // like the control panel or the instructions box.
  generateRandomGraph(width, height, nodeCount = null, excludeRects = null) {
    this.nodes = [];
    this.edges = [];

    const count = nodeCount || (5 + Math.floor(Math.random() * 4)); // 5..8 nodes
    const margin = 60;

    const insideExclude = (x, y) =>
      excludeRects &&
      excludeRects.some(r => x > r.left && x < r.right && y > r.top && y < r.bottom);

    const randomPoint = () => {
      let x, y, attempts = 0;
      do {
        x = margin + Math.random() * Math.max(1, width - margin * 2);
        y = margin + Math.random() * Math.max(1, height - margin * 2);
        attempts++;
      } while (insideExclude(x, y) && attempts < 50);
      return { x, y };
    };

    for (let i = 0; i < count; i++) {
      const { x, y } = randomPoint();
      this.addNode(x, y);
    }

    // random spanning tree
    const order = [...Array(count).keys()];
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    for (let i = 1; i < order.length; i++) {
      const parent = order[Math.floor(Math.random() * i)];
      this.addEdge(parent, order[i]);
    }

    // extra random edges on top of the tree
    const extra = Math.floor(count / 2);
    for (let i = 0; i < extra; i++) {
      const a = Math.floor(Math.random() * count);
      const b = Math.floor(Math.random() * count);
      this.addEdge(a, b);
    }
  }

  // Removes a node and any edges touching it.
  // Because edges store indexes, removing a node shifts every later index down by one,
  // so we have to fix up the remaining edges after deleting.
  removeNode(index) {
    this.nodes.splice(index, 1);

    this.edges = this.edges
      .filter(e => e.from !== index && e.to !== index) // drop edges touching the removed node
      .map(e => ({
        from: e.from > index ? e.from - 1 : e.from,
        to: e.to > index ? e.to - 1 : e.to
      }));
  }

  moveNode(index, x, y) {
    this.nodes[index].x = x;
    this.nodes[index].y = y;
  }

  addEdge(fromIndex, toIndex) {
    if (fromIndex === toIndex) return;
    const exists = this.edges.some(e =>
      (e.from === fromIndex && e.to === toIndex) ||
      (e.from === toIndex && e.to === fromIndex)
    );
    if (!exists) this.edges.push({ from: fromIndex, to: toIndex });
  }

  removeEdge(index) {
    this.edges.splice(index, 1);
  }

  colorNode(index, color) {
    this.nodes[index].color = color;
  }

  // Returns node index under (x, y), or null
  findNodeAt(x, y) {
    for (let i = 0; i < this.nodes.length; i++) {
      const dx = this.nodes[i].x - x;
      const dy = this.nodes[i].y - y;
      if (Math.sqrt(dx * dx + dy * dy) < 15) return i;
    }
    return null;
  }

  // Returns edge index near (x, y), or null.
  // Uses point-to-line-segment distance.
  findEdgeAt(x, y) {
    for (let i = 0; i < this.edges.length; i++) {
      const a = this.nodes[this.edges[i].from];
      const b = this.nodes[this.edges[i].to];
      if (this._distanceToSegment(x, y, a.x, a.y, b.x, b.y) < 6) return i;
    }
    return null;
  }

  _distanceToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const lengthSq = dx * dx + dy * dy;
    let t = lengthSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lengthSq;
    t = Math.max(0, Math.min(1, t));
    const nearX = ax + t * dx, nearY = ay + t * dy;
    return Math.sqrt((px - nearX) ** 2 + (py - nearY) ** 2);
  }

  countConflicts() {
    let conflicts = 0;
    this.edges.forEach(edge => {
      const colorA = this.nodes[edge.from].color;
      const colorB = this.nodes[edge.to].color;
      if (colorA !== null && colorA === colorB) conflicts++;
    });
    return conflicts;
  }

  // Counts conflicts touching ONE node only, using its color as-is right now.
  // This is what lets the annealer compute a "delta" cheaply: call this before
  // and after a hypothetical recolor, instead of recounting every edge in the graph
  // (mirrors delta_h() in the graphcoloring_mcmc repo).
  conflictsAt(nodeIndex) {
    let conflicts = 0;
    const myColor = this.nodes[nodeIndex].color;
    if (myColor === null) return 0;

    this.edges.forEach(edge => {
      if (edge.from === nodeIndex || edge.to === nodeIndex) {
        const otherIndex = edge.from === nodeIndex ? edge.to : edge.from;
        if (this.nodes[otherIndex].color === myColor) conflicts++;
      }
    });
    return conflicts;
  }
}