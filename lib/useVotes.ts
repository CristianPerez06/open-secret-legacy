"use client"

import { useCallback, useEffect, useState } from "react"
import { RESULTS_POLL_MS } from "./results"
import { supabase } from "./supabase"

export type VoteRow = { id: number; poll_id: string; message: number }

/**
 * The stored votes of the polls on screen, keyed by vote id, so a row that arrives both in a fetch
 * and as an event counts once. Live through Realtime (INSERT and UPDATE); fetched again on focus,
 * on demand, and every RESULTS_POLL_MS when that is set.
 */
export function useVotes(userId: string, pollIds: string[]) {
  const [votes, setVotes] = useState<Map<number, VoteRow>>(new Map())
  const key = pollIds.join(",")

  const reload = useCallback(async () => {
    if (!key) return
    const { data, error } = await supabase.from("votes").select("id, poll_id, message").in("poll_id", key.split(","))
    if (!error && data) setVotes(new Map((data as VoteRow[]).map((v) => [v.id, v])))
  }, [key])

  useEffect(() => {
    if (!key) return
    void reload()
    const wanted = new Set(key.split(","))
    const put = (row: VoteRow) => {
      if (!wanted.has(row.poll_id)) return
      setVotes((map) => new Map(map).set(row.id, { id: row.id, poll_id: row.poll_id, message: row.message }))
    }
    const channel = supabase
      .channel(`votes:${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "votes" }, (p) => put(p.new as VoteRow))
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "votes" }, (p) => put(p.new as VoteRow))
      .subscribe()
    const onFocus = () => void reload()
    window.addEventListener("focus", onFocus)
    const timer = RESULTS_POLL_MS ? setInterval(() => void reload(), RESULTS_POLL_MS) : null
    return () => {
      window.removeEventListener("focus", onFocus)
      if (timer) clearInterval(timer)
      void supabase.removeChannel(channel)
    }
  }, [userId, key, reload])

  return { votes, reload }
}
