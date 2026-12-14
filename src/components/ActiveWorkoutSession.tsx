import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  HeartHandshake,
  PauseCircle,
  RefreshCw,
  Timer,
  Wind,
  X,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { createUuid } from '../db/database.ts'
import { computeNextPrescription, findSafeAlternatives } from '../engine/routineGenerator.ts'
import type {
  CompletedExerciseLog,
  CompletedSetLog,
  DailyCheckIn,
  Exercise,
  ExerciseFeedback,
  JointCondition,
  PrescribedExercise,
  UserProfile,
  WorkoutDayPlan,
  WorkoutSessionLog,
} from '../types/domain.ts'
import { JOINT_LABELS } from '../types/domain.ts'
import { ExerciseDiagram } from './ExerciseDiagram.tsx'

interface ActiveWorkoutSessionProps {
  profile: UserProfile
  dayPlan: WorkoutDayPlan
  checkIn: DailyCheckIn
  history: WorkoutSessionLog[]
  onExcludeExercisePermanently: (exerciseId: string) => Promise<void>
  onFinishSession: (log: WorkoutSessionLog) => Promise<void>
  onAbortSession: () => void
}

const PHASE_LABELS: Record<Exercise['phase'], string> = {
  warmup: 'Calentamiento y Movilidad',
  main: 'Bloque Principal',
  cooldown: 'Cardio Suave y Calma',
}

function playGentleBell(enabled: boolean) {
  if (!enabled) return
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(528, ctx.currentTime)
    gain.gain.setValueAtTime(0.08, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.55)
  } catch {
    // Silenciar si el navegador restringe audio automático
  }
}

