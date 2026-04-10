export function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
}

export function requireFields(fields, body) {
  const missing = fields.filter((field) => !String(body[field] || '').trim())
  return missing
}
