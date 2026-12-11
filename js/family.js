/* Three schematic panels: MHA, GQA and GT-MHA for 6 heads in 2 groups.
   Block area is drawn proportional to parameter cost: a d_model × d_h projection is a large block,
   a d_h × d_h head transformation is a small diamond (about 12× less area at d_model = 768, d_h = 64). */
(function () {
  const canvases = document.querySelectorAll(".family-canvas");
  if (!canvases.length) return;
  const colQ = "#5aa2ff", colK = "#b48cff", colV = "#4fd1b5";
  const groupCol = [LA.css("--base-a"), LA.css("--base-d")];
  const rand = LA.rng(11);
  const fixedM = Array.from({ length: 6 }, () => LA.lu((rand() - 0.5) * 2.2, (rand() - 0.5) * 1.2, (rand() - 0.5) * 1.2, (rand() - 0.5) * 2.2, 1, rand() < 0.3 ? -1 : 1).M);
  const rot = (a) => [Math.cos(a), -Math.sin(a), Math.sin(a), Math.cos(a)];

  function block(ctx, x, y, stripes, big = true) {
    const W = big ? 30 : 0, H = big ? 7 : 0;
    stripes.forEach((c, i) => {
      ctx.fillStyle = LA.rgba(c, 0.85);
      ctx.fillRect(x - W / 2, y - (stripes.length * (H + 2)) / 2 + i * (H + 2), W, H);
    });
  }
  function diamond(ctx, x, y, s, c) {
    ctx.fillStyle = c; ctx.beginPath();
    ctx.moveTo(x, y - s); ctx.lineTo(x + s, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s, y); ctx.closePath(); ctx.fill();
  }
  function line(ctx, x0, y0, x1, y1, a = 0.18, c = "#ffffff") {
    ctx.strokeStyle = LA.rgba(c, a); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x0, y0);
    const mx = (x0 + x1) / 2; ctx.bezierCurveTo(mx, y0, mx, y1, x1, y1); ctx.stroke();
  }
  function pulse(ctx, x0, y0, x1, y1, f, c) {
    const u = f, mx = (x0 + x1) / 2;
    const bx = (1 - u) ** 3 * x0 + 3 * (1 - u) ** 2 * u * mx + 3 * (1 - u) * u * u * mx + u ** 3 * x1;
    const by = (1 - u) ** 3 * y0 + 3 * (1 - u) ** 2 * u * y0 + 3 * (1 - u) * u * u * y1 + u ** 3 * y1;
    ctx.fillStyle = LA.rgba(c, 0.9); ctx.beginPath(); ctx.arc(bx, by, 2, 0, Math.PI * 2); ctx.fill();
  }

  function draw(canvas, t) {
    const kind = canvas.dataset.kind;
    const { ctx, w, h } = LA.setup(canvas);
    ctx.clearRect(0, 0, w, h);
    const xIn = 18, xBlk = w * 0.42, xHead = w - 34;
    const headY = (i) => 22 + i * ((h - 44) / 5) + (i >= 3 ? 6 : 0);
    const groupY = (g) => (headY(g * 3) + headY(g * 3 + 2)) / 2;

    // input tokens
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = LA.rgba("#ffffff", 0.5);
      ctx.fillRect(xIn - 4, h / 2 - 33 + i * 11, 8, 8);
    }
    ctx.fillStyle = LA.css("--text-3"); ctx.font = "italic 13px " + LA.css("--serif");
    ctx.fillText("x", xIn - 3, h / 2 + 46);

    const ph = (t * 0.45) % 1;

    if (kind === "mha") {
      for (let i = 0; i < 6; i++) {
        const y = headY(i), g = i < 3 ? 0 : 1;
        line(ctx, xIn + 6, h / 2, xBlk - 16, y); line(ctx, xBlk + 16, y, xHead - 18, y, 0.25, groupCol[g]);
        block(ctx, xBlk, y, [colQ, colK, colV]);
        pulse(ctx, xIn + 6, h / 2, xBlk - 16, y, (ph + i * 0.13) % 1, "#ffffff");
        LA.drawGrid(ctx, LA.mul(rot(t * (0.2 + 0.07 * i) + i), fixedM[i]), xHead, y, 10, { color: groupCol[g], n: 2, gridAlpha: 0.25, circleWidth: 1.4, axes: false });
      }
    } else if (kind === "gqa") {
      for (let g = 0; g < 2; g++) {
        const ky = groupY(g);
        line(ctx, xIn + 6, h / 2, xBlk - 16, ky);
        block(ctx, xBlk + 22, ky, [colK, colV]);
        for (let k = 0; k < 3; k++) {
          const i = g * 3 + k, y = headY(i);
          line(ctx, xIn + 6, h / 2, xBlk - 40, y);
          block(ctx, xBlk - 22, y, [colQ]);
          line(ctx, xBlk + 40, ky, xHead - 18, y, 0.25, groupCol[g]);
          pulse(ctx, xIn + 6, h / 2, xBlk - 40, y, (ph + i * 0.13) % 1, "#ffffff");
          LA.drawGrid(ctx, LA.mul(rot(t * (0.2 + 0.07 * i) + i), fixedM[i]), xHead, y, 10, { color: groupCol[g], n: 2, gridAlpha: 0.25, circleWidth: 1.4, axes: false });
        }
      }
    } else {
      for (let g = 0; g < 2; g++) {
        const by = groupY(g), ay = headY(g * 3 + 1);
        line(ctx, xIn + 6, h / 2, xBlk - 16, by);
        block(ctx, xBlk, by, [colQ, colK, colV]);
        pulse(ctx, xIn + 6, h / 2, xBlk - 16, by, (ph + g * 0.4) % 1, "#ffffff");
        for (let k = 0; k < 3; k++) {
          const i = g * 3 + k, y = headY(i);
          const M = k === 1 ? LA.I : LA.lu(0.8 * LA.wave(t * 0.9, i * 1.7), 0.4 * LA.wave(t, i * 2.3), 0.4 * LA.wave(t * 0.8, i + 4), 0.8 * LA.wave(t * 0.7, i * 3.1)).M;
          line(ctx, xBlk + 16, by, xHead - 18, y, 0.25, groupCol[g]);
          if (k !== 1) {
            const dx = xHead - 40, dy = (by + y) / 2 + (y - by) * 0.35;
            diamond(ctx, dx, dy, 4.5, LA.rgba(groupCol[g], 0.95));
            ctx.fillStyle = LA.css("--text-3"); ctx.font = "italic 11px " + LA.css("--serif");
            ctx.fillText("M", dx - 20, dy + 4);
          }
          LA.drawGrid(ctx, M, xHead, y, 10, { color: k === 1 ? "#ffffff" : groupCol[g], n: 2, gridAlpha: 0.25, circleWidth: 1.4, axes: false });
        }
      }
    }
  }

  canvases.forEach((c) => {
    if (LA.reducedMotion) { draw(c, 1); return; }
    LA.animateWhenVisible(c, (t) => draw(c, t));
  });
})();
