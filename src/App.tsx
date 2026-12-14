import {
  Activity,
  CalendarDays,
  Dumbbell,
  HeartPulse,
  Moon,
  Sun,
  Type,
  User,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ActiveWorkoutSession } from './components/ActiveWorkoutSession.tsx'
import { CoachModal } from './components/CoachModal.tsx'
import { HealthProgressView } from './components/HealthProgressView.tsx'
import { OnboardingWizard } from './components/OnboardingWizard.tsx'
import { ProfileSettingsView } from './components/ProfileSettingsView.tsx'
import { RoutineView } from './components/RoutineView.tsx'
import { TodayView } from './components/TodayView.tsx'
import {
  getActiveProfile,
  getProfileHealthLogs,
  getProfileSessions,
  saveHealthMetricLog,
  saveProfile,
  saveWorkoutSession,
  seedDemoProfile,
} from './db/database.ts'
import { generateRoutinePlan } from './engine/routineGenerator.ts'
import {
  getCurrentCloudUser,
  getSupabaseConfig,
  saveCustomSupabaseConfig,
  signInWithEmailPassword,
  syncAllWithSupabase,
} from './services/supabaseSync.ts'
import type {
  DailyCheckIn,
  HealthMetricLog,
  TrainingEnvironment,
  UserPreferences,
  UserProfile,
  WorkoutDayPlan,
  WorkoutSessionLog,
} from './types/domain.ts'

type TabId = 'today' | 'routine' | 'health' | 'profile'

