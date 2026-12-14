import {
  Bot,
  Cloud,
  CloudOff,
  Download,
  Edit3,
  KeyRound,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  Type,
  Upload,
  UserPlus,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { exportLocalBackupJson, importLocalBackupJson } from '../db/database.ts'
import { getGeminiApiKey, saveGeminiApiKey } from '../services/aiCoach.ts'
import {
  getCurrentCloudUser,
  getSupabaseConfig,
  saveCustomSupabaseConfig,
  sendMagicLink,
  signInWithEmailPassword,
  signOutCloud,
  signUpWithEmailPassword,
  syncAllWithSupabase,
} from '../services/supabaseSync.ts'
import type { UserPreferences, UserProfile } from '../types/domain.ts'
import {
  ENVIRONMENT_LABELS,
  GOAL_LABELS,
  JOINT_LABELS,
  MEDICAL_LABELS,
} from '../types/domain.ts'

interface ProfileSettingsViewProps {
  profile: UserProfile
  onEditFullProfile: () => void
  onUpdatePreferences: (prefs: UserPreferences) => Promise<void>
  onProfileImported: (profile: UserProfile) => Promise<void>
  onCreateNewLocalUser: () => void
  onSyncCompleted: () => Promise<void>
}

export function ProfileSettingsView({
  profile,
  onEditFullProfile,
  onUpdatePreferences,
  onProfileImported,
  onCreateNewLocalUser,
  onSyncCompleted,
}: ProfileSettingsViewProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [cloudEmail, setCloudEmail] = useState('')
  const [cloudPassword, setCloudPassword] = useState('')
  const [cloudUserEmail, setCloudUserEmail] = useState<string | null>(null)
  const [cloudConfigured, setCloudConfigured] = useState(false)
  const [showAdvancedCloud, setShowAdvancedCloud] = useState(false)
  const [supaUrl, setSupaUrl] = useState('')
  const [supaAnonKey, setSupaAnonKey] = useState('')
  const [geminiKey, setGeminiKey] = useState('')
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    void (async () => {
      const cfg = await getSupabaseConfig()
      setCloudConfigured(cfg.source !== 'none')
      if (cfg.source === 'local') {
        setSupaUrl(cfg.url)
        setSupaAnonKey(cfg.anonKey)
      }
      const user = await getCurrentCloudUser()
      setCloudUserEmail(user?.email ?? null)
      const gKey = await getGeminiApiKey()
      setGeminiKey(gKey)
    })()
  }, [])

  const handleExportJson = async () => {
    const json = await exportLocalBackupJson(profile.id)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `vitalgym-respaldo-${profile.name.toLowerCase().replace(/\s+/g, '-')}.json`
    a.click()
    URL.revokeObjectURL(url)
    setStatusMessage('Respaldo descargado en formato JSON.')
  }

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text()
      const imported = await importLocalBackupJson(text)
      await onProfileImported(imported)
      setStatusMessage(`Perfil "${imported.name}" restaurado correctamente.`)
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'No se pudo leer el respaldo.')
    }
  }

  const handleSaveCloudKeys = async () => {
    setBusy(true)
    try {
      await saveCustomSupabaseConfig(supaUrl, supaAnonKey)
      const cfg = await getSupabaseConfig()
      setCloudConfigured(cfg.source !== 'none')
      setStatusMessage('Configuración gratuita de Supabase guardada.')
    } finally {
      setBusy(false)
    }
  }

  const handleSignIn = async () => {
    setBusy(true)
    setStatusMessage(null)
    try {
      const user = await signInWithEmailPassword(cloudEmail, cloudPassword)
      setCloudUserEmail(user.email ?? cloudEmail)
      const summary = await syncAllWithSupabase()
      await onSyncCompleted()
      setStatusMessage(
        `Sesión iniciada y sincronizada (${summary.pushedSessions} sesiones respaldadas).`,
      )
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Error al iniciar sesión.')
    } finally {
      setBusy(false)
    }
  }

  const handleSignUp = async () => {
    setBusy(true)
    setStatusMessage(null)
    try {
      const res = await signUpWithEmailPassword(cloudEmail, cloudPassword)
      if (res.needsConfirmation) {
        setStatusMessage('Cuenta creada: revisa tu correo para confirmar y luego inicia sesión.')
      } else if (res.user) {
        setCloudUserEmail(res.user.email ?? cloudEmail)
        await syncAllWithSupabase()
        await onSyncCompleted()
        setStatusMessage('Cuenta creada y datos sincronizados en la nube.')
      }
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Error al crear cuenta.')
    } finally {
      setBusy(false)
    }
  }

  const handleMagicLink = async () => {
    setBusy(true)
    setStatusMessage(null)
    try {
      await sendMagicLink(cloudEmail)
      setStatusMessage('Te enviamos un enlace mágico a tu correo para entrar sin contraseña.')
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Error al enviar enlace.')
    } finally {
      setBusy(false)
    }
  }

  const handleManualSync = async () => {
    setBusy(true)
    setStatusMessage(null)
    try {
      const res = await syncAllWithSupabase()
      await onSyncCompleted()
      setStatusMessage(
        `Sincronización completa: ${res.pushedSessions} sesiones locales y ${res.pulledSessions} nuevas descargadas.`,
      )
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Error de sincronización.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="stack-md">
      {/* Profile Summary Card */}
      <div className="card stack-md">
        <div className="row-between">
          <div>
            <span className="tag tag-teal">Perfil activo</span>
            <h1 style={{ marginTop: '0.35rem' }}>
              {profile.name} · {profile.age} años
            </h1>
          </div>
          <button
            id="btn-edit-full-profile"
            type="button"
            className="btn btn-primary btn-compact"
            onClick={onEditFullProfile}
          >
            <Edit3 size={16} />
            Editar perfil
          </button>
        </div>

        <div className="card-muted stack-xs" style={{ fontSize: '0.94rem' }}>
          <div>
            <strong>Objetivo:</strong> {GOAL_LABELS[profile.primaryGoal]}
            {profile.secondaryGoal ? ` + ${GOAL_LABELS[profile.secondaryGoal]}` : ''}
          </div>
          <div>
            <strong>Plan:</strong> {profile.daysPerWeek} días/semana · {profile.sessionMinutes} min ·{' '}
            {ENVIRONMENT_LABELS[profile.environment]}
          </div>
          <div>
            <strong>Articulaciones cuidadas:</strong>{' '}
            {profile.jointConditions.length > 0
              ? profile.jointConditions.map((j) => JOINT_LABELS[j]).join(', ')
              : 'Ninguna'}
          </div>
          <div>
            <strong>Condiciones médicas:</strong>{' '}
            {profile.medicalConditions.length > 0
              ? profile.medicalConditions.map((m) => MEDICAL_LABELS[m]).join(', ')
              : 'Ninguna'}
          </div>
        </div>

        <button
          id="btn-new-local-profile"
          type="button"
          className="btn btn-secondary btn-full"
          onClick={onCreateNewLocalUser}
        >
          <UserPlus size={18} />
          Crear otro perfil en este dispositivo (ej. familiar)
        </button>
      </div>

      {/* Accessibility & Reading Preferences */}
      <div className="card stack-sm">
        <h2>Accesibilidad y lectura</h2>

        <div className="row-between">
          <div>
            <div style={{ fontWeight: 600 }}>Tamaño de letra</div>
            <div className="field-hint">Aumenta textos y botones para leer sin gafas</div>
          </div>
          <button
            id="btn-pref-font-scale"
            type="button"
            className={`btn btn-compact ${
              profile.preferences.fontScale === 'large' ? 'btn-primary' : 'btn-secondary'
            }`}
            onClick={() =>
              void onUpdatePreferences({
                ...profile.preferences,
                fontScale: profile.preferences.fontScale === 'large' ? 'normal' : 'large',
              })
            }
          >
            <Type size={16} />
            {profile.preferences.fontScale === 'large' ? 'Grande (A+)' : 'Normal (A)'}
          </button>
        </div>

        <div className="row-between">
          <div>
            <div style={{ fontWeight: 600 }}>Apariencia de pantalla</div>
            <div className="field-hint">Tema claro cálido o modo oscuro de alto contraste</div>
          </div>
          <button
            id="btn-pref-theme"
            type="button"
            className="btn btn-secondary btn-compact"
            onClick={() =>
              void onUpdatePreferences({
                ...profile.preferences,
                theme: profile.preferences.theme === 'dark' ? 'light' : 'dark',
              })
            }
          >
            {profile.preferences.theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            {profile.preferences.theme === 'dark' ? 'Cambiar a Claro' : 'Cambiar a Oscuro'}
          </button>
        </div>

        <div className="row-between">
          <div>
            <div style={{ fontWeight: 600 }}>Aviso sonoro de descanso</div>
            <div className="field-hint">Campanita suave cuando termina el cronómetro</div>
          </div>
          <button
            id="btn-pref-sound"
            type="button"
            className="btn btn-secondary btn-compact"
            onClick={() =>
              void onUpdatePreferences({
                ...profile.preferences,
                soundEnabled: !profile.preferences.soundEnabled,
              })
            }
          >
            {profile.preferences.soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
            {profile.preferences.soundEnabled ? 'Activado' : 'Silenciado'}
          </button>
        </div>
      </div>

      {/* Cloud Sync (Supabase Free Tier $0) */}
      <div className="card stack-md">
        <div className="row-between">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {cloudUserEmail ? (
              <Cloud size={20} color="var(--accent-primary)" />
            ) : (
              <CloudOff size={20} color="var(--text-muted)" />
            )}
            <h2>Cuenta y respaldo en la nube ($0)</h2>
          </div>
          <button
            id="btn-toggle-cloud-config"
            type="button"
            className="btn btn-ghost btn-compact"
            onClick={() => setShowAdvancedCloud((v) => !v)}
          >
            <KeyRound size={15} />
            Configurar servidor
          </button>
        </div>

        <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
          Tus datos siempre se guardan localmente en este dispositivo. Opcionalmente puedes conectar una
          cuenta gratuita en Supabase para sincronizar entre celular y computador.
        </p>

        {showAdvancedCloud && (
          <div className="card-muted stack-sm">
            <div className="field-group">
              <label htmlFor="input-supa-url" className="field-label">
                Supabase Project URL
              </label>
              <input
                id="input-supa-url"
                type="url"
                className="input"
                placeholder="https://tu-proyecto.supabase.co"
                value={supaUrl}
                onChange={(e) => setSupaUrl(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label htmlFor="input-supa-key" className="field-label">
                Supabase Anon Key (pública)
              </label>
              <input
                id="input-supa-key"
                type="text"
                className="input"
                placeholder="eyJhbGci..."
                value={supaAnonKey}
                onChange={(e) => setSupaAnonKey(e.target.value)}
              />
            </div>
            <button
              id="btn-save-supa-config"
              type="button"
              className="btn btn-soft btn-compact"
              onClick={() => void handleSaveCloudKeys()}
              disabled={busy}
            >
              Guardar configuración Supabase
            </button>
          </div>
        )}

        {cloudUserEmail ? (
          <div className="stack-sm">
            <div className="banner banner-teal">
              Conectado como <strong>{cloudUserEmail}</strong>
            </div>
            <div className="row-wrap">
              <button
                id="btn-cloud-sync-now"
                type="button"
                className="btn btn-primary btn-compact"
                onClick={() => void handleManualSync()}
                disabled={busy}
              >
                <RefreshCw size={16} />
                Sincronizar ahora
              </button>
              <button
                id="btn-cloud-signout"
                type="button"
                className="btn btn-secondary btn-compact"
                onClick={async () => {
                  await signOutCloud()
                  setCloudUserEmail(null)
                  setStatusMessage('Sesión en la nube cerrada. Tus datos locales permanecen seguros.')
                }}
              >
                <LogOut size={16} />
                Cerrar sesión
              </button>
            </div>
          </div>
        ) : cloudConfigured ? (
          <div className="stack-sm">
            <div className="field-group">
              <label htmlFor="input-cloud-email" className="field-label">
                Correo electrónico
              </label>
              <input
                id="input-cloud-email"
                type="email"
                className="input"
                placeholder="tu-correo@ejemplo.com"
                value={cloudEmail}
                onChange={(e) => setCloudEmail(e.target.value)}
              />
            </div>
            <div className="field-group">
              <label htmlFor="input-cloud-password" className="field-label">
                Contraseña (o usa Enlace Mágico abajo)
              </label>
              <input
                id="input-cloud-password"
                type="password"
                className="input"
                placeholder="Mínimo 6 caracteres"
                value={cloudPassword}
                onChange={(e) => setCloudPassword(e.target.value)}
              />
            </div>
            <div className="row-wrap">
              <button
                id="btn-cloud-signin"
                type="button"
                className="btn btn-primary btn-compact"
                onClick={() => void handleSignIn()}
                disabled={!cloudEmail || !cloudPassword || busy}
              >
                Entrar
              </button>
              <button
                id="btn-cloud-signup"
                type="button"
                className="btn btn-soft btn-compact"
                onClick={() => void handleSignUp()}
                disabled={!cloudEmail || !cloudPassword || busy}
              >
                Crear cuenta
              </button>
              <button
                id="btn-cloud-magic-link"
                type="button"
                className="btn btn-secondary btn-compact"
                onClick={() => void handleMagicLink()}
                disabled={!cloudEmail || busy}
              >
                Enviar enlace mágico
              </button>
            </div>
          </div>
        ) : (
          <div className="banner banner-info">
            Modo 100% local activo ($0). Si en el futuro creas un proyecto gratuito en Supabase, pega tu
            URL y Anon Key arriba en “Configurar servidor”.
          </div>
        )}
      </div>

      {/* Optional Gemini AI Key + Local JSON Backup */}
      <div className="card stack-md">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Bot size={20} color="var(--accent-primary)" />
          <h2>Asistente IA opcional y respaldo manual</h2>
        </div>

        <div className="field-group">
          <label htmlFor="input-gemini-key" className="field-label">
            Clave gratuita de Google Gemini (opcional)
          </label>
          <div className="row-between">
            <input
              id="input-gemini-key"
              type="password"
              className="input"
              placeholder="AIza... (vacío = Coach fisiológico offline)"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              style={{ flex: 1 }}
            />
            <button
              id="btn-save-gemini-key"
              type="button"
              className="btn btn-secondary btn-compact"
              onClick={async () => {
                await saveGeminiApiKey(geminiKey)
                setStatusMessage('Configuración del Coach IA guardada.')
              }}
            >
              Guardar
            </button>
          </div>
        </div>

        <div className="row-wrap">
          <button
            id="btn-export-json"
            type="button"
            className="btn btn-secondary btn-compact"
            onClick={() => void handleExportJson()}
          >
            <Download size={16} />
            Exportar copia JSON
          </button>

          <button
            id="btn-import-json"
            type="button"
            className="btn btn-secondary btn-compact"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={16} />
            Restaurar copia JSON
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void handleImportJson(f)
            }}
          />
        </div>

        {statusMessage && (
          <div className="banner banner-teal" role="status">
            {statusMessage}
          </div>
        )}
      </div>
    </section>
  )
}