export function ActiveWorkoutSession({
  profile,
  dayPlan,
  checkIn,
  history,
  onExcludeExercisePermanently,
  onFinishSession,
  onAbortSession,
}: ActiveWorkoutSessionProps) {
  const [startedAt] = useState(() => Date.now())
  const [items, setItems] = useState<PrescribedExercise[]>(dayPlan.exercises)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [currentSet, setCurrentSet] = useState(1)

  const currentItem = items[currentIndex]

  const [loadKg, setLoadKg] = useState<number>(currentItem?.suggestedLoadKg ?? 0)
  const [repsOrSec, setRepsOrSec] = useState<number>(
    currentItem?.durationSeconds ?? currentItem?.targetReps ?? 10,
  )

  const [setsCompletedForCurrent, setSetsCompletedForCurrent] = useState<CompletedSetLog[]>([])
  const [completedExercises, setCompletedExercises] = useState<CompletedExerciseLog[]>([])
  const [swappedMap, setSwappedMap] = useState<Record<number, string>>({})

  // Rest timer state
  const [restSecondsLeft, setRestSecondsLeft] = useState<number | null>(null)
  const [awaitingFeedback, setAwaitingFeedback] = useState(false)
  const [hadDiscomfortThisEx, setHadDiscomfortThisEx] = useState(false)

  // Discomfort swap modal state
  const [showDiscomfortModal, setShowDiscomfortModal] = useState(false)
  const [extraDiscomfortJoint, setExtraDiscomfortJoint] = useState<JointCondition | null>(null)

  // Completion screen state
  const [sessionCompletedScreen, setSessionCompletedScreen] = useState(false)
  const [jointComfortAfter, setJointComfortAfter] = useState<1 | 2 | 3 | 4 | 5>(4)
  const [energyAfter, setEnergyAfter] = useState<1 | 2 | 3 | 4 | 5>(4)
  const [sessionNotes, setSessionNotes] = useState('')
  const [savingSession, setSavingSession] = useState(false)

  // Countdown tick (only updates state asynchronously inside setTimeout callback)
  useEffect(() => {
    if (restSecondsLeft === null) return
    const timer = window.setTimeout(() => {
      if (restSecondsLeft <= 1) {
        playGentleBell(profile.preferences.soundEnabled)
        setRestSecondsLeft(null)
      } else {
        setRestSecondsLeft(restSecondsLeft - 1)
      }
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [restSecondsLeft, profile.preferences.soundEnabled])

  if (!currentItem && !sessionCompletedScreen) {
    return null
  }

  const totalExercises = items.length
  const progressPct = sessionCompletedScreen
    ? 100
    : Math.round(((currentIndex + (currentSet - 1) / Math.max(1, currentItem.sets)) / totalExercises) * 100)

  const handleCompleteSet = () => {
    const recordedSet: CompletedSetLog = {
      setNumber: currentSet,
      repsOrSeconds: repsOrSec,
      loadKg: currentItem.exercise.loadUnit === 'kg' ? loadKg : null,
    }
    const updatedSets = [...setsCompletedForCurrent, recordedSet]
    setSetsCompletedForCurrent(updatedSets)

    if (currentSet < currentItem.sets) {
      setCurrentSet((s) => s + 1)
      setRestSecondsLeft(currentItem.restSeconds)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
      setRestSecondsLeft(null)
      if (currentItem.exercise.phase === 'main') {
        setAwaitingFeedback(true)
      } else {
        advanceToNextExercise(updatedSets, 'just_right')
      }
    }
  }

  const advanceToNextExercise = (
    setsToSave: CompletedSetLog[],
    feedback: ExerciseFeedback,
  ) => {
    const entry: CompletedExerciseLog = {
      exerciseId: currentItem.exercise.id,
      exerciseName: currentItem.exercise.name,
      pattern: currentItem.exercise.pattern,
      setsCompleted: setsToSave,
      feedback,
      hadDiscomfort: hadDiscomfortThisEx,
      swappedFromId: swappedMap[currentIndex],
    }

    setCompletedExercises((prev) => [...prev, entry])
    setAwaitingFeedback(false)
    setRestSecondsLeft(null)

    const nextIdx = currentIndex + 1
    if (nextIdx < totalExercises) {
      const nextItem = items[nextIdx]
      setCurrentIndex(nextIdx)
      setCurrentSet(1)
      setSetsCompletedForCurrent([])
      setHadDiscomfortThisEx(false)
      setLoadKg(nextItem.suggestedLoadKg ?? 0)
      setRepsOrSec(nextItem.durationSeconds ?? nextItem.targetReps)
    } else {
      setSessionCompletedScreen(true)
    }
  }

  const handleSwapExercise = async (alt: Exercise, permanent: boolean) => {
    const previousId = currentItem.exercise.id
    if (permanent) {
      await onExcludeExercisePermanently(previousId)
    }
    const replacement = computeNextPrescription(alt, profile, history)
    setItems((prev) => {
      const copy = [...prev]
      copy[currentIndex] = {
        ...replacement,
        wasSubstituted: true,
        originalExerciseName: currentItem.exercise.name,
        safetyNote: 'Cambiado al instante para cuidar tu comodidad articular.',
      }
      return copy
    })
    setSwappedMap((prev) => ({ ...prev, [currentIndex]: previousId }))
    setShowDiscomfortModal(false)
    setRestSecondsLeft(null)
    setAwaitingFeedback(false)
    setCurrentSet(1)
    setSetsCompletedForCurrent([])
    setLoadKg(replacement.suggestedLoadKg ?? 0)
    setRepsOrSec(replacement.durationSeconds ?? replacement.targetReps)
  }

  const handleSaveCompletedWorkout = async () => {
    setSavingSession(true)
    try {
      const elapsedMinutes = Math.max(
        5,
        Math.round((Date.now() - startedAt) / 60000),
      )
      const now = new Date().toISOString()
      const log: WorkoutSessionLog = {
        id: createUuid(),
        profileId: profile.id,
        dayNumber: dayPlan.dayNumber,
        dayTitle: dayPlan.title,
        performedAt: now,
        durationMinutes: elapsedMinutes,
        energyBefore: checkIn.energyLevel,
        jointComfortAfter,
        energyAfter,
        exercises: completedExercises,
        notes: sessionNotes.trim() || undefined,
        updatedAt: now,
      }
      await onFinishSession(log)
    } finally {
      setSavingSession(false)
    }
  }

  // Final Session Summary & Celebration
  if (sessionCompletedScreen) {
    return (
      <section className="stack-md">
        <div className="card stack-md" style={{ padding: '1.5rem' }}>
          <div className="row-wrap">
            <span className="tag tag-teal">
              <CheckCircle2 size={16} />
              Sesión completada
            </span>
          </div>

          <div className="stack-xs">
            <h1>¡Excelente trabajo, {profile.name}!</h1>
            <p style={{ color: 'var(--text-secondary)' }}>
              Completaste <strong>{completedExercises.length} bloques</strong> de{' '}
              <strong>{dayPlan.title}</strong>. La constancia segura es la base de tu vitalidad.
            </p>
          </div>

          <div className="field-group">
            <span className="field-label">¿Cómo sentiste tus articulaciones hoy? (1 = con molestia, 5 = muy cómodas)</span>
            <div className="row-wrap">
              {([1, 2, 3, 4, 5] as Array<1 | 2 | 3 | 4 | 5>).map((val) => (
                <button
                  key={val}
                  id={`btn-finish-joint-${val}`}
                  type="button"
                  className={`chip ${jointComfortAfter === val ? 'selected' : ''}`}
                  onClick={() => setJointComfortAfter(val)}
                >
                  {val} / 5
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <span className="field-label">¿Cómo termina tu nivel de energía?</span>
            <div className="row-wrap">
              {([1, 2, 3, 4, 5] as Array<1 | 2 | 3 | 4 | 5>).map((val) => (
                <button
                  key={val}
                  id={`btn-finish-energy-${val}`}
                  type="button"
                  className={`chip ${energyAfter === val ? 'selected' : ''}`}
                  onClick={() => setEnergyAfter(val)}
                >
                  {val} / 5
                </button>
              ))}
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="input-session-notes" className="field-label">
              Nota breve de hoy (opcional)
            </label>
            <input
              id="input-session-notes"
              type="text"
              className="input"
              placeholder="Ej. Me sentí muy cómodo en la prensa y sin dolor lumbar"
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
            />
          </div>

          <button
            id="btn-save-workout-log"
            type="button"
            className="btn btn-primary btn-full"
            onClick={() => void handleSaveCompletedWorkout()}
            disabled={savingSession}
          >
            <Check size={20} />
            {savingSession ? 'Guardando entrenamiento...' : 'Guardar sesión y ver mi progreso'}
          </button>
        </div>
      </section>
    )
  }

  const activeJointsForSwap = extraDiscomfortJoint
    ? [...checkIn.todayDiscomfortJoints, extraDiscomfortJoint]
    : checkIn.todayDiscomfortJoints
  const safeAlternatives = findSafeAlternatives(
    currentItem.exercise.id,
    profile,
    activeJointsForSwap,
  )

  const cardioWarning =
    profile.medicalConditions.includes('hypertension') ||
    profile.medicalConditions.includes('heart')

  const isTimeExercise = currentItem.exercise.loadUnit === 'time'
  const showLoadStepper = currentItem.exercise.loadUnit === 'kg'
  const videoUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(
    currentItem.exercise.videoQuery,
  )}`

  return (
    <section className="stack-md">
      {/* Top Progress Header */}
      <div className="card stack-xs" style={{ padding: '0.9rem 1.1rem' }}>
        <div className="row-between">
          <button
            id="btn-abort-workout"
            type="button"
            className="btn btn-ghost btn-compact"
            onClick={onAbortSession}
          >
            <ArrowLeft size={18} />
            Salir
          </button>
          <span className="tag tag-teal tabular">
            Ejercicio {currentIndex + 1} de {totalExercises}
          </span>
          <button
            id="btn-finish-early"
            type="button"
            className="btn btn-ghost btn-compact"
            onClick={() => setSessionCompletedScreen(true)}
          >
            <PauseCircle size={17} />
            Finalizar
          </button>
        </div>

        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
        <div className="row-between" style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
          <span>{PHASE_LABELS[currentItem.exercise.phase]}</span>
          <span>Serie {currentSet} de {currentItem.sets}</span>
        </div>
      </div>

      {/* Rest Countdown Overlay Card */}
      {restSecondsLeft !== null && (
        <div className="timer-card" role="region" aria-live="polite" aria-label="Cronómetro de descanso">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700 }}>
            <Timer size={22} color="var(--accent-primary)" />
            Descanso activo recomendado
          </div>
          <div id="display-rest-timer" className="timer-digits">
            {restSecondsLeft} s
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
            Camina suave o toma agua. Siguiente: Serie {currentSet} de {currentItem.sets}.
          </p>
          <div className="row-wrap" style={{ justifyContent: 'center' }}>
            <button
              id="btn-rest-add-15"
              type="button"
              className="btn btn-secondary btn-compact"
              onClick={() => setRestSecondsLeft((s) => (s ?? 0) + 15)}
            >
              +15 segundos
            </button>
            <button
              id="btn-rest-skip"
              type="button"
              className="btn btn-primary btn-compact"
              onClick={() => setRestSecondsLeft(null)}
            >
              Listo, continuar
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      )}

      {/* Main Single-Exercise Guided Card */}
      <div className="card stack-md">
        <div className="stack-xs">
          <div className="row-wrap">
            <span className="tag">{currentItem.exercise.equipmentLabel}</span>
            {currentItem.wasSubstituted && (
              <span className="tag tag-caution">Sustituido por seguridad</span>
            )}
          </div>
          <h2 id="active-exercise-title">{currentItem.exercise.name}</h2>
          {currentItem.progressionNote && (
            <p style={{ fontSize: '0.9rem', color: 'var(--accent-primary)', fontWeight: 600 }}>
              {currentItem.progressionNote}
            </p>
          )}
        </div>

        <ExerciseDiagram
          diagramKey={currentItem.exercise.diagramKey}
          title={currentItem.exercise.name}
          muscles={currentItem.exercise.primaryMuscles}
        />

        {/* Breathing highlight for Hypertension/Heart or general safety */}
        <div className={`banner ${cardioWarning ? 'banner-caution' : 'banner-info'}`}>
          <Wind size={20} style={{ flexShrink: 0 }} />
          <div style={{ fontSize: '0.94rem' }}>
            <strong>Respiración:</strong> {currentItem.exercise.breathing}
          </div>
        </div>

        {/* 3 concise technique cues */}
        <div className="card-muted stack-xs">
          <strong style={{ fontSize: '0.95rem' }}>Cómo hacerlo bien:</strong>
          <ol style={{ margin: 0, paddingLeft: '1.25rem', display: 'grid', gap: '0.35rem' }}>
            {currentItem.exercise.howTo.map((step, i) => (
              <li key={i} style={{ fontSize: '0.94rem', color: 'var(--text-primary)' }}>
                {step}
              </li>
            ))}
          </ol>
          <p style={{ fontSize: '0.9rem', color: 'var(--caution-color)', fontWeight: 600, marginTop: '0.25rem' }}>
            Qué evitar: {currentItem.exercise.avoid}
          </p>
          <a
            href={videoUrl}
            target="_blank"
            rel="noreferrer"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.88rem',
              fontWeight: 600,
              marginTop: '0.2rem',
            }}
          >
            Ver video de referencia (requiere internet)
            <ExternalLink size={14} />
          </a>
        </div>

        {/* Feedback prompt after finishing sets of main exercise */}
        {awaitingFeedback ? (
          <div className="card-muted stack-sm" style={{ borderColor: 'var(--accent-primary)' }}>
            <h3>¿Cómo sentiste este ejercicio?</h3>
            <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
              Usamos tu respuesta para ajustar automáticamente el peso o las repeticiones la próxima semana.
            </p>
            <div className="stack-xs">
              <button
                id="btn-feedback-easy"
                type="button"
                className="btn btn-soft btn-full"
                onClick={() => advanceToNextExercise(setsCompletedForCurrent, 'easy')}
              >
                Fácil (podía hacer varias más)
              </button>
              <button
                id="btn-feedback-just-right"
                type="button"
                className="btn btn-primary btn-full"
                onClick={() => advanceToNextExercise(setsCompletedForCurrent, 'just_right')}
              >
                Justo (firme, cómodo y controlado)
              </button>
              <button
                id="btn-feedback-heavy"
                type="button"
                className="btn btn-caution btn-full"
                onClick={() => advanceToNextExercise(setsCompletedForCurrent, 'heavy')}
              >
                Pesado (me costó mantener la técnica)
              </button>
            </div>
          </div>
        ) : (
          /* Set Logging Steppers + Primary Action */
          <div className="stack-md">
            <div className={showLoadStepper ? 'grid-2 grid-2-responsive' : 'stack-xs'}>
              {showLoadStepper && (
                <div className="field-group">
                  <span className="field-label">Peso usado</span>
                  <div className="stepper-box">
                    <button
                      id="btn-load-minus"
                      type="button"
                      className="stepper-btn"
                      aria-label="Reducir peso"
                      onClick={() => setLoadKg((prev) => Math.max(0, prev - 1))}
                    >
                      −
                    </button>
                    <div className="stepper-value">
                      <div id="display-active-load" className="stepper-number">
                        {loadKg}
                      </div>
                      <div className="stepper-unit">kg</div>
                    </div>
                    <button
                      id="btn-load-plus"
                      type="button"
                      className="stepper-btn"
                      aria-label="Aumentar peso"
                      onClick={() => setLoadKg((prev) => prev + 1)}
                    >
                      +
                    </button>
                  </div>
                </div>
              )}

              <div className="field-group">
                <span className="field-label">
                  {isTimeExercise ? 'Duración objetivo' : 'Repeticiones'}
                </span>
                <div className="stepper-box">
                  <button
                    id="btn-reps-minus"
                    type="button"
                    className="stepper-btn"
                    aria-label="Reducir repeticiones o segundos"
                    onClick={() =>
                      setRepsOrSec((prev) => Math.max(1, prev - (isTimeExercise ? 5 : 1)))
                    }
                  >
                    −
                  </button>
                  <div className="stepper-value">
                    <div id="display-active-reps" className="stepper-number">
                      {repsOrSec}
                    </div>
                    <div className="stepper-unit">
                      {isTimeExercise ? 'segundos' : 'repeticiones'}
                    </div>
                  </div>
                  <button
                    id="btn-reps-plus"
                    type="button"
                    className="stepper-btn"
                    aria-label="Aumentar repeticiones o segundos"
                    onClick={() =>
                      setRepsOrSec((prev) => prev + (isTimeExercise ? 5 : 1))
                    }
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <button
              id="btn-complete-set"
              type="button"
              className="btn btn-primary btn-full"
              onClick={handleCompleteSet}
            >
              <Check size={20} />
              {currentSet < currentItem.sets
                ? `Completar serie ${currentSet} de ${currentItem.sets}`
                : currentItem.sets === 1
                  ? 'Marcar bloque completado'
                  : `Completar última serie (${currentSet} de ${currentItem.sets})`}
            </button>

            <div className="row-between">
              <button
                id="btn-feel-discomfort"
                type="button"
                className="btn btn-caution"
                style={{ flex: 1 }}
                onClick={() => {
                  setHadDiscomfortThisEx(true)
                  setShowDiscomfortModal(true)
                }}
              >
                <AlertCircle size={19} />
                Siento molestia
              </button>

              <button
                id="btn-skip-exercise"
                type="button"
                className="btn btn-ghost"
                onClick={() => advanceToNextExercise(setsCompletedForCurrent, 'just_right')}
              >
                Saltar ejercicio
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Live Discomfort Substitution Modal */}
      {showDiscomfortModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-discomfort-title">
          <div className="modal-panel stack-md">
            <div className="row-between">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <HeartHandshake size={22} color="var(--caution-color)" />
                <h2 id="modal-discomfort-title">Cuidemos esa articulación</h2>
              </div>
              <button
                id="btn-close-discomfort-modal"
                type="button"
                className="icon-pill-btn"
                aria-label="Cerrar"
                onClick={() => setShowDiscomfortModal(false)}
              >
                <X size={18} />
              </button>
            </div>

            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              Si sientes pinchazo o dolor articular, no lo fuerces. ¿En qué zona sientes molestia para
              elegir la alternativa más segura?
            </p>

            <div className="row-wrap">
              {(['knee', 'lumbar', 'shoulder', 'wrist', 'hip', 'neck'] as JointCondition[]).map((j) => (
                <button
                  key={j}
                  id={`btn-modal-joint-${j}`}
                  type="button"
                  className={`chip caution ${extraDiscomfortJoint === j ? 'selected' : ''}`}
                  onClick={() =>
                    setExtraDiscomfortJoint((prev) => (prev === j ? null : j))
                  }
                >
                  {JOINT_LABELS[j]}
                </button>
              ))}
            </div>

            <div className="stack-sm">
              <strong style={{ fontSize: '0.96rem' }}>Alternativas seguras disponibles ahora:</strong>
              {safeAlternatives.length === 0 ? (
                <div className="banner banner-info">
                  Te sugerimos saltar este movimiento hoy y descansar con calma.
                </div>
              ) : (
                safeAlternatives.map((alt) => (
                  <div
                    key={alt.id}
                    className="card-muted stack-xs"
                    style={{ background: 'var(--bg-surface)' }}
                  >
                    <div style={{ fontWeight: 700 }}>{alt.name}</div>
                    <div style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                      {alt.equipmentLabel} · {alt.primaryMuscles.join(', ')}
                    </div>
                    <div className="row-wrap" style={{ marginTop: '0.3rem' }}>
                      <button
                        id={`btn-swap-today-${alt.id}`}
                        type="button"
                        className="btn btn-soft btn-compact"
                        onClick={() => void handleSwapExercise(alt, false)}
                      >
                        <RefreshCw size={15} />
                        Cambiar solo hoy
                      </button>
                      <button
                        id={`btn-swap-always-${alt.id}`}
                        type="button"
                        className="btn btn-secondary btn-compact"
                        onClick={() => void handleSwapExercise(alt, true)}
                      >
                        Cambiar siempre en mi rutina
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
