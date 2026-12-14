import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js'
import { db, getMetaValue, META_KEYS, setMetaValue } from '../db/database.ts'
import type { HealthMetricLog, UserProfile, WorkoutSessionLog } from '../types/domain.ts'

export interface SupabaseConfig {
  url: string
  anonKey: string
  source: 'env' | 'local' | 'none'
}

let cachedClientKey = ''
let cachedClient: SupabaseClient | null = null

export async function getSupabaseConfig(): Promise<SupabaseConfig> {
  const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() ?? ''
  const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() ?? ''
  if (envUrl && envKey) {
    return { url: envUrl, anonKey: envKey, source: 'env' }
  }

  const savedUrl = (await getMetaValue(META_KEYS.SUPABASE_URL)) ?? ''
  const savedKey = (await getMetaValue(META_KEYS.SUPABASE_ANON_KEY)) ?? ''
  if (savedUrl && savedKey) {
    return { url: savedUrl, anonKey: savedKey, source: 'local' }
  }

  return { url: '', anonKey: '', source: 'none' }
}

export async function saveCustomSupabaseConfig(url: string, anonKey: string): Promise<void> {
  await setMetaValue(META_KEYS.SUPABASE_URL, url)
  await setMetaValue(META_KEYS.SUPABASE_ANON_KEY, anonKey)
  cachedClient = null
  cachedClientKey = ''
}

export async function getSupabaseClient(): Promise<SupabaseClient | null> {
  const cfg = await getSupabaseConfig()
  if (!cfg.url || !cfg.anonKey) return null

  const composite = `${cfg.url}|${cfg.anonKey}`
  if (cachedClient && cachedClientKey === composite) {
    return cachedClient
  }

  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  })
  cachedClientKey = composite
  return cachedClient
}

export async function getCurrentCloudUser(): Promise<User | null> {
  const client = await getSupabaseClient()
  if (!client) return null
  try {
    const { data } = await client.auth.getUser()
    return data.user ?? null
  } catch {
    return null
  }
}

export async function signInWithEmailPassword(
  email: string,
  password: string,
): Promise<User> {
  const client = await getSupabaseClient()
  if (!client) throw new Error('Configura primero la URL y Anon Key gratuita de Supabase.')
  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error || !data.user) {
    throw new Error(error?.message ?? 'No se pudo iniciar sesión.')
  }
  return data.user
}

export async function signUpWithEmailPassword(
  email: string,
  password: string,
): Promise<{ user: User | null; needsConfirmation: boolean }> {
  const client = await getSupabaseClient()
  if (!client) throw new Error('Configura primero la URL y Anon Key gratuita de Supabase.')
  const { data, error } = await client.auth.signUp({ email, password })
  if (error) {
    throw new Error(error.message)
  }
  return {
    user: data.user ?? null,
    needsConfirmation: !data.session,
  }
}

export async function sendMagicLink(email: string): Promise<void> {
  const client = await getSupabaseClient()
  if (!client) throw new Error('Configura primero la URL y Anon Key gratuita de Supabase.')
  const { error } = await client.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).href,
    },
  })
  if (error) {
    throw new Error(error.message)
  }
}

export async function signOutCloud(): Promise<void> {
  const client = await getSupabaseClient()
  if (!client) return
  await client.auth.signOut()
}

export interface SyncSummary {
  pushedProfiles: number
  pushedSessions: number
  pushedHealthLogs: number
  pulledProfiles: number
  pulledSessions: number
  pulledHealthLogs: number
  syncedAt: string
}

export async function syncAllWithSupabase(): Promise<SyncSummary> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Sin conexión a internet: tus datos siguen guardados localmente.')
  }
  const client = await getSupabaseClient()
  if (!client) {
    throw new Error('Sincronización en la nube no configurada.')
  }
  const { data: userData, error: userErr } = await client.auth.getUser()
  if (userErr || !userData.user) {
    throw new Error('Inicia sesión en tu cuenta para sincronizar en la nube.')
  }
  const userId = userData.user.id

  const localProfiles = await db.profiles.toArray()
  const localSessions = await db.sessions.toArray()
  const localHealth = await db.healthLogs.toArray()

  // Push local profiles
  if (localProfiles.length > 0) {
    const rows = localProfiles.map((p) => ({
      id: p.id,
      user_id: userId,
      data: p,
      updated_at: p.updatedAt,
    }))
    const { error } = await client.from('vital_profiles').upsert(rows, { onConflict: 'id' })
    if (error) throw new Error(`Error sincronizando perfil: ${error.message}`)
  }

  // Push local workout sessions
  if (localSessions.length > 0) {
    const rows = localSessions.map((s) => ({
      id: s.id,
      user_id: userId,
      profile_id: s.profileId,
      performed_at: s.performedAt,
      data: s,
      updated_at: s.updatedAt,
    }))
    const { error } = await client.from('vital_sessions').upsert(rows, { onConflict: 'id' })
    if (error) throw new Error(`Error sincronizando sesiones: ${error.message}`)
  }

  // Push local health logs
  if (localHealth.length > 0) {
    const rows = localHealth.map((h) => ({
      id: h.id,
      user_id: userId,
      profile_id: h.profileId,
      recorded_at: h.recordedAt,
      data: h,
      updated_at: h.updatedAt,
    }))
    const { error } = await client.from('vital_health_logs').upsert(rows, { onConflict: 'id' })
    if (error) throw new Error(`Error sincronizando métricas de salud: ${error.message}`)
  }

  // Pull remote records (last-write-wins by updated_at)
  let pulledProfiles = 0
  let pulledSessions = 0
  let pulledHealthLogs = 0

  const { data: remoteProfiles } = await client
    .from('vital_profiles')
    .select('id, data, updated_at')
    .eq('user_id', userId)

  if (Array.isArray(remoteProfiles)) {
    for (const row of remoteProfiles) {
      const remote = row.data as UserProfile
      const local = await db.profiles.get(remote.id)
      if (!local || remote.updatedAt > local.updatedAt) {
        await db.profiles.put(remote)
        pulledProfiles += 1
      }
    }
  }

  const { data: remoteSessions } = await client
    .from('vital_sessions')
    .select('id, data, updated_at')
    .eq('user_id', userId)

  if (Array.isArray(remoteSessions)) {
    for (const row of remoteSessions) {
      const remote = row.data as WorkoutSessionLog
      const local = await db.sessions.get(remote.id)
      if (!local || remote.updatedAt > local.updatedAt) {
        await db.sessions.put(remote)
        pulledSessions += 1
      }
    }
  }

  const { data: remoteHealth } = await client
    .from('vital_health_logs')
    .select('id, data, updated_at')
    .eq('user_id', userId)

  if (Array.isArray(remoteHealth)) {
    for (const row of remoteHealth) {
      const remote = row.data as HealthMetricLog
      const local = await db.healthLogs.get(remote.id)
      if (!local || remote.updatedAt > local.updatedAt) {
        await db.healthLogs.put(remote)
        pulledHealthLogs += 1
      }
    }
  }

  const syncedAt = new Date().toISOString()
  await setMetaValue(META_KEYS.LAST_SYNC_AT, syncedAt)

  return {
    pushedProfiles: localProfiles.length,
    pushedSessions: localSessions.length,
    pushedHealthLogs: localHealth.length,
    pulledProfiles,
    pulledSessions,
    pulledHealthLogs,
    syncedAt,
  }
}
