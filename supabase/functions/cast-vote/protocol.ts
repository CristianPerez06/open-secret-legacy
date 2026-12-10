// The rules that the browser, the Edge Function and the audit must apply identically.
// This file has no imports, so it runs unchanged in the browser, in Node and in Deno.

/** The smallest group a vote may be cast in: a smaller group would not hide who voted. */
export const MIN_GROUP_SIZE = 5
export const MAX_GROUP_SIZE = 1000
/** Every proof is generated at this depth, so everybody downloads one pair of proving files. */
export const TREE_DEPTH = 10
/** "Today", for the daily mood check, is decided in this timezone. */
export const APP_TIMEZONE = "America/Argentina/Buenos_Aires"

export type Proof = {
  merkleTreeDepth: number
  merkleTreeRoot: string
  nullifier: string
  message: string
  scope: string
  points: string[]
}

export type VoteRequest = { pollId: string; groupSize: number; proof: Proof }

export type Poll = { id: string; kind: string; options: unknown[]; day: string | null }

export type VoteError =
  | "invalid_request"
  | "poll_not_found"
  | "poll_closed"
  | "scope_mismatch"
  | "invalid_option"
  | "group_too_small"
  | "root_mismatch"
  | "invalid_proof"
  | "already_voted"
  | "server_error"

export const STATUS: Record<VoteError, number> = {
  invalid_request: 400,
  poll_not_found: 404,
  poll_closed: 409,
  scope_mismatch: 400,
  invalid_option: 400,
  group_too_small: 409,
  root_mismatch: 409,
  invalid_proof: 400,
  already_voted: 409,
  server_error: 500,
}

/** One spelling per number: decimal, no leading zero, at most 77 digits. */
const DECIMAL = /^(0|[1-9][0-9]{0,76})$/
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

const isDecimal = (value: unknown): value is string => typeof value === "string" && DECIMAL.test(value)
const isWhole = (value: unknown, min: number, max: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= min && value <= max
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The scope of a poll: its UUID read as a hexadecimal integer, in decimal. */
export function scopeOf(pollId: string): string {
  return BigInt("0x" + pollId.replaceAll("-", "")).toString()
}

/** "YYYY-MM-DD" in the given timezone. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(now)
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? ""
  return `${get("year")}-${get("month")}-${get("day")}`
}

/** A clean copy of a well-formed proof, holding only its six fields, or null. */
export function parseProof(value: unknown): Proof | null {
  if (!isRecord(value)) return null
  const { merkleTreeDepth, merkleTreeRoot, nullifier, message, scope, points } = value
  if (!isWhole(merkleTreeDepth, 1, 32)) return null
  if (![merkleTreeRoot, nullifier, message, scope].every(isDecimal)) return null
  if (!Array.isArray(points) || points.length !== 8 || !points.every(isDecimal)) return null
  return {
    merkleTreeDepth,
    merkleTreeRoot: merkleTreeRoot as string,
    nullifier: nullifier as string,
    message: message as string,
    scope: scope as string,
    points: [...points] as string[],
  }
}

/** Check 1: `{ pollId, groupSize, proof }` in the expected format, holding only the known fields, or null. */
export function parseVoteRequest(body: unknown): VoteRequest | null {
  if (!isRecord(body)) return null
  const { pollId, groupSize } = body
  if (typeof pollId !== "string" || !UUID.test(pollId)) return null
  if (!isWhole(groupSize, 1, MAX_GROUP_SIZE)) return null
  const proof = parseProof(body.proof)
  if (!proof) return null
  return { pollId, groupSize, proof }
}

export type CheckVoteInput = {
  poll: Poll
  groupSize: number
  proof: Proof
  /** Today in APP_TIMEZONE. The function passes it; the audit does not. */
  today?: string
  /** The root of the first n members as a decimal string, or null when there are fewer than n. */
  rootOfFirst: (n: number) => Promise<string | null> | string | null
  /** Whether the proof verifies. An exception counts as false. */
  verify: (proof: Proof) => Promise<boolean> | boolean
}

/** Checks 3 to 8, in order. Returns the first error code, or null for a good vote. */
export async function checkVote({ poll, groupSize, proof, today, rootOfFirst, verify }: CheckVoteInput): Promise<VoteError | null> {
  if (poll.kind === "mood" && today !== undefined && poll.day !== today) return "poll_closed"
  if (proof.scope !== scopeOf(poll.id)) return "scope_mismatch"
  const option = Number(proof.message)
  if (!Number.isInteger(option) || option < 1 || option > poll.options.length) return "invalid_option"
  if (groupSize < MIN_GROUP_SIZE) return "group_too_small"
  if ((await rootOfFirst(groupSize)) !== proof.merkleTreeRoot) return "root_mismatch"
  let valid = false
  try {
    valid = await verify(proof)
  } catch {
    valid = false
  }
  if (!valid) return "invalid_proof"
  return null
}
