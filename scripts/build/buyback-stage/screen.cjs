// Put Kestro's screen into a photographed laptop screen, perspective-correct.
// The texture: deep navy, two soft blue lights, the K mark, a glass sheen.
// The quad is the screen's four corners in the photo (TL, TR, BR, BL).
const sharp = require(process.argv[2]);
const [src, out, quadJson, growArg] = process.argv.slice(3, 7);
const GROW = Number(growArg || 1.2);
const quad = JSON.parse(quadJson);
const TW = 1600,
  TH = 900;
const texSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${TW}" height="${TH}" viewBox="0 0 ${TW} ${TH}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0d1b3d"/><stop offset="1" stop-color="#040915"/>
    </linearGradient>
    <radialGradient id="g1" cx="0.30" cy="0.78" r="0.75">
      <stop offset="0" stop-color="#1e40ff" stop-opacity="0.62"/><stop offset="1" stop-color="#1e40ff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="g2" cx="0.82" cy="0.18" r="0.55">
      <stop offset="0" stop-color="#6690f9" stop-opacity="0.30"/><stop offset="1" stop-color="#6690f9" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sheen" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.10"/><stop offset="0.42" stop-color="#ffffff" stop-opacity="0.03"/><stop offset="0.43" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="${TW}" height="${TH}" fill="url(#bg)"/>
  <rect width="${TW}" height="${TH}" fill="url(#g1)"/>
  <rect width="${TW}" height="${TH}" fill="url(#g2)"/>
  <g transform="translate(${TW / 2 - 99} ${TH / 2 - 87}) scale(1.74)" fill="#ffffff">
    <path d="M0 0 H34 V44 L22 100 H0 Z"/><path d="M36 52 L60 0 H114 L67 52 Z"/><path d="M67 52 L114 100 H56 L36 52 Z" opacity="0.72"/>
  </g>
  <rect width="${TW}" height="${TH}" fill="url(#sheen)"/>
</svg>`;
function homography(srcPts, dstPts) {
  // Solve for H mapping src (x,y) -> dst (u,v): 8 unknowns.
  const A = [],
    b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = srcPts[i],
      [u, v] = dstPts[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    [b[c], b[p]] = [b[p], b[c]];
    for (let r = 0; r < 8; r++)
      if (r !== c) {
        const f = A[r][c] / A[c][c];
        for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k];
        b[r] -= f * b[c];
      }
  }
  const h = b.map((v, i) => v / A[i][i]);
  return (x, y) => {
    const w = h[6] * x + h[7] * y + 1;
    return [(h[0] * x + h[1] * y + h[2]) / w, (h[3] * x + h[4] * y + h[5]) / w];
  };
}
(async () => {
  const tex = await sharp(Buffer.from(texSvg)).removeAlpha().raw().toBuffer();
  const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width,
    H = info.height;
  // Grow the quad by a pixel so the old picture's edge does not fringe.
  const cx = quad.reduce((s, p) => s + p[0], 0) / 4,
    cy = quad.reduce((s, p) => s + p[1], 0) / 4;
  const grown = quad.map(([x, y]) => {
    const d = Math.hypot(x - cx, y - cy);
    return [x + ((x - cx) / d) * GROW, y + ((y - cy) / d) * GROW];
  });
  const toTex = homography(grown, [
    [0, 0],
    [TW, 0],
    [TW, TH],
    [0, TH],
  ]);
  const xs = grown.map((p) => p[0]),
    ys = grown.map((p) => p[1]);
  const x0 = Math.floor(Math.min(...xs)),
    x1 = Math.ceil(Math.max(...xs)),
    y0 = Math.floor(Math.min(...ys)),
    y1 = Math.ceil(Math.max(...ys));
  const sample = (u, v) => {
    const x = Math.min(TW - 1.001, Math.max(0, u - 0.5)),
      y = Math.min(TH - 1.001, Math.max(0, v - 0.5));
    const xi = x | 0,
      yi = y | 0,
      fx = x - xi,
      fy = y - yi,
      o = [0, 0, 0];
    for (const [dx, dy, wt] of [
      [0, 0, (1 - fx) * (1 - fy)],
      [1, 0, fx * (1 - fy)],
      [0, 1, (1 - fx) * fy],
      [1, 1, fx * fy],
    ]) {
      const i = ((yi + dy) * TW + xi + dx) * 3;
      o[0] += tex[i] * wt;
      o[1] += tex[i + 1] * wt;
      o[2] += tex[i + 2] * wt;
    }
    return o;
  };
  const N = 4;
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      let cov = 0;
      const acc = [0, 0, 0];
      for (let sy = 0; sy < N; sy++)
        for (let sx = 0; sx < N; sx++) {
          const [u, v] = toTex(x + (sx + 0.5) / N, y + (sy + 0.5) / N);
          if (u >= 0 && u <= TW && v >= 0 && v <= TH) {
            cov++;
            const c = sample(u, v);
            acc[0] += c[0];
            acc[1] += c[1];
            acc[2] += c[2];
          }
        }
      if (!cov) continue;
      const a = cov / (N * N),
        i = (y * W + x) * 3;
      for (let k = 0; k < 3; k++)
        data[i + k] = Math.round(data[i + k] * (1 - a) + (acc[k] / cov) * a);
    }
  // The old picture's coloured edge, just outside the new screen, goes to the
  // bezel's grey: same lightness, no colour.
  const inside = (x, y) => {
    const [u, v] = toTex(x, y);
    return u >= 0 && u <= TW && v >= 0 && v <= TH;
  };
  for (let y = y0 - 5; y <= y1 + 5; y++)
    for (let x = x0 - 5; x <= x1 + 5; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H || inside(x + 0.5, y + 0.5)) continue;
      let near = false;
      for (const [dx, dy] of [
        [-4, 0],
        [4, 0],
        [0, -4],
        [0, 4],
        [-3, -3],
        [3, 3],
        [-3, 3],
        [3, -3],
      ])
        if (inside(x + 0.5 + dx, y + 0.5 + dy)) {
          near = true;
          break;
        }
      if (!near) continue;
      const i = (y * W + x) * 3,
        r = data[i],
        g = data[i + 1],
        b = data[i + 2];
      const mx = Math.max(r, g, b),
        mn = Math.min(r, g, b);
      if (mx - mn > 18) {
        const l = Math.round(0.3 * r + 0.59 * g + 0.11 * b);
        const grey = Math.min(l, 70);
        data[i] = grey;
        data[i + 1] = grey;
        data[i + 2] = grey + 2;
      }
    }
  await sharp(data, { raw: { width: W, height: H, channels: 3 } })
    .png()
    .toFile(out);
  console.log("screen", out);
})();
