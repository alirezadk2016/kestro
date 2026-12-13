/*
 * What waits for the manager, counted one way for every screen (13 December
 * 2026): the overview said 4 while the staff page said 6 at the same moment,
 * because the overview left out swaps, open-shift requests and new reports.
 * Both pages count through this function now.
 */
export type WaitingParts = {
  waiting: Record<string, { requests: number; absences: number; unread: number }> | null;
  swaps: { status: string }[] | null;
  openAsked: unknown[] | null;
  reports: { status: string }[] | null;
};

export function waitingTotal({ waiting, swaps, openAsked, reports }: WaitingParts): number {
  const perPerson = Object.values(waiting ?? {}).reduce(
    (sum, item) => sum + item.requests + item.absences + item.unread,
    0,
  );
  const swapsWaiting = (swaps ?? []).filter((swap) => swap.status === "accepted").length;
  const reportsNew = (reports ?? []).filter((report) => report.status === "new").length;
  return perPerson + swapsWaiting + (openAsked ?? []).length + reportsNew;
}
