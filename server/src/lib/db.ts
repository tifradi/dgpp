import crypto from 'node:crypto'

/**
 * In-memory data store so this template is runnable without a database.
 * Resets on every server restart. Swap for real persistence (Postgres,
 * etc.) when wiring this up for production - the shape of each record is
 * what matters, not the array-backed storage.
 */

export interface User {
  id: string
  name: string
  email: string
  status: 'active' | 'disabled'
  createdAt: string
}

export interface Role {
  id: string
  name: string
  description: string
  createdAt: string
}

export interface RoleAssignment {
  id: string
  userId: string
  roleId: string
  createdAt: string
}

export type RegistrationStage =
  | 'received'
  | 'verification'
  | 'processing_payment'
  | 'payment_completed'

export const STAGE_ORDER: RegistrationStage[] = [
  'received',
  'verification',
  'processing_payment',
  'payment_completed',
]

export interface Registration {
  id: string
  clientName: string
  clientContact: string
  refineryName: string
  goldWeightGrams: number
  assayPurityPercent: number
  assayNotes: string
  decision: 'agree'
  signedFormFileName: string | null
  stage: RegistrationStage
  paymentAmount: number | null
  locked: true
  submittedAt: string
}

export function nextId(): string {
  return crypto.randomUUID()
}

export const users: User[] = []
export const roles: Role[] = []
export const roleAssignments: RoleAssignment[] = []
export const registrations: Registration[] = []

function seed() {
  const adminRole: Role = {
    id: nextId(),
    name: 'Administrator',
    description: 'Full access - manage users, roles, and all processes.',
    createdAt: new Date().toISOString(),
  }
  const verifierRole: Role = {
    id: nextId(),
    name: 'Verification Officer',
    description: 'Reviews submitted assay results during the verification stage.',
    createdAt: new Date().toISOString(),
  }
  const paymentsRole: Role = {
    id: nextId(),
    name: 'Payments Officer',
    description: 'Processes and confirms client payments.',
    createdAt: new Date().toISOString(),
  }
  roles.push(adminRole, verifierRole, paymentsRole)

  const adminUser: User = {
    id: nextId(),
    name: 'System Administrator',
    email: 'admin@gmail.com',
    status: 'active',
    createdAt: new Date().toISOString(),
  }
  users.push(adminUser)

  roleAssignments.push({
    id: nextId(),
    userId: adminUser.id,
    roleId: adminRole.id,
    createdAt: new Date().toISOString(),
  })
}

seed()
