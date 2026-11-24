import type { UserRole } from '../lib/database.types'

/** Where each role lands after signing in. */
export const ROLE_HOME: Record<UserRole, string> = { student: '/', mentor: '/classes' }
