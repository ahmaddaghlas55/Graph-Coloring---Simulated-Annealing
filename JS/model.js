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
}