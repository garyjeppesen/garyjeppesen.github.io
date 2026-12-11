// Contact form submissions go to Formspark ("Gary Jeppesen Contact" in the MyMetrix workspace).
// Ops Hub polls that workspace every 5 minutes, so each message becomes an Inbox to-do with a push.
export const CONTACT_ENDPOINT = 'https://submit-form.com/kHcw3gpeq'

export const CONTACT_TOPICS = [
  'General question',
  'Board & advisory',
  'Fractional CFO / CTO',
  'Apps & software',
  'Speaking or press',
  'Something else',
]

/** Posts the form's fields as JSON. A filled `_honeypot` (hidden from people) marks a bot: Formspark drops it. */
export async function sendContact(form: HTMLFormElement): Promise<void> {
  const data: Record<string, string> = {}
  new FormData(form).forEach((v, k) => {
    if (typeof v === 'string') data[k] = v.trim()
  })
  data.page = window.location.href
  const res = await fetch(CONTACT_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(data),
  })
  if (!res.ok) throw new Error(`Send failed (${res.status})`)
}
