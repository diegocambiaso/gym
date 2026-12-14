import {
  Activity,
  Check,
  Copy,
  FileText,
  HeartPulse,
  Plus,
  Printer,
  Share2,
  TrendingUp,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { createUuid } from '../db/database.ts'
import type {
  GeneratedRoutinePlan,
  HealthMetricLog,
  UserProfile,
  WorkoutSessionLog,
} from '../types/domain.ts'
import { GOAL_LABELS, JOINT_LABELS, MEDICAL_LABELS } from '../types/domain.ts'
import { createQrMatrix } from '../utils/qrCode.ts'

interface HealthProgressViewProps {
  profile: UserProfile
  plan: GeneratedRoutinePlan
  sessions: WorkoutSessionLog[]
  healthLogs: HealthMetricLog[]
  onAddHealthLog: (log: HealthMetricLog) => Promise<void>
}

interface TrendPoint {
  label: string
  value: number
  secondaryValue?: number
}

function formatShortDate(iso: string): string {
  const d = new Date(iso)
  return `${d.getDate()}/${d.getMonth() + 1}`
}

export function HealthProgressView({
  profile,
  plan,
  sessions,
  healthLogs,
  onAddHealthLog,
}: HealthProgressViewProps) {
  const [showLogForm, setShowLogForm] = useState(false)
  const [showMedicalPreview, setShowMedicalPreview] = useState(false)
  const [showShareModal, setShowShareModal] = useState(false)
  const [copiedUrl, setCopiedUrl] = useState(false)

  // Quick metric inputs
  const [weightKg, setWeightKg] = useState('')
  const [systolicBp, setSystolicBp] = useState('')
  const [diastolicBp, setDiastolicBp] = useState('')
  const [glucoseMgDl, setGlucoseMgDl] = useState('')
  const [jointComfortScore, setJointComfortScore] = useState<1 | 2 | 3 | 4 | 5>(4)
  const [energyScore, setEnergyScore] = useState<1 | 2 | 3 | 4 | 5>(4)
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)

  const [todayDate] = useState(() => new Date())

  // Weekly strip (Mon -> Sun of current week)
  const weekDays = useMemo(() => {
    const dayOfWeek = (todayDate.getDay() + 6) % 7 // 0 = Lun
    const monday = new Date(todayDate)
    monday.setHours(0, 0, 0, 0)
    monday.setDate(todayDate.getDate() - dayOfWeek)

    const labels = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']
    return labels.map((label, idx) => {
      const target = new Date(monday)
      target.setDate(monday.getDate() + idx)
      const ymd = target.toISOString().slice(0, 10)
      const trained = sessions.some((s) => s.performedAt.slice(0, 10) === ymd)
      return { label, trained }
    })
  }, [sessions, todayDate])

  const sessionsThisWeek = weekDays.filter((d) => d.trained).length

  // Comfort & energy points combining sessions & healthLogs
  const comfortSeries = useMemo<TrendPoint[]>(() => {
    const combined = [
      ...sessions.map((s) => ({
        date: s.performedAt,
        joint: s.jointComfortAfter,
        energy: s.energyAfter,
      })),
      ...healthLogs
        .filter((h) => h.jointComfortScore !== undefined)
        .map((h) => ({
          date: h.recordedAt,
          joint: h.jointComfortScore!,
          energy: h.energyScore ?? h.jointComfortScore!,
        })),
    ].sort((a, b) => a.date.localeCompare(b.date))

    return combined.slice(-8).map((pt) => ({
      label: formatShortDate(pt.date),
      value: pt.joint,
      secondaryValue: pt.energy,
    }))
  }, [sessions, healthLogs])

  // Strength load progression on top tracked exercise
  const strengthProgress = useMemo(() => {
    const counts = new Map<string, { name: string; points: TrendPoint[] }>()
    const sortedSessions = [...sessions].sort((a, b) => a.performedAt.localeCompare(b.performedAt))

    for (const s of sortedSessions) {
      for (const ex of s.exercises) {
        const loads = ex.setsCompleted
          .map((set) => set.loadKg)
          .filter((v): v is number => v !== null && v > 0)
        if (loads.length === 0) continue
        const maxLoad = Math.max(...loads)
        const existing = counts.get(ex.exerciseId) ?? { name: ex.exerciseName, points: [] }
        existing.points.push({ label: formatShortDate(s.performedAt), value: maxLoad })
        counts.set(ex.exerciseId, existing)
      }
    }

    let best: { name: string; points: TrendPoint[] } | null = null
    for (const item of counts.values()) {
      if (!best || item.points.length > best.points.length) {
        best = item
      }
    }
    return best
  }, [sessions])

  // Weight & BP series
  const weightSeries = useMemo<TrendPoint[]>(
    () =>
      healthLogs
        .filter((h) => typeof h.weightKg === 'number')
        .slice(-8)
        .map((h) => ({ label: formatShortDate(h.recordedAt), value: h.weightKg! })),
    [healthLogs],
  )

  const bpSeries = useMemo<TrendPoint[]>(
    () =>
      healthLogs
        .filter((h) => typeof h.systolicBp === 'number')
        .slice(-8)
        .map((h) => ({
          label: formatShortDate(h.recordedAt),
          value: h.systolicBp!,
          secondaryValue: h.diastolicBp,
        })),
    [healthLogs],
  )

  const handleSaveLog = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const now = new Date().toISOString()
      const log: HealthMetricLog = {
        id: createUuid(),
        profileId: profile.id,
        recordedAt: now,
        weightKg: weightKg ? Number(weightKg) : undefined,
        systolicBp: systolicBp ? Number(systolicBp) : undefined,
        diastolicBp: diastolicBp ? Number(diastolicBp) : undefined,
        glucoseMgDl: glucoseMgDl ? Number(glucoseMgDl) : undefined,
        jointComfortScore,
        energyScore,
        notes: notes.trim() || undefined,
        updatedAt: now,
      }
      await onAddHealthLog(log)
      setWeightKg('')
      setSystolicBp('')
      setDiastolicBp('')
      setGlucoseMgDl('')
      setNotes('')
      setShowLogForm(false)
    } finally {
      setSaving(false)
    }
  }

  const shareUrl =
    typeof window !== 'undefined'
      ? new URL(import.meta.env.BASE_URL, window.location.origin).href
      : 'https://vitalgym.app'
  const qrMatrix = useMemo(() => createQrMatrix(shareUrl), [shareUrl])

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'VitalGym — Entrenamiento Seguro',
          text: 'Te comparto VitalGym, una app sencilla y gratuita para entrenar cuidando edad, articulaciones y salud.',
          url: shareUrl,
        })
        return
      } catch {
        // Fallback to copying URL if dismissed
      }
    }
    await navigator.clipboard?.writeText(shareUrl)
    setCopiedUrl(true)
    window.setTimeout(() => setCopiedUrl(false), 2500)
  }

  const latestHealth = healthLogs[healthLogs.length - 1] ?? null

  return (
    <section className="stack-md">
      {/* Weekly Consistency Card */}
      <div className="card stack-md no-print">
        <div className="row-between">
          <div>
            <span className="tag tag-teal">Constancia semanal</span>
            <h1 style={{ marginTop: '0.35rem' }}>Tu salud y progreso</h1>
          </div>
          <button
            id="btn-open-share-modal"
            type="button"
            className="btn btn-soft btn-compact"
            onClick={() => setShowShareModal(true)}
          >
            <Share2 size={16} />
            Compartir
          </button>
        </div>

        <p style={{ color: 'var(--text-secondary)' }}>
          Esta semana completaste{' '}
          <strong className="tabular">
            {sessionsThisWeek} de {profile.daysPerWeek}
          </strong>{' '}
          sesiones objetivo · Total acumulado:{' '}
          <strong className="tabular">
            {sessions.length} {sessions.length === 1 ? 'sesión' : 'sesiones'}
          </strong>
          .
        </p>

        <div className="week-dots">
          {weekDays.map((day) => (
            <div key={day.label} className={`week-day-pill ${day.trained ? 'done' : ''}`}>
              <span>{day.label}</span>
              <span className="week-day-circle">
                {day.trained ? <Check size={14} /> : null}
              </span>
            </div>
          ))}
        </div>

        <div className="row-wrap">
          <button
            id="btn-toggle-health-log-form"
            type="button"
            className="btn btn-primary btn-compact"
            onClick={() => setShowLogForm((v) => !v)}
          >
            <Plus size={17} />
            Registrar bienestar o mediciones
          </button>

          <button
            id="btn-toggle-medical-report"
            type="button"
            className="btn btn-secondary btn-compact"
            onClick={() => setShowMedicalPreview((v) => !v)}
          >
            <FileText size={17} />
            {showMedicalPreview ? 'Ocultar informe médico' : 'Informe para médico / PDF'}
          </button>
        </div>
      </div>

      {/* Quick Health Log Form */}
      {showLogForm && (
        <form className="card stack-md no-print" onSubmit={(e) => void handleSaveLog(e)}>
          <div className="row-between">
            <h3>Nuevo registro de salud</h3>
            <button
              id="btn-close-health-form"
              type="button"
              className="icon-pill-btn"
              onClick={() => setShowLogForm(false)}
            >
              <X size={17} />
            </button>
          </div>

          <div className="grid-2 grid-2-responsive">
            <div className="field-group">
              <label htmlFor="input-health-weight" className="field-label">
                Peso corporal (kg, opcional)
              </label>
              <input
                id="input-health-weight"
                type="number"
                step="0.1"
                className="input"
                placeholder="Ej. 78.5"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="input-health-glucose" className="field-label">
                Glucosa (mg/dL, opcional)
              </label>
              <input
                id="input-health-glucose"
                type="number"
                className="input"
                placeholder="Ej. 102"
                value={glucoseMgDl}
                onChange={(e) => setGlucoseMgDl(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="input-health-systolic" className="field-label">
                Presión sistólica (alta, opcional)
              </label>
              <input
                id="input-health-systolic"
                type="number"
                className="input"
                placeholder="Ej. 126"
                value={systolicBp}
                onChange={(e) => setSystolicBp(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="input-health-diastolic" className="field-label">
                Presión diastólica (baja, opcional)
              </label>
              <input
                id="input-health-diastolic"
                type="number"
                className="input"
                placeholder="Ej. 80"
                value={diastolicBp}
                onChange={(e) => setDiastolicBp(e.target.value)}
              />
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">Comodidad articular general (1–5)</span>
            <div className="row-wrap">
              {([1, 2, 3, 4, 5] as Array<1 | 2 | 3 | 4 | 5>).map((v) => (
                <button
                  key={v}
                  id={`btn-log-joint-${v}`}
                  type="button"
                  className={`chip ${jointComfortScore === v ? 'selected' : ''}`}
                  onClick={() => setJointComfortScore(v)}
                >
                  {v} / 5
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">Energía diaria (1–5)</span>
            <div className="row-wrap">
              {([1, 2, 3, 4, 5] as Array<1 | 2 | 3 | 4 | 5>).map((v) => (
                <button
                  key={v}
                  id={`btn-log-energy-${v}`}
                  type="button"
                  className={`chip ${energyScore === v ? 'selected' : ''}`}
                  onClick={() => setEnergyScore(v)}
                >
                  {v} / 5
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="input-health-notes" className="field-label">
              Nota breve (opcional)
            </label>
            <input
              id="input-health-notes"
              type="text"
              className="input"
              placeholder="Ej. Dormí mejor y menos rigidez en las mañanas"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <button
            id="btn-save-health-log"
            type="submit"
            className="btn btn-primary btn-full"
            disabled={saving}
          >
            {saving ? 'Guardando...' : 'Guardar registro de salud'}
          </button>
        </form>
      )}

      {/* Charts Section */}
      <div className="stack-md no-print">
        <div className="card stack-sm">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Activity size={20} color="var(--accent-primary)" />
            <h3>Bienestar articular y energía (1 a 5)</h3>
          </div>
          {comfortSeries.length >= 2 ? (
            <MiniLineChart
              points={comfortSeries}
              minY={1}
              maxY={5}
              unit="/5"
              primaryLabel="Comodidad articular"
              secondaryLabel="Energía"
            />
          ) : (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
              Completa 2 sesiones o registros para ver tu tendencia de bienestar articular.
            </p>
          )}
        </div>

        {strengthProgress && strengthProgress.points.length >= 2 && (
          <div className="card stack-sm">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <TrendingUp size={20} color="var(--accent-primary)" />
              <h3>Evolución de fuerza segura</h3>
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
              Ejercicio de referencia: <strong>{strengthProgress.name}</strong>
            </p>
            <MiniLineChart
              points={strengthProgress.points}
              unit=" kg"
              primaryLabel="Carga controlada"
            />
          </div>
        )}

        {(weightSeries.length >= 2 || bpSeries.length >= 2) && (
          <div className="card stack-md">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <HeartPulse size={20} color="var(--accent-primary)" />
              <h3>Indicadores de salud registrados</h3>
            </div>

            {bpSeries.length >= 2 && (
              <div className="stack-xs">
                <strong style={{ fontSize: '0.93rem' }}>Presión arterial (mmHg)</strong>
                <MiniLineChart
                  points={bpSeries}
                  unit=" mmHg"
                  primaryLabel="Sistólica"
                  secondaryLabel="Diastólica"
                />
              </div>
            )}

            {weightSeries.length >= 2 && (
              <div className="stack-xs">
                <strong style={{ fontSize: '0.93rem' }}>Peso corporal (kg)</strong>
                <MiniLineChart points={weightSeries} unit=" kg" primaryLabel="Peso" />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Medical Summary Report (Visible when toggled, and always included in print) */}
      <div className={showMedicalPreview ? 'stack-sm' : 'print-only'}>
        {showMedicalPreview && (
          <div className="row-between no-print">
            <h3>Vista previa de informe clínico</h3>
            <button
              id="btn-print-medical-pdf"
              type="button"
              className="btn btn-primary btn-compact"
              onClick={() => window.print()}
            >
              <Printer size={17} />
              Imprimir / Guardar PDF
            </button>
          </div>
        )}

        <article className="medical-report stack-md">
          <div className="row-between" style={{ borderBottom: '2px solid #226D59', paddingBottom: '0.75rem' }}>
            <div>
              <h2>Informe de Entrenamiento y Salud — VitalGym</h2>
              <p style={{ fontSize: '0.9rem' }}>
                Generado el {todayDate.toLocaleDateString('es-ES', { dateStyle: 'long' })}
              </p>
            </div>
          </div>

          <div className="grid-2">
            <div>
              <strong>Paciente / Usuario:</strong> {profile.name} ({profile.age} años)
              <br />
              <strong>Objetivo principal:</strong> {GOAL_LABELS[profile.primaryGoal]}
              <br />
              <strong>Frecuencia:</strong> {profile.daysPerWeek} días/semana · {profile.sessionMinutes} min
            </div>
            <div>
              <strong>Zonas articulares protegidas:</strong>{' '}
              {profile.jointConditions.length > 0
                ? profile.jointConditions.map((j) => JOINT_LABELS[j]).join(', ')
                : 'Ninguna reportada'}
              <br />
              <strong>Condiciones médicas:</strong>{' '}
              {profile.medicalConditions.length > 0
                ? profile.medicalConditions.map((m) => MEDICAL_LABELS[m]).join(', ')
                : 'Ninguna reportada'}
              <br />
              <strong>Sesiones completadas:</strong> {sessions.length}
            </div>
          </div>

          {latestHealth && (
            <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: '8px' }}>
              <strong>Último registro de salud ({formatShortDate(latestHealth.recordedAt)}):</strong>{' '}
              {latestHealth.weightKg ? `Peso ${latestHealth.weightKg} kg · ` : ''}
              {latestHealth.systolicBp
                ? `Presión ${latestHealth.systolicBp}/${latestHealth.diastolicBp ?? '--'} mmHg · `
                : ''}
              {latestHealth.glucoseMgDl ? `Glucosa ${latestHealth.glucoseMgDl} mg/dL · ` : ''}
              {latestHealth.jointComfortScore
                ? `Bienestar articular ${latestHealth.jointComfortScore}/5`
                : ''}
            </div>
          )}

          <div>
            <h3>Adaptaciones biomecánicas aplicadas</h3>
            <ul style={{ margin: '0.4rem 0 0', paddingLeft: '1.2rem' }}>
              {plan.adaptationsApplied.map((a, idx) => (
                <li key={idx}>{a}</li>
              ))}
            </ul>
          </div>

          <div>
            <h3>Esquema de rutina actual ({plan.splitLabel})</h3>
            <table className="medical-table">
              <thead>
                <tr>
                  <th>Día</th>
                  <th>Ejercicios principales prescritos</th>
                </tr>
              </thead>
              <tbody>
                {plan.days.map((day) => (
                  <tr key={day.dayNumber}>
                    <td>
                      <strong>{day.title}</strong>
                    </td>
                    <td>
                      {day.exercises
                        .filter((e) => e.exercise.phase === 'main')
                        .map(
                          (e) =>
                            `${e.exercise.name} (${e.sets}×${
                              e.durationSeconds ? `${e.durationSeconds}s` : `${e.targetReps}r`
                            })`,
                        )
                        .join(' · ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      </div>

      {/* Share App Modal with Offline Scannable QR Code */}
      {showShareModal && (
        <div className="modal-backdrop no-print" role="dialog" aria-modal="true" aria-labelledby="share-modal-title">
          <div className="modal-panel stack-md" style={{ textAlign: 'center' }}>
            <div className="row-between">
              <h2 id="share-modal-title">Compartir VitalGym</h2>
              <button
                id="btn-close-share-modal"
                type="button"
                className="icon-pill-btn"
                onClick={() => setShowShareModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              Comparte la app con familiares o amigos para que creen su propia rutina segura según su edad y salud.
            </p>

            <div
              style={{
                display: 'inline-block',
                margin: '0 auto',
                padding: '0.9rem',
                background: '#ffffff',
                borderRadius: '14px',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <svg
                width="176"
                height="176"
                viewBox={`0 0 ${qrMatrix.length + 4} ${qrMatrix.length + 4}`}
                role="img"
                aria-label="Código QR para abrir VitalGym"
              >
                <rect width={qrMatrix.length + 4} height={qrMatrix.length + 4} fill="#ffffff" />
                {qrMatrix.map((row, rIdx) =>
                  row.map((dark, cIdx) =>
                    dark ? (
                      <rect
                        key={`${rIdx}-${cIdx}`}
                        x={cIdx + 2}
                        y={rIdx + 2}
                        width={1}
                        height={1}
                        fill="#16202A"
                      />
                    ) : null,
                  ),
                )}
              </svg>
            </div>

            <div className="stack-xs">
              <button
                id="btn-share-native"
                type="button"
                className="btn btn-primary btn-full"
                onClick={() => void handleNativeShare()}
              >
                <Share2 size={18} />
                Enviar enlace por WhatsApp / Mensajes
              </button>
              <button
                id="btn-copy-share-url"
                type="button"
                className="btn btn-secondary btn-full"
                onClick={async () => {
                  await navigator.clipboard?.writeText(shareUrl)
                  setCopiedUrl(true)
                  window.setTimeout(() => setCopiedUrl(false), 2500)
                }}
              >
                <Copy size={18} />
                {copiedUrl ? 'Enlace copiado al portapapeles' : `Copiar enlace (${shareUrl})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

function MiniLineChart({
  points,
  minY,
  maxY,
  unit,
  primaryLabel,
  secondaryLabel,
}: {
  points: TrendPoint[]
  minY?: number
  maxY?: number
  unit: string
  primaryLabel: string
  secondaryLabel?: string
}) {
  const allVals = points.flatMap((p) =>
    p.secondaryValue !== undefined ? [p.value, p.secondaryValue] : [p.value],
  )
  const rawMin = minY ?? Math.min(...allVals)
  const rawMax = maxY ?? Math.max(...allVals)
  const pad = rawMax === rawMin ? 2 : (rawMax - rawMin) * 0.15
  const yMin = minY !== undefined ? minY : rawMin - pad
  const yMax = maxY !== undefined ? maxY : rawMax + pad

  const w = 360
  const h = 150
  const padX = 28
  const padY = 20

  const getX = (idx: number) =>
    points.length === 1
      ? w / 2
      : padX + (idx / (points.length - 1)) * (w - padX * 2)

  const getY = (val: number) =>
    h - padY - ((val - yMin) / Math.max(0.001, yMax - yMin)) * (h - padY * 2)

  const primaryPath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(p.value).toFixed(1)}`)
    .join(' ')

  const hasSecondary = points.every((p) => p.secondaryValue !== undefined)
  const secondaryPath = hasSecondary
    ? points
        .map(
          (p, idx) =>
            `${idx === 0 ? 'M' : 'L'} ${getX(idx).toFixed(1)} ${getY(p.secondaryValue!).toFixed(1)}`,
        )
        .join(' ')
    : null

  return (
    <div className="chart-box stack-xs">
      <svg viewBox={`0 0 ${w} ${h}`} aria-label={primaryLabel}>
        {/* Horizontal subtle guide lines */}
        {[0, 0.5, 1].map((frac) => {
          const yy = padY + frac * (h - padY * 2)
          return (
            <line
              key={frac}
              x1={padX}
              y1={yy}
              x2={w - padX}
              y2={yy}
              stroke="var(--border-subtle)"
              strokeDasharray="4 4"
            />
          )
        })}

        {secondaryPath && (
          <path
            d={secondaryPath}
            fill="none"
            stroke="var(--caution-color)"
            strokeWidth="2.5"
            strokeDasharray="5 4"
            strokeLinecap="round"
          />
        )}

        <path
          d={primaryPath}
          fill="none"
          stroke="var(--accent-primary)"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((p, idx) => {
          const cx = getX(idx)
          const cy = getY(p.value)
          return (
            <g key={idx}>
              <circle cx={cx} cy={cy} r="5" fill="var(--accent-primary)" />
              <text
                x={cx}
                y={cy - 9}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fill="var(--text-primary)"
              >
                {p.value}
              </text>
              <text
                x={cx}
                y={h - 4}
                textAnchor="middle"
                fontSize="10"
                fill="var(--text-muted)"
              >
                {p.label}
              </text>
            </g>
          )
        })}
      </svg>

      <div className="row-wrap" style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: '50%',
              background: 'var(--accent-primary)',
              display: 'inline-block',
            }}
          />
          {primaryLabel}: <strong>{points[points.length - 1].value}{unit}</strong>
        </span>
        {secondaryLabel && hasSecondary && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            <span
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: 'var(--caution-color)',
                display: 'inline-block',
              }}
            />
            {secondaryLabel}:{' '}
            <strong>{points[points.length - 1].secondaryValue}{unit}</strong>
          </span>
        )}
      </div>
    </div>
  )
}
