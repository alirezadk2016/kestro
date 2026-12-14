import qrcode from "qrcode-generator";

/*
 * A QR code drawn as one SVG path (14 December 2026), for the authenticator's
 * set-up. Dark modules on white with the four-module quiet zone the standard
 * asks for, so a phone's camera reads it on the panel's navy.
 */
export default function QrCode({ text, label, size = 200 }: { text: string; label: string; size?: number }) {
  const code = qrcode(0, "M");
  code.addData(text);
  code.make();
  const count = code.getModuleCount();
  const quiet = 4;
  let path = "";
  for (let row = 0; row < count; row += 1)
    for (let col = 0; col < count; col += 1)
      if (code.isDark(row, col)) path += `M${col + quiet} ${row + quiet}h1v1h-1z`;
  const box = count + quiet * 2;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${box} ${box}`}
      width={size}
      height={size}
      shapeRendering="crispEdges"
      className="rounded-lg bg-white"
    >
      <path d={path} fill="#0b1426" />
    </svg>
  );
}
