// Stage a real photograph of the T480 on Kestro's showroom turntable: the
// machine cut out of its white studio, a soft light behind it, a lit disc it
// stands on with a fine rim, a contact shadow, all ending in the section's
// navy (#080f1d) well inside the 4:3 frame.
const sharp = require(process.argv[2]);
const [src, out, scaleArg] = process.argv.slice(3, 6);
const W = 1448,
  H = 1086,
  BG = [8, 15, 29];
const smooth = (t) => {
  t = Math.max(0, Math.min(1, t));
  return t * t * (3 - 2 * t);
};
async function cutout(file) {
  const { data, info } = await sharp(file)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info,
    n = w * h;
  const lum = new Float32Array(n),
    sat = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const r = data[i * 3],
      g = data[i * 3 + 1],
      b = data[i * 3 + 2];
    lum[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sat[i] = Math.max(r, g, b) - Math.min(r, g, b);
  }
  const LIGHT = 150,
    SAT = 22,
    bg = new Uint8Array(n),
    q = new Int32Array(n);
  let hd = 0,
    tl = 0;
  const push = (i) => {
    if (!bg[i] && lum[i] >= LIGHT && sat[i] <= SAT) {
      bg[i] = 1;
      q[tl++] = i;
    }
  };
  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }
  while (hd < tl) {
    const i = q[hd++],
      x = i % w,
      y = (i / w) | 0;
    if (x > 0) push(i - 1);
    if (x < w - 1) push(i + 1);
    if (y > 0) push(i - w);
    if (y < h - 1) push(i + w);
  }
  const o = Buffer.alloc(n * 4);
  let minX = w,
    maxX = 0,
    minY = h,
    maxY = 0;
  for (let i = 0; i < n; i++) {
    if (bg[i]) {
      const a = Math.max(0, Math.min(1, (247 - lum[i]) / (247 - LIGHT)));
      o[i * 4 + 3] = Math.round(Math.pow(a, 1.1) * 0.55 * 255);
    } else {
      o[i * 4] = data[i * 3];
      o[i * 4 + 1] = data[i * 3 + 1];
      o[i * 4 + 2] = data[i * 3 + 2];
      o[i * 4 + 3] = 255;
      const x = i % w,
        y = (i / w) | 0;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      if (bg[i]) continue;
      const nb = bg[i - 1] + bg[i + 1] + bg[i - w] + bg[i + w];
      if (nb >= 1 && lum[i] > 120)
        o[i * 4 + 3] = Math.round(255 * Math.max(0.35, (255 - lum[i]) / 135));
    }
  return { buf: o, w, h, box: { minX, maxX, minY, maxY } };
}
(async () => {
  const c = await cutout(src);
  const sw = c.box.maxX - c.box.minX + 1,
    sh = c.box.maxY - c.box.minY + 1;
  // One scale for every view: the same machine, the same size, turning.
  const s = Number(scaleArg);
  // The turntable, seen from the photographs' own camera height (about 17
  // degrees above the deck, so its depth is 0.3 of its width), and the
  // machine standing in its front half.
  const dcx = W / 2,
    dcy = Math.round(H * 0.69),
    drx = W * 0.4,
    dry = drx * 0.3;
  const baseY = Math.round(dcy + dry * 0.55);
  // Place the whole cutout so its solid part is centred and stands on baseY.
  const left = Math.round(W / 2 - (c.box.minX + sw / 2) * s);
  const top = Math.round(baseY - (c.box.maxY + 1) * s);
  const rw = Math.round(c.w * s),
    rh = Math.round(c.h * s);
  const machine = await sharp(c.buf, { raw: { width: c.w, height: c.h, channels: 4 } })
    .resize(rw, rh, { kernel: "lanczos3" })
    .sharpen({ sigma: 0.6, m1: 0.4, m2: 1.2 })
    .png()
    .toBuffer();
  const mw = sw * s;
  // Background: light behind, the turntable disc, its rim, dithered.
  const bg = Buffer.alloc(W * H * 3);
  let seed = 11;
  const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff - 0.5;
  const back = [26, 44, 86],
    disc = [20, 34, 70],
    rim = [134, 165, 255];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      let col = BG.slice();
      const db = Math.hypot((x - W / 2) / (W * 0.44), (y - H * 0.44) / (H * 0.4));
      const tb = Math.pow(smooth(1 - db), 1.5);
      col = col.map((v, k) => v + (back[k] - v) * tb);
      const dd = Math.hypot((x - dcx) / drx, (y - dcy) / dry);
      // The disc: a soft lit surface, brightest at its front.
      if (dd < 1.06) {
        const inside = smooth((1.0 - dd) / 0.06) * (0.55 + 0.45 * smooth((y - dcy) / dry + 0.5));
        col = col.map((v, k) => v + (disc[k] - v) * inside * 0.7);
        // The rim: a fine line on the front half, catching the light.
        const ring = Math.exp(-Math.pow(((dd - 1) * drx) / 1.6, 2));
        const front = smooth((y - dcy) / (dry * 0.9) + 0.35);
        col = col.map((v, k) => v + (rim[k] - v) * ring * front * 0.38);
      }
      const i = (y * W + x) * 3,
        nz = rnd();
      for (let k = 0; k < 3; k++) bg[i + k] = Math.max(0, Math.min(255, Math.round(col[k] + nz)));
    }
  // A blue back light: the machine's own outline, blurred, behind it.
  const alphaOnly = Buffer.alloc(c.w * c.h * 4);
  for (let i = 0; i < c.w * c.h; i++) {
    const solid = c.buf[i * 4 + 3] === 255 ? 1 : 0;
    alphaOnly[i * 4] = 46;
    alphaOnly[i * 4 + 1] = 82;
    alphaOnly[i * 4 + 2] = 255;
    alphaOnly[i * 4 + 3] = solid * 110;
  }
  const pad = 160;
  const halo = await sharp(alphaOnly, { raw: { width: c.w, height: c.h, channels: 4 } })
    .resize(rw, rh)
    .extend({
      top: pad,
      bottom: pad,
      left: pad,
      right: pad,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .blur(46)
    .png()
    .toBuffer();
  // The contact shadow where it meets the disc.
  const shadow = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="12"/></filter></defs><ellipse cx="${W / 2}" cy="${baseY - 16}" rx="${mw * 0.46}" ry="${dry * 0.2}" fill="#000" fill-opacity="0.62" filter="url(#b)"/></svg>`,
  );
  // Compose on a margin of navy round the frame, so layers that run past it
  // are simply cut off at the end.
  const M = 600;
  const flat = await sharp(bg, { raw: { width: W, height: H, channels: 3 } })
    .extend({ top: M, bottom: M, left: M, right: M, background: { r: BG[0], g: BG[1], b: BG[2] } })
    .composite([
      { input: halo, left: left - pad + M, top: top - pad - 14 + M, blend: "screen" },
      { input: shadow, left: M, top: M },
      { input: machine, left: left + M, top: top + M },
    ])
    .png()
    .toBuffer();
  await sharp(flat)
    .extract({ left: M, top: M, width: W, height: H })
    .webp({ quality: 90, smartSubsample: true })
    .toFile(out);
  console.log("staged", out, { s: s.toFixed(3), mw: Math.round(mw), baseY });
})();
