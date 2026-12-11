/** One value from a search parameter: a repeated or missing one reads as "". */
export const scalarQuery = (value: string | string[] | undefined) =>
  typeof value === "string" ? value : "";