export function App() {
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [sessions, setSessions] = useState<WorkoutSessionLog[]>([])
  const [healthLogs, setHealthLogs] = useState<HealthMetricLog[]>([])
  const [activeTab, setActiveTab] = useState<TabId>('today')

  const [editingProfileMode, setEditingProfileMode] = useState(false)
  const [creatingNewLocal, setCreatingNewLocal] = useState(false)
  const [activeWorkout, setActiveWorkout] = useState<{
    day: WorkoutDayPlan
    checkIn: DailyCheckIn
  } | null>(null)
  const [showCoach, setShowCoach] = useState(false)

  // Welcome Cloud Sign-in quick modal
  const [showWelcomeCloud, setShowWelcomeCloud] = useState(false)
  const [welcomeCloudUrl, setWelcomeCloudUrl] = useState('')
  const [welcomeCloudAnon, setWelcomeCloudAnon] = useState('')
  const [welcomeCloudEmail, setWelcomeCloudEmail] = useState('')
  const [welcomeCloudPass, setWelcomeCloudPass] = useState('')
  const [welcomeCloudMsg, setWelcomeCloudMsg] = useState<string | null>(null)

  // Preferences fallback when no profile is active yet
  const [guestPrefs, setGuestPrefs] = useState<UserPreferences>({
    theme: 'light',
    fontScale: 'normal',
    soundEnabled: true,
  })
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  )

  const currentPrefs = profile?.preferences ?? guestPrefs

  const loadProfileData = useCallback(async (targetProfile: UserProfile | null) => {
    setProfile(targetProfile)
    if (targetProfile) {
      const [sess, health] = await Promise.all([
        getProfileSessions(targetProfile.id),
        getProfileHealthLogs(targetProfile.id),
      ])
      setSessions(sess)
      setHealthLogs(health)
    } else {
      setSessions([])
      setHealthLogs([])
    }
  }, [])

  useEffect(() => {
    void (async () => {
      try {
        const active = await getActiveProfile()
        await loadProfileData(active)
      } finally {
        setLoading(false)
      }
    })()
  }, [loadProfileData])

  // Apply theme & font scale attributes to <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', currentPrefs.theme)
    document.documentElement.setAttribute('data-font-scale', currentPrefs.fontScale)
  }, [currentPrefs.theme, currentPrefs.fontScale])

  // Track online/offline & auto-sync on reconnect
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true)
      void (async () => {
        const user = await getCurrentCloudUser()
        if (user) {
          try {
            await syncAllWithSupabase()
            const active = await getActiveProfile()
            await loadProfileData(active)
          } catch {
            // Ignorar errores silenciosos en background sync
          }
        }
      })()
    }
    const handleOffline = () => setIsOnline(false)

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [loadProfileData])

  const plan = useMemo(() => {
    if (!profile) return null
    return generateRoutinePlan(profile, sessions)
  }, [profile, sessions])

  const triggerQuietCloudSync = async () => {
    if (!navigator.onLine) return
    try {
      const user = await getCurrentCloudUser()
      if (user) {
        await syncAllWithSupabase()
      }
    } catch {
      // Offline-first: nunca bloquear al usuario si falla sincronización
    }
  }

  const handleUpdatePreferences = async (next: UserPreferences) => {
    setGuestPrefs(next)
    if (profile) {
      const updated = { ...profile, preferences: next, updatedAt: new Date().toISOString() }
      await saveProfile(updated)
      setProfile(updated)
    }
  }

  const handleSaveOnboardingProfile = async (saved: UserProfile) => {
    await saveProfile(saved)
    await loadProfileData(saved)
    setEditingProfileMode(false)
    setCreatingNewLocal(false)
    setActiveTab('today')
    void triggerQuietCloudSync()
  }

  const handleLoadDemo = async () => {
    const demo = await seedDemoProfile()
    await loadProfileData(demo)
    setEditingProfileMode(false)
    setCreatingNewLocal(false)
    setActiveTab('today')
  }

  const handleExcludeExercisePermanently = async (exerciseId: string) => {
    if (!profile) return
    if (profile.excludedExerciseIds.includes(exerciseId)) return
    const updated: UserProfile = {
      ...profile,
      excludedExerciseIds: [...profile.excludedExerciseIds, exerciseId],
      updatedAt: new Date().toISOString(),
    }
    await saveProfile(updated)
    setProfile(updated)
    void triggerQuietCloudSync()
  }

  const handleResetExcludedExercises = async () => {
    if (!profile) return
    const updated: UserProfile = {
      ...profile,
      excludedExerciseIds: [],
      updatedAt: new Date().toISOString(),
    }
    await saveProfile(updated)
    setProfile(updated)
  }

  const handleUpdateQuickSchedule = async (
    daysPerWeek: 2 | 3 | 4 | 5,
    sessionMinutes: 30 | 45 | 60,
    environment: TrainingEnvironment,
  ) => {
    if (!profile) return
    const updated: UserProfile = {
      ...profile,
      daysPerWeek,
      sessionMinutes,
      environment,
      updatedAt: new Date().toISOString(),
    }
    await saveProfile(updated)
    setProfile(updated)
    void triggerQuietCloudSync()
  }

  const handleFinishWorkout = async (log: WorkoutSessionLog) => {
    await saveWorkoutSession(log)
    if (profile) {
      const refreshed = await getProfileSessions(profile.id)
      setSessions(refreshed)
    }
    setActiveWorkout(null)
    setActiveTab('health')
    void triggerQuietCloudSync()
  }

  const handleAddHealthLog = async (log: HealthMetricLog) => {
    await saveHealthMetricLog(log)
    if (profile) {
      const refreshed = await getProfileHealthLogs(profile.id)
      setHealthLogs(refreshed)
    }
    void triggerQuietCloudSync()
  }

  const handleWelcomeCloudConnect = async () => {
    setWelcomeCloudMsg(null)
    try {
      const cfg = await getSupabaseConfig()
      if (cfg.source === 'none' && (!welcomeCloudUrl.trim() || !welcomeCloudAnon.trim())) {
        setWelcomeCloudMsg('Ingresa la URL y Anon Key de tu proyecto gratuito de Supabase.')
        return
      }
      if (welcomeCloudUrl.trim() && welcomeCloudAnon.trim()) {
        await saveCustomSupabaseConfig(welcomeCloudUrl, welcomeCloudAnon)
      }
      await signInWithEmailPassword(welcomeCloudEmail, welcomeCloudPass)
      await syncAllWithSupabase()
      const active = await getActiveProfile()
      await loadProfileData(active)
      setShowWelcomeCloud(false)
    } catch (err) {
      setWelcomeCloudMsg(err instanceof Error ? err.message : 'No se pudo conectar.')
    }
  }

  const showOnboarding = loading
    ? false
    : !profile || editingProfileMode || creatingNewLocal

  return (
    <div className="app-shell">
      {/* Persistent Minimal Header */}
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand-lockup">
            <div className="brand-badge" aria-hidden="true">
              <HeartPulse size={21} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div className="brand-title">VitalGym</div>
              <div className="brand-subtitle">
                {profile ? `${profile.name} · ${profile.age} años` : 'Entrenamiento seguro'}
              </div>
            </div>
          </div>

          <div className="header-controls">
            <span
              className="icon-pill-btn"
              title={isOnline ? 'En línea y listo' : 'Modo Offline activo'}
              style={{ cursor: 'default' }}
            >
              <span className={`status-dot ${isOnline ? '' : 'offline'}`} />
              {isOnline ? <Wifi size={14} /> : <WifiOff size={14} />}
            </span>

            <button
              id="btn-header-font-scale"
              type="button"
              className={`icon-pill-btn ${currentPrefs.fontScale === 'large' ? 'active' : ''}`}
              aria-label="Cambiar tamaño de letra"
              title="Aumentar o normalizar tamaño de texto"
              onClick={() =>
                void handleUpdatePreferences({
                  ...currentPrefs,
                  fontScale: currentPrefs.fontScale === 'large' ? 'normal' : 'large',
                })
              }
            >
              <Type size={15} />
              {currentPrefs.fontScale === 'large' ? 'A+' : 'A'}
            </button>

            <button
              id="btn-header-theme"
              type="button"
              className="icon-pill-btn"
              aria-label="Cambiar modo claro u oscuro"
              title="Alternar tema claro / oscuro"
              onClick={() =>
                void handleUpdatePreferences({
                  ...currentPrefs,
                  theme: currentPrefs.theme === 'dark' ? 'light' : 'dark',
                })
              }
            >
              {currentPrefs.theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className={`app-main ${showOnboarding || activeWorkout ? 'no-bottom-nav' : ''}`}>
        {loading ? (
          <div className="card" style={{ textAlign: 'center', padding: '2.5rem' }}>
            Cargando tu espacio seguro...
          </div>
        ) : showOnboarding ? (
          <OnboardingWizard
            initialProfile={editingProfileMode ? profile : null}
            isEditing={editingProfileMode}
            onComplete={handleSaveOnboardingProfile}
            onLoadDemo={handleLoadDemo}
            onOpenCloudSignIn={() => setShowWelcomeCloud(true)}
            onCancelEdit={
              editingProfileMode || creatingNewLocal
                ? () => {
                    setEditingProfileMode(false)
                    setCreatingNewLocal(false)
                  }
                : undefined
            }
          />
        ) : activeWorkout && profile ? (
          <ActiveWorkoutSession
            profile={profile}
            dayPlan={activeWorkout.day}
            checkIn={activeWorkout.checkIn}
            history={sessions}
            onExcludeExercisePermanently={handleExcludeExercisePermanently}
            onFinishSession={handleFinishWorkout}
            onAbortSession={() => setActiveWorkout(null)}
          />
        ) : profile && plan ? (
          <>
            {activeTab === 'today' && (
              <TodayView
                profile={profile}
                plan={plan}
                sessions={sessions}
                onStartWorkout={(adaptedDay, checkIn) =>
                  setActiveWorkout({ day: adaptedDay, checkIn })
                }
                onOpenCoach={() => setShowCoach(true)}
                onGoToRoutine={() => setActiveTab('routine')}
              />
            )}

            {activeTab === 'routine' && (
              <RoutineView
                profile={profile}
                plan={plan}
                onUpdateQuickSchedule={handleUpdateQuickSchedule}
                onExcludeExercisePermanently={handleExcludeExercisePermanently}
                onResetExcludedExercises={handleResetExcludedExercises}
              />
            )}

            {activeTab === 'health' && (
              <HealthProgressView
                profile={profile}
                plan={plan}
                sessions={sessions}
                healthLogs={healthLogs}
                onAddHealthLog={handleAddHealthLog}
              />
            )}

            {activeTab === 'profile' && (
              <ProfileSettingsView
                profile={profile}
                onEditFullProfile={() => setEditingProfileMode(true)}
                onUpdatePreferences={handleUpdatePreferences}
                onProfileImported={async (imported) => {
                  await loadProfileData(imported)
                  setActiveTab('today')
                }}
                onCreateNewLocalUser={() => setCreatingNewLocal(true)}
                onSyncCompleted={async () => {
                  const active = await getActiveProfile()
                  await loadProfileData(active)
                }}
              />
            )}
          </>
        ) : null}
      </main>

      {/* Bottom 4-tab Navigation */}
      {!loading && !showOnboarding && !activeWorkout && profile && (
        <nav className="bottom-nav" aria-label="Navegación principal">
          <div className="bottom-nav-inner">
            <button
              id="nav-tab-today"
              type="button"
              className={`nav-tab ${activeTab === 'today' ? 'active' : ''}`}
              onClick={() => setActiveTab('today')}
            >
              <Dumbbell size={20} />
              <span>Hoy</span>
            </button>
            <button
              id="nav-tab-routine"
              type="button"
              className={`nav-tab ${activeTab === 'routine' ? 'active' : ''}`}
              onClick={() => setActiveTab('routine')}
            >
              <CalendarDays size={20} />
              <span>Mi Rutina</span>
            </button>
            <button
              id="nav-tab-health"
              type="button"
              className={`nav-tab ${activeTab === 'health' ? 'active' : ''}`}
              onClick={() => setActiveTab('health')}
            >
              <Activity size={20} />
              <span>Salud</span>
            </button>
            <button
              id="nav-tab-profile"
              type="button"
              className={`nav-tab ${activeTab === 'profile' ? 'active' : ''}`}
              onClick={() => setActiveTab('profile')}
            >
              <User size={20} />
              <span>Perfil</span>
            </button>
          </div>
        </nav>
      )}

      {/* Hybrid AI Coach Drawer */}
      {showCoach && profile && plan && (
        <CoachModal profile={profile} plan={plan} onClose={() => setShowCoach(false)} />
      )}

      {/* Welcome Cloud Sign-In Modal */}
      {showWelcomeCloud && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel stack-md">
            <div className="row-between">
              <h3>Conectar cuenta Supabase ($0)</h3>
              <button
                id="btn-close-welcome-cloud"
                type="button"
                className="icon-pill-btn"
                onClick={() => setShowWelcomeCloud(false)}
              >
                <X size={18} />
              </button>
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
              Si ya tienes un proyecto gratuito en Supabase, ingresa tus datos para descargar tu perfil.
            </p>
            <div className="field-group">
              <label htmlFor="input-wcloud-url" className="field-label">
                Supabase URL (opcional si ya está configurada)
              </label>
              <input
                id="input-wcloud-url"
                type="url"
                className="input"
                placeholder="https://tu-proyecto.supabase.co"
                value={welcomeCloudUrl}
                onChange={(e) => setWelcomeCloudUrl(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label htmlFor="input-wcloud-key" className="field-label">
                Supabase Anon Key
              </label>
              <input
                id="input-wcloud-key"
                type="text"
                className="input"
                placeholder="eyJhbGci..."
                value={welcomeCloudAnon}
                onChange={(e) => setWelcomeCloudAnon(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label htmlFor="input-wcloud-email" className="field-label">
                Correo
              </label>
              <input
                id="input-wcloud-email"
                type="email"
                className="input"
                value={welcomeCloudEmail}
                onChange={(e) => setWelcomeCloudEmail(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label htmlFor="input-wcloud-pass" className="field-label">
                Contraseña
              </label>
              <input
                id="input-wcloud-pass"
                type="password"
                className="input"
                value={welcomeCloudPass}
                onChange={(e) => setWelcomeCloudPass(e.target.value)}
              />
            </div>
            {welcomeCloudMsg && <div className="banner banner-caution">{welcomeCloudMsg}</div>}
            <button
              id="btn-welcome-cloud-submit"
              type="button"
              className="btn btn-primary btn-full"
              onClick={() => void handleWelcomeCloudConnect()}
            >
              Conectar y sincronizar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
