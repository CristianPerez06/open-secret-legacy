"use client"

import type { PollRow } from "@/lib/polls"
import { average, formatAverage, petitionProgress, tally } from "@/lib/results"

export function Results({ poll, messages, memberCount }: { poll: PollRow; messages: number[]; memberCount: number }) {
  const { counts, total } = tally(messages, poll.options.length)

  if (poll.kind === "petition") {
    const width = memberCount > 0 ? Math.min(100, (total / memberCount) * 100) : 0
    return (
      <div className="results">
        <div className="bar-track"><div className="bar-fill" style={{ width: `${width}%` }} /></div>
        <p className="small">{petitionProgress(total, memberCount)}</p>
      </div>
    )
  }

  const max = Math.max(1, ...counts)
  const avg = poll.kind === "mood" ? average(counts) : null
  return (
    <div className="results">
      {counts.map((count, i) => (
        <div className="result-row" key={i}>
          <span className="result-label">{poll.options[i]}</span>
          <div className="bar-track"><div className="bar-fill" style={{ width: `${(count / max) * 100}%` }} /></div>
          <span className="result-count">{count}</span>
        </div>
      ))}
      <p className="small">
        {total} {total === 1 ? "vote" : "votes"}
        {avg !== null && ` · average ${formatAverage(avg)}`}
      </p>
    </div>
  )
}
