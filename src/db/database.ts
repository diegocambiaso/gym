import Dexie, { type EntityTable } from 'dexie'
import type {
  HealthMetricLog,
  UserProfile,
  WorkoutSessionLog,
} from '../types/domain.ts'

export interface AppMetaEntry {
  key: string
  value: string
}

class VitalGymDatabase extends Dexie {
  profiles!: EntityTable<UserProfile, 'id'>
  sessions!: EntityTable<WorkoutSessionLog, 'id'>
  healthLogs!: EntityTable<HealthMetricLog, 'id'>
  meta!: EntityTable<AppMetaEntry, 'key'>

  constructor() {
    super('VitalGymDB')
    this.version(1).stores({
      profiles: 'id, updatedAt',
      sessions: 'id, profileId, performedAt, updatedAt',
      healthLogs: 'id, profileId, recordedAt, updatedAt',
      meta: 'key',
    })
  }
}

export const db = new VitalGymDatabase()

export const META_KEYS = {
  ACTIVE_PROFILE_ID: 'activeProfileId',
  SUPABASE_URL: 'supabaseUrl',
  SUPABASE_ANON_KEY: 'supabaseAnonKey',
  GEMINI_API_KEY: 'geminiApiKey',
  LAST_SYNC_AT: 'lastSyncAt',
} as const

export async function getMetaValue(key: string): Promise<string | null> {
  const row = await db.meta.get(key)
  return row ? row.value : null
}

export async function setMetaValue(key: string, value: string): Promise<void> {
  if (!value.trim()) {
    await db.meta.delete(key)
  } else {
    await db.meta.put({ key, value: value.trim() })
  }
}

export async function getActiveProfile(): Promise<UserProfile | null> {
  const activeId = await getMetaValue(META_KEYS.ACTIVE_PROFILE_ID)
  if (activeId) {
    const found = await db.profiles.get(activeId)
    if (found) return found
  }
  const all = await db.profiles.toArray()
  if (all.length > 0) {
    await setMetaValue(META_KEYS.ACTIVE_PROFILE_ID, all[0].id)
    return all[0]
  }
  return null
}

export async function saveProfile(profile: UserProfile): Promise<void> {
  const updated: UserProfile = {
    ...profile,
    updatedAt: new Date().toISOString(),
  }
  await db.profiles.put(updated)
  await setMetaValue(META_KEYS.ACTIVE_PROFILE_ID, updated.id)
}

export async function getProfileSessions(profileId: string): Promise<WorkoutSessionLog[]> {
  const rows = await db.sessions.where('profileId').equals(profileId).toArray()
  return rows.sort((a, b) => b.performedAt.localeCompare(a.performedAt))
}

export async function saveWorkoutSession(session: WorkoutSessionLog): Promise<void> {
  await db.sessions.put({
    ...session,
    updatedAt: new Date().toISOString(),
  })
}

export async function getProfileHealthLogs(profileId: string): Promise<HealthMetricLog[]> {
  const rows = await db.healthLogs.where('profileId').equals(profileId).toArray()
  return rows.sort((a, b) => a.recordedAt.localeCompare(b.recordedAt))
}

export async function saveHealthMetricLog(log: HealthMetricLog): Promise<void> {
  await db.healthLogs.put({
    ...log,
    updatedAt: new Date().toISOString(),
  })
}

export async function exportLocalBackupJson(profileId: string): Promise<string> {
  const profile = await db.profiles.get(profileId)
  const sessions = await getProfileSessions(profileId)
  const healthLogs = await getProfileHealthLogs(profileId)
  return JSON.stringify(
    {
      app: 'VitalGym',
      version: 1,
      exportedAt: new Date().toISOString(),
      profile,
      sessions,
      healthLogs,
    },
    null,
    2,
  )
}

export async function importLocalBackupJson(rawJson: string): Promise<UserProfile> {
  const parsed = JSON.parse(rawJson) as {
    profile?: UserProfile
    sessions?: WorkoutSessionLog[]
    healthLogs?: HealthMetricLog[]
  }
  if (!parsed.profile || !parsed.profile.id || !parsed.profile.name) {
    throw new Error('El archivo no contiene un perfil válido de VitalGym.')
  }

  const importedProfile: UserProfile = {
    ...parsed.profile,
    updatedAt: new Date().toISOString(),
  }

  await db.transaction('rw', db.profiles, db.sessions, db.healthLogs, db.meta, async () => {
    await db.profiles.put(importedProfile)
    if (Array.isArray(parsed.sessions)) {
      await db.sessions.bulkPut(parsed.sessions)
    }
    if (Array.isArray(parsed.healthLogs)) {
      await db.healthLogs.bulkPut(parsed.healthLogs)
    }
    await db.meta.put({ key: META_KEYS.ACTIVE_PROFILE_ID, value: importedProfile.id })
  })

  return importedProfile
}

