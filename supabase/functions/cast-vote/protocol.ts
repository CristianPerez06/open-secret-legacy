// The rules that the browser, the Edge Function and the audit must apply identically.
// This file has no imports, so it runs unchanged in the browser, in Node and in Deno.

/** The smallest group a vote may be cast in: a smaller group would not hide who voted. */
export const MIN_GROUP_SIZE = 5
