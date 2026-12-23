import Link from "next/link";

/*
 * The site's card: one flat surface with a hairline (.forge in globals.css).
 *
 * Until round 22 (23 December 2026) this was "a panel with a machined edge":
 * a bevelled gradient frame around a sunk face, a neon line along the top
 * and a highlight that followed the pointer. That is the stock dark-template
 * card, and the owner asked for the generated look to go. The two elements
 * stay, so the padding every caller sets on the face is unchanged, but they
 * now draw one surface.
 *
 * Given an `href` it becomes one link: the face lightens a step and the
 * hairline brightens on hover and focus. Without one it is a static panel —
 * a card that does not go anywhere should not answer the pointer.
 *
 * `className` goes on the OUTERMOST element, not on the frame. With an href
 * the frame is wrapped in the .tilt div that carries the hover, so a grid
 * class landing on the frame would be a class on a child of the grid item
 * and do nothing — which is exactly what happened to the fleet card on the
 * front page once: lg:col-span-3 was swallowed, the card took one column of
 * twelve, and its heading wrapped to one word a line.
 */
export default function ForgedPanel({
  href,
  children,
  className = "",
  faceClassName = "p-4 sm:p-5",
}: {
  href?: string;
  children: React.ReactNode;
  className?: string;
  faceClassName?: string;
}) {
  /* A div, not a span: the face holds headings, paragraphs and lists, and a
     span may only hold phrasing content. Inside the link it is still valid —
     an <a> takes whatever its parent could. */
  const face = (
    <div className={`forge-face flex h-full flex-col rounded-[8px] ${faceClassName}`}>
      {children}
    </div>
  );

  const frame = "forge relative flex h-full flex-col rounded-xl p-[5px] sm:p-[6px]";

  if (!href) {
    return <div className={`${frame} ${className}`}>{face}</div>;
  }

  return (
    <div className={`tilt h-full ${className}`}>
      <Link href={href} className={`${frame} tile group`}>
        {face}
      </Link>
    </div>
  );
}
