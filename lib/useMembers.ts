"use client"

import { useCallback, useEffect, useState } from "react"
import { supabase } from "./supabase"

export type Member = { id: number; commitment: string }

function addMember(list: Member[], member: Member): Member[] {
  if (list.some((m) => m.id === member.id)) return list
  return [...list, member].sort((a, b) => a.id - b.id)
}

/**
 * The company's member list, in join order. Row-level security limits it to the caller's
 * company. Kept live through Realtime, and fetched again when the window regains focus.
 */
export function useMembers(userId: string) {
  const [members, setMembers] = useState<Member[] | null>(null)

  const reload = useCallback(async () => {
    const { data, error } = await supabase.from("members").select("id, commitment").order("id")
    if (!error && data) setMembers(data as Member[])
  }, [])

  useEffect(() => {
    void reload()
    const channel = supabase
      .channel(`members:${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "members" }, (payload) => {
        const row = payload.new as Member
        setMembers((list) => (list ? addMember(list, { id: row.id, commitment: row.commitment }) : list))
      })
      .subscribe()
    const onFocus = () => void reload()
    window.addEventListener("focus", onFocus)
    return () => {
      window.removeEventListener("focus", onFocus)
      void supabase.removeChannel(channel)
    }
  }, [userId, reload])

  return { members, reload }
}
