import { AsyncLocalStorage } from "node:async_hooks";

/*
 * Whether the code running now is the schedule's morning jobs (14 December
 * 2026), which have passed their own gate (the host's CRON_SECRET and the
 * minute's claim) in lib/sales-db.ts. The one write the jobs make in
 * lib/db.ts, a Search Console report, asks this instead of an admin
 * session, and nothing outside runAdminJobs() can be inside it.
 */
const schedule = new AsyncLocalStorage<true>();

export const insideSchedule = (): boolean => schedule.getStore() === true;
export const runAsSchedule = <T>(work: () => Promise<T>): Promise<T> => schedule.run(true, work);
