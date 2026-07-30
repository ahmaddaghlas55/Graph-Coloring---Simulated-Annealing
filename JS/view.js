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

  render(model) {
    const ctx = this.ctx;

    // dark background
    ctx.fillStyle = '#1e1e1e';
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // edges
    ctx.strokeStyle = '#888888';
    ctx.lineWidth = 2;
    model.edges.forEach(edge => {
      const a = model.nodes[edge.from];
      const b = model.nodes[edge.to];
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    });

    // nodes
    model.nodes.forEach((node, i) => {
      ctx.beginPath();
      ctx.arc(node.x, node.y, 15, 0, Math.PI * 2);
      if (node.color === null) {
        ctx.fillStyle = '#1e1e1e'; // matches background = looks hollow
      } else {
        ctx.fillStyle = node.color;
      }
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '12px Arial';
      ctx.fillText(i, node.x - 4, node.y + 4);
    });
  }

  renderConflictCount(count) {
    document.getElementById('conflictCount').innerText = count;
  }
}