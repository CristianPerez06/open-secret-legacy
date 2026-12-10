/** The company of an email: the lower-cased part after the last @, or null. Display only. */
export function domainOf(email: string | null | undefined): string | null {
  if (!email) return null
  const at = email.lastIndexOf("@")
  if (at < 0) return null
  const domain = email.slice(at + 1).toLowerCase()
  return domain === "" ? null : domain
}