export function createUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `vg-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export async function seedDemoProfile(): Promise<UserProfile> {
  const now = new Date()
  const daysAgo = (d: number) => {
    const dt = new Date(now.getTime() - d * 24 * 60 * 60 * 1000)
    return dt.toISOString()
  }

  const profileId = 'demo-carlos-58'
  const demoProfile: UserProfile = {
    id: profileId,
    name: 'Carlos (Ejemplo)',
    age: 58,
    experience: 'returning',
    jointConditions: ['lumbar'],
    medicalConditions: ['hypertension'],
    parq: {
      chestPainOrDizziness: false,
      recentSurgeryOrAcuteInjury: false,
      uncontrolledBpOrHeart: false,
      doctorCleared: true,
    },
    primaryGoal: 'strength',
    secondaryGoal: 'cardio_energy',
    daysPerWeek: 3,
    sessionMinutes: 45,
    environment: 'full_gym',
    excludedExerciseIds: [],
    preferences: {
      theme: 'light',
      fontScale: 'normal',
      soundEnabled: true,
    },
    createdAt: daysAgo(21),
    updatedAt: daysAgo(1),
  }

  const demoSessions: WorkoutSessionLog[] = [
    {
      id: 'demo-s1',
      profileId,
      dayNumber: 1,
      dayTitle: 'Día 1 · Fuerza Base y Postura',
      performedAt: daysAgo(19),
      durationMinutes: 43,
      energyBefore: 'normal',
      jointComfortAfter: 3,
      energyAfter: 3,
      exercises: [
        {
          exerciseId: 'lower-prensa-inclinada',
          exerciseName: 'Prensa de piernas controlada (rango seguro)',
          pattern: 'lower_push',
          feedback: 'just_right',
          hadDiscomfort: false,
          setsCompleted: [
            { setNumber: 1, repsOrSeconds: 10, loadKg: 26 },
            { setNumber: 2, repsOrSeconds: 10, loadKg: 26 },
          ],
        },
        {
          exerciseId: 'push-press-pecho-maquina',
          exerciseName: 'Press de pecho sentado en máquina (agarre neutro)',
          pattern: 'upper_push',
          feedback: 'just_right',
          hadDiscomfort: false,
          setsCompleted: [
            { setNumber: 1, repsOrSeconds: 10, loadKg: 14 },
            { setNumber: 2, repsOrSeconds: 10, loadKg: 14 },
          ],
        },
      ],
      updatedAt: daysAgo(19),
    },
    {
      id: 'demo-s2',
      profileId,
      dayNumber: 2,
      dayTitle: 'Día 2 · Cadena Posterior y Equilibrio',
      performedAt: daysAgo(16),
      durationMinutes: 45,
      energyBefore: 'normal',
      jointComfortAfter: 3,
      energyAfter: 4,
      exercises: [
        {
          exerciseId: 'pull-remo-pecho-apoyado',
          exerciseName: 'Remo sentado en máquina con pecho apoyado',
          pattern: 'upper_pull',
          feedback: 'just_right',
          hadDiscomfort: false,
          setsCompleted: [
            { setNumber: 1, repsOrSeconds: 10, loadKg: 16 },
            { setNumber: 2, repsOrSeconds: 10, loadKg: 16 },
          ],
        },
      ],
      updatedAt: daysAgo(16),
    },
    {
      id: 'demo-s3',
      profileId,
      dayNumber: 3,
      dayTitle: 'Día 3 · Vitalidad Global y Movilidad',
      performedAt: daysAgo(12),
      durationMinutes: 44,
      energyBefore: 'normal',
      jointComfortAfter: 4,
      energyAfter: 4,
      exercises: [
        {
          exerciseId: 'lower-prensa-inclinada',
          exerciseName: 'Prensa de piernas controlada (rango seguro)',
          pattern: 'lower_push',
          feedback: 'easy',
          hadDiscomfort: false,
          setsCompleted: [
            { setNumber: 1, repsOrSeconds: 12, loadKg: 28 },
            { setNumber: 2, repsOrSeconds: 12, loadKg: 28 },
          ],
        },
      ],
      updatedAt: daysAgo(12),
    },
    {
      id: 'demo-s4',
      profileId,
      dayNumber: 1,
      dayTitle: 'Día 1 · Fuerza Base y Postura',
      performedAt: daysAgo(8),
      durationMinutes: 46,
      energyBefore: 'normal',
      jointComfortAfter: 4,
      energyAfter: 4,
      exercises: [
        {
          exerciseId: 'lower-prensa-inclinada',
          exerciseName: 'Prensa de piernas controlada (rango seguro)',
          pattern: 'lower_push',
          feedback: 'just_right',
          hadDiscomfort: false,
          setsCompleted: [
            { setNumber: 1, repsOrSeconds: 12, loadKg: 30 },
            { setNumber: 2, repsOrSeconds: 12, loadKg: 30 },
          ],
        },
        {
          exerciseId: 'push-press-pecho-maquina',
          exerciseName: 'Press de pecho sentado en máquina (agarre neutro)',
          pattern: 'upper_push',
          feedback: 'just_right',
          hadDiscomfort: false,
          setsCompleted: [
            { setNumber: 1, repsOrSeconds: 11, loadKg: 15 },
            { setNumber: 2, repsOrSeconds: 11, loadKg: 15 },
          ],
        },
      ],
      updatedAt: daysAgo(8),
    },
    {
      id: 'demo-s5',
      profileId,
      dayNumber: 2,
      dayTitle: 'Día 2 · Cadena Posterior y Equilibrio',
      performedAt: daysAgo(4),
      durationMinutes: 45,
      energyBefore: 'normal',
      jointComfortAfter: 5,
      energyAfter: 4,
      exercises: [
        {
          exerciseId: 'pull-remo-pecho-apoyado',
          exerciseName: 'Remo sentado en máquina con pecho apoyado',
          pattern: 'upper_pull',
          feedback: 'just_right',
          hadDiscomfort: false,
          setsCompleted: [
            { setNumber: 1, repsOrSeconds: 12, loadKg: 18 },
            { setNumber: 2, repsOrSeconds: 12, loadKg: 18 },
          ],
        },
      ],
      updatedAt: daysAgo(4),
    },
    {
      id: 'demo-s6',
      profileId,
      dayNumber: 3,
      dayTitle: 'Día 3 · Vitalidad Global y Movilidad',
      performedAt: daysAgo(1),
      durationMinutes: 44,
      energyBefore: 'normal',
      jointComfortAfter: 5,
      energyAfter: 5,
      exercises: [
        {
          exerciseId: 'lower-prensa-inclinada',
          exerciseName: 'Prensa de piernas controlada (rango seguro)',
          pattern: 'lower_push',
          feedback: 'just_right',
          hadDiscomfort: false,
          setsCompleted: [
            { setNumber: 1, repsOrSeconds: 12, loadKg: 32 },
            { setNumber: 2, repsOrSeconds: 12, loadKg: 32 },
          ],
        },
        {
          exerciseId: 'push-press-pecho-maquina',
          exerciseName: 'Press de pecho sentado en máquina (agarre neutro)',
          pattern: 'upper_push',
          feedback: 'just_right',
          hadDiscomfort: false,
          setsCompleted: [
            { setNumber: 1, repsOrSeconds: 12, loadKg: 16 },
            { setNumber: 2, repsOrSeconds: 12, loadKg: 16 },
          ],
        },
      ],
      updatedAt: daysAgo(1),
    },
  ]

  const demoHealthLogs: HealthMetricLog[] = [
    {
      id: 'demo-h1',
      profileId,
      recordedAt: daysAgo(20),
      weightKg: 84.4,
      systolicBp: 134,
      diastolicBp: 84,
      jointComfortScore: 2,
      energyScore: 3,
      notes: 'Ligera rigidez lumbar al despertar.',
      updatedAt: daysAgo(20),
    },
    {
      id: 'demo-h2',
      profileId,
      recordedAt: daysAgo(15),
      weightKg: 84.0,
      systolicBp: 132,
      diastolicBp: 82,
      jointComfortScore: 3,
      energyScore: 3,
      notes: 'Sin molestia lumbar usando máquina con pecho apoyado.',
      updatedAt: daysAgo(15),
    },
    {
      id: 'demo-h3',
      profileId,
      recordedAt: daysAgo(10),
      weightKg: 83.5,
      systolicBp: 129,
      diastolicBp: 81,
      jointComfortScore: 4,
      energyScore: 4,
      updatedAt: daysAgo(10),
    },
    {
      id: 'demo-h4',
      profileId,
      recordedAt: daysAgo(5),
      weightKg: 83.2,
      systolicBp: 128,
      diastolicBp: 80,
      jointComfortScore: 4,
      energyScore: 4,
      updatedAt: daysAgo(5),
    },
    {
      id: 'demo-h5',
      profileId,
      recordedAt: daysAgo(1),
      weightKg: 82.9,
      systolicBp: 126,
      diastolicBp: 79,
      jointComfortScore: 5,
      energyScore: 5,
      notes: 'Mejor postura al estar sentado y más energía en el día.',
      updatedAt: daysAgo(1),
    },
  ]

  await db.transaction('rw', db.profiles, db.sessions, db.healthLogs, db.meta, async () => {
    await db.profiles.put(demoProfile)
    await db.sessions.bulkPut(demoSessions)
    await db.healthLogs.bulkPut(demoHealthLogs)
    await db.meta.put({ key: META_KEYS.ACTIVE_PROFILE_ID, value: profileId })
  })

  return demoProfile
}
