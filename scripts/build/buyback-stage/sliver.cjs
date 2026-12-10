// The closing photo shows only a strip of screen between lid and keyboard.
// Recolour the bright or coloured pixels of that strip to the brand screen's
// blues by their lightness, so it reads as the same screen seen edge on.
const sharp = require(process.argv[2]);
const [src, out] = process.argv.slice(3, 5);
const poly = [
  [98, 471],
  [350, 487],
  [700, 505],
  [1026, 577],
  [1026, 581],
  [900, 568],
  [700, 552],
  [560, 547],
  [520, 551],
  [500, 547],
  [350, 526],
  [200, 500],
  [98, 477],
];
const inPoly = (x, y) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i],
      [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const DARK = [6, 14, 38],
  MID = [30, 64, 255],
  LIGHT = [205, 220, 255];
(async () => {
  const { data, info } = await sharp(src).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const soft = await sharp(src).removeAlpha().blur(4).raw().toBuffer();
  const W = info.width;
  let n = 0;
  for (let y = 460; y < 620; y++)
    for (let x = 80; x < 1070; x++) {
      if (!inPoly(x + 0.5, y + 0.5)) continue;
      const i = (y * W + x) * 3,
        r = data[i],
        g = data[i + 1],
        b = data[i + 2];
      const mx = Math.max(r, g, b),
        mn = Math.min(r, g, b),
        l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      // How much of this pixel is screen: all of a coloured or light one, a
      // share of an edge pixel that the black lid darkens.
      const w = mx - mn > 18 ? 1 : Math.max(0, Math.min(1, (l - 34) / 70));
      if (!w) continue;
      // The screen seen edge on: a smooth blue that falls off to the right,
      // shaded a little by the photograph's own light.
      const k = Math.max(0, Math.min(1, (x - 98) / (1026 - 98)));
      const base =
        k < 0.5
          ? mix([36, 66, 196], [26, 48, 150], k / 0.5)
          : mix([26, 48, 150], [10, 20, 58], (k - 0.5) / 0.5);
      const ls = 0.2126 * soft[i] + 0.7152 * soft[i + 1] + 0.0722 * soft[i + 2];
      const shade = 0.86 + 0.28 * (ls / 255 - 0.5);
      let c = base.map((v) => Math.min(255, v * shade));
      if (ls > 215) c = mix(c, LIGHT, Math.min(1, (ls - 215) / 40) * 0.35);
      c = mix([r, g, b], c, w);
      data[i] = Math.round(c[0]);
      data[i + 1] = Math.round(c[1]);
      data[i + 2] = Math.round(c[2]);
      n++;
    }
  await sharp(data, { raw: { width: W, height: info.height, channels: 3 } })
    .png()
    .toFile(out);
  console.log("recoloured", n, "pixels");
})();
