import { Identity } from "@semaphore-protocol/core"
import { MIN_GROUP_SIZE } from "./protocol"
import { type IdentityStorage, loadIdentity, removeIdentity, saveIdentity } from "./identity"

export type MembershipState = "not_joined" | "joined" | "joined_elsewhere"

/**
 * Which screen to show, from the account's own commitment on the server and the
 * commitment of the identity in this browser. `removeLocal` asks to drop a leftover identity.
 */
export function resolveMembership(
  ownCommitment: string | null,
  localCommitment: string | null,
): { state: MembershipState; removeLocal: boolean } {
  if (ownCommitment === null) return { state: "not_joined", removeLocal: localCommitment !== null }
  if (localCommitment === ownCommitment) return { state: "joined", removeLocal: false }
  return { state: "joined_elsewhere", removeLocal: false }
}

/** How many more members a company needs before voting opens. */
export function membersNeeded(count: number): number {
  return Math.max(0, MIN_GROUP_SIZE - count)
}

/** The answer to publishing a commitment, as seen by the browser. */
export type InsertResult =
  | { kind: "stored" }
  /** The server answered with an error. `duplicateAccount`: the account already has a commitment. */
  | { kind: "rejected"; duplicateAccount: boolean; message: string }
  /** No answer arrived: the commitment may or may not be stored. */
  | { kind: "no_answer"; message: string }

export type JoinOutcome =
  | { kind: "joined"; identity: Identity }
  | { kind: "joined_elsewhere" }
  /** Not published: the local identity was removed. */
  | { kind: "failed"; message: string }
  /** Unknown whether it was published: the local identity is kept for a retry. */
  | { kind: "unknown"; message: string }

export type JoinDeps = {
  storage: IdentityStorage
  userId: string
  insertCommitment: (commitment: string) => Promise<InsertResult>
  /** The account's own commitment, or null when it has none. Throws when no answer arrives. */
  readOwnCommitment: () => Promise<string | null>
}

/** Saves the identity first, then publishes its commitment. */
export async function join({ storage, userId, insertCommitment, readOwnCommitment }: JoinDeps): Promise<JoinOutcome> {
  let identity = loadIdentity(storage, userId)
  if (!identity) {
    identity = new Identity()
    saveIdentity(storage, userId, identity)
  }
  const commitment = identity.commitment.toString()

  const result = await insertCommitment(commitment)
  if (result.kind === "stored") return { kind: "joined", identity }
  if (result.kind === "rejected") {
    removeIdentity(storage, userId)
    return result.duplicateAccount ? { kind: "joined_elsewhere" } : { kind: "failed", message: result.message }
  }

  let own: string | null
  try {
    own = await readOwnCommitment()
  } catch (error) {
    return { kind: "unknown", message: error instanceof Error ? error.message : String(error) }
  }
  if (own === commitment) return { kind: "joined", identity }
  removeIdentity(storage, userId)
  if (own !== null) return { kind: "joined_elsewhere" }
  return { kind: "failed", message: result.message }
}
