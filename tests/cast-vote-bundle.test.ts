import { expect, test } from "vitest"
import { bundleCastVote, readSources } from "../scripts/build-cast-vote"

test("index.ts is up to date (run pnpm build:cast-vote)", () => {
  const { handler, protocol, index } = readSources()
  expect(index).toBe(bundleCastVote(handler, protocol))
})

test("index.ts has no local import", () => {
  expect(readSources().index).not.toMatch(/from "\.\//)
})
