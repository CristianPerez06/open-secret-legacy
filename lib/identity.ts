import { Identity } from "@semaphore-protocol/core"

export type IdentityStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">

export const identityKey = (userId: string) => `opensecret:identity:${userId}`

/** The identity this browser keeps for the account, or null. */
export function loadIdentity(storage: IdentityStorage, userId: string): Identity | null {
  const saved = storage.getItem(identityKey(userId))
  if (!saved) return null
  try {
    return Identity.import(saved)
  } catch {
    return null
  }
}

export function saveIdentity(storage: IdentityStorage, userId: string, identity: Identity): void {
  storage.setItem(identityKey(userId), identity.export())
}

export function removeIdentity(storage: IdentityStorage, userId: string): void {
  storage.removeItem(identityKey(userId))
}
