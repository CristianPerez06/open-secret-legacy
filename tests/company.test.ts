import { expect, test } from "vitest"
import { domainOf } from "@/lib/company"

test("the company is the lower-cased domain", () => {
  expect(domainOf("ana@acme.com")).toBe("acme.com")
  expect(domainOf("Ana@ACME.com")).toBe("acme.com")
})

test("no @ gives null", () => {
  expect(domainOf("ana.acme.com")).toBeNull()
  expect(domainOf("")).toBeNull()
  expect(domainOf(null)).toBeNull()
})
