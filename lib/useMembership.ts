"use client"

import type { Identity } from "@semaphore-protocol/core"
import { useCallback, useEffect, useRef, useState } from "react"
import { loadIdentity, removeIdentity } from "./identity"
import { type InsertResult, join, resolveMembership } from "./membership"
import { supabase } from "./supabase"

export type MembershipView =
  | { phase: "checking" }
  | { phase: "joining" }
  | { phase: "joined"; identity: Identity }
  | { phase: "joined_elsewhere" }
  | { phase: "error"; message: string }

async function readOwnCommitment(userId: string): Promise<string | null> {
  const { data, error } = await supabase.from("members").select("commitment").eq("user_id", userId).maybeSingle()
  if (error) throw new Error(error.message)
  return data?.commitment ?? null
}

async function insertCommitment(commitment: string): Promise<InsertResult> {
  const { error, status } = await supabase.from("members").insert({ commitment })
  if (!error) return { kind: "stored" }
  // No HTTP status and no Postgres code: the request never got an answer.
  if (status === 0 || !error.code) return { kind: "no_answer", message: error.message }
  const duplicateAccount = error.code === "23505" && /members_user_id_key/.test(`${error.message} ${error.details ?? ""}`)
  return { kind: "rejected", duplicateAccount, message: error.message }
}

/** Runs `task` while holding a lock shared by every tab of this origin, so two tabs never join at once. */
function withJoinLock<T>(userId: string, task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && navigator.locks) {
    return navigator.locks.request(`opensecret:join:${userId}`, task)
  }
  return task()
}

/** Works out whether the account is a member, and joins automatically when it is not. */
export function useMembership(userId: string, onJoined: () => void) {
  const [view, setView] = useState<MembershipView>({ phase: "checking" })
  const onJoinedRef = useRef(onJoined)
  onJoinedRef.current = onJoined

  const run = useCallback(async () => {
    setView({ phase: "checking" })
    const next = await withJoinLock(userId, async (): Promise<MembershipView> => {
      let own: string | null
      try {
        own = await readOwnCommitment(userId)
      } catch (error) {
        return { phase: "error", message: error instanceof Error ? error.message : String(error) }
      }
      const local = loadIdentity(localStorage, userId)
      const decision = resolveMembership(own, local?.commitment.toString() ?? null)
      if (decision.state === "joined" && local) return { phase: "joined", identity: local }
      if (decision.state === "joined_elsewhere") return { phase: "joined_elsewhere" }
      if (decision.removeLocal) removeIdentity(localStorage, userId)

      setView({ phase: "joining" })
      const outcome = await join({
        storage: localStorage,
        userId,
        insertCommitment,
        readOwnCommitment: () => readOwnCommitment(userId),
      })
      if (outcome.kind === "joined") return { phase: "joined", identity: outcome.identity }
      if (outcome.kind === "joined_elsewhere") return { phase: "joined_elsewhere" }
      return { phase: "error", message: outcome.message }
    })
    setView(next)
    if (next.phase === "joined") onJoinedRef.current()
  }, [userId])

  useEffect(() => {
    void run()
  }, [run])

  return { view, retry: run }
}
