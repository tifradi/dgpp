import crypto from 'node:crypto'

export function nextId(): string {
  return crypto.randomUUID()
}
