import { Crown } from "lucide-react";

/*
 * A department leader is marked with a crown wherever a name is listed
 * (13 December 2026, the owner: "a crown beside every admin"). Amber in
 * the panel's dark; the staff app passes its own colour.
 */
export default function LeaderCrown({
  className = "text-amber-300",
  label = "Leder",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <Crown
      role="img"
      aria-label={label}
      className={`inline-block h-4 w-4 flex-none ${className}`}
      strokeWidth={2}
      data-leader-crown
    />
  );
}
