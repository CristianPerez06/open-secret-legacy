import { expect, test } from "vitest"
import { average, formatAverage, petitionProgress, tally } from "@/lib/results"

test("no votes", () => {
  expect(tally([], 5)).toEqual({ counts: [0, 0, 0, 0, 0], total: 0 })
  expect(average([0, 0, 0, 0, 0])).toBeNull()
})

test("4, 4 and 5", () => {
  const { counts, total } = tally([4, 4, 5], 5)
  expect(counts).toEqual([0, 0, 0, 2, 1])
  expect(total).toBe(3)
  expect(formatAverage(average(counts)!)).toBe("4.3")
})

test("an option the poll does not have is ignored", () => {
  expect(tally([9, 0, 2.5, 3], 5)).toEqual({ counts: [0, 0, 1, 0, 0], total: 1 })
})

test("petition progress", () => {
  expect(petitionProgress(12, 40)).toBe("12 of 40 members signed")
  expect(petitionProgress(0, 40)).toBe("0 of 40 members signed")
})
