// VIEW
// Only draws. Never touches data or events.

class GraphView {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext('2d');
    this.resizeToFullScreen();
    window.addEventListener('resize', () => this.resizeToFullScreen());
  }

  resizeToFullScreen() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  render(model, selectedIndex = null) {
    const ctx = this.ctx;

    // Clear instead of filling a solid color — the dark background + grid lines are
    // drawn by CSS on the <canvas> element itself, so clearing lets them show through.
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // edges — conflicting edges (same color both ends) draw in red so problems pop out
    model.edges.forEach(edge => {
      const a = model.nodes[edge.from];
      const b = model.nodes[edge.to];
      const conflict = a.color !== null && a.color === b.color;

      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = conflict ? 'rgba(255, 92, 92, 0.85)' : 'rgba(242, 233, 220, 0.28)';
      ctx.lineWidth = conflict ? 2.4 : 1.6;
      ctx.stroke();
    });

    // nodes
    model.nodes.forEach((node, i) => {
      ctx.beginPath();
      ctx.arc(node.x, node.y, 15, 0, Math.PI * 2);

      if (node.color === null) {
        // hollow / uncolored: no fill, dashed outline so "still needs a color" reads
        // at a glance instead of just looking like an empty circle.
        ctx.fillStyle = 'transparent';
        ctx.fill();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = 'rgba(242, 233, 220, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = node.color;
        ctx.fill();

        ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // selection ring — drawn on top, doesn't affect the node's own fill/stroke above
      if (i === selectedIndex) {
        ctx.beginPath();
        ctx.arc(node.x, node.y, 20, 0, Math.PI * 2);
        ctx.strokeStyle = '#4fb0ff';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.fillStyle = node.color === null ? 'rgba(242, 233, 220, 0.8)' : 'rgba(0, 0, 0, 0.55)';
      ctx.font = "600 11px 'JetBrains Mono', monospace";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(i, node.x, node.y);
    });
  }

  renderConflictCount(count) {
    const conflictCount = document.getElementById('conflictCount');
    if (conflictCount) conflictCount.innerText = count;
    const roConf = document.getElementById('roConf');
    if (roConf) roConf.innerText = count;
  }
}