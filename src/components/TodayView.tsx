import {
  AlertTriangle,
  BatteryLow,
  BatteryMedium,
  CheckCircle2,
  Clock,
  MessageCircleHeart,
  Play,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
import { applyDailyCheckIn } from '../engine/routineGenerator.ts'
import type {
  DailyCheckIn,
  GeneratedRoutinePlan,
  JointCondition,
  UserProfile,
  WorkoutDayPlan,
  WorkoutSessionLog,
} from '../types/domain.ts'
import { ENVIRONMENT_LABELS, GOAL_LABELS, JOINT_LABELS } from '../types/domain.ts'

interface TodayViewProps {
  profile: UserProfile
  plan: GeneratedRoutinePlan
  sessions: WorkoutSessionLog[]
  onStartWorkout: (adaptedDay: WorkoutDayPlan, checkIn: DailyCheckIn) => void
  onOpenCoach: () => void
  onGoToRoutine: () => void
}

const CHECKIN_JOINTS: JointCondition[] = ['lumbar', 'knee', 'shoulder', 'wrist', 'hip', 'neck']

export function TodayView({
  profile,
  plan,
  sessions,
  onStartWorkout,
  onOpenCoach,
  onGoToRoutine,
}: TodayViewProps) {
  const lastSession = sessions[0] ?? null
  const suggestedDayNumber = lastSession
    ? (lastSession.dayNumber % plan.days.length) + 1
    : 1

  const [selectedDayNum, setSelectedDayNum] = useState<number>(suggestedDayNumber)
  const [showCheckIn, setShowCheckIn] = useState(false)
  const [energyLevel, setEnergyLevel] = useState<'normal' | 'low'>('normal')
  const [todayDiscomfortJoints, setTodayDiscomfortJoints] = useState<JointCondition[]>([])
  const [shortSession, setShortSession] = useState(false)

  const selectedDay =
    plan.days.find((d) => d.dayNumber === selectedDayNum) ?? plan.days[0]

  // Calcular sesiones realizadas en los últimos 7 días
  const [sevenDaysAgoMs] = useState(() => Date.now() - 7 * 24 * 60 * 60 * 1000)
  const sessionsThisWeek = sessions.filter(
    (s) => new Date(s.performedAt).getTime() >= sevenDaysAgoMs,
  ).length

  const toggleTempJoint = (joint: JointCondition) => {
    setTodayDiscomfortJoints((prev) =>
      prev.includes(joint) ? prev.filter((item) => item !== joint) : [...prev, joint],
    )
  }

  const handleConfirmStart = () => {
    const checkIn: DailyCheckIn = {
      energyLevel,
      todayDiscomfortJoints,
      shortSession,
    }
    const adaptedDay = applyDailyCheckIn(selectedDay, profile, checkIn, sessions)
    setShowCheckIn(false)
    onStartWorkout(adaptedDay, checkIn)
  }

  const mainExercises = selectedDay.exercises.filter((e) => e.exercise.phase === 'main')

  return (
    <section className="stack-md">
      {/* Saludo & Resumen rápido */}
      <div className="card stack-sm">
        <div className="row-between">
          <div>
            <span className="tag tag-teal">
              <ShieldCheck size={15} />
              {profile.age} años · {ENVIRONMENT_LABELS[profile.environment]}
            </span>
          </div>
          <button
            id="btn-today-open-coach"
            type="button"
            className="btn btn-soft btn-compact"
            onClick={onOpenCoach}
          >
            <MessageCircleHeart size={18} />
            Coach
          </button>
        </div>

        <div className="stack-xs">
          <h1>Hola, {profile.name}</h1>
          <p style={{ color: 'var(--text-secondary)' }}>
            Esta semana llevas{' '}
            <strong className="tabular">
              {sessionsThisWeek} de {profile.daysPerWeek}
            </strong>{' '}
            sesiones. Objetivo: <strong>{GOAL_LABELS[profile.primaryGoal]}</strong>.
          </p>
        </div>

        {plan.safetyReminders.length > 0 && (
          <div className={`banner ${plan.parqAlert ? 'banner-caution' : 'banner-teal'}`}>
            {plan.parqAlert ? (
              <AlertTriangle size={20} color="var(--caution-color)" style={{ flexShrink: 0 }} />
            ) : (
              <ShieldCheck size={20} color="var(--accent-primary)" style={{ flexShrink: 0 }} />
            )}
            <div className="stack-xs" style={{ fontSize: '0.92rem' }}>
              {plan.safetyReminders.map((note, idx) => (
                <p key={idx}>{note}</p>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Selector de día & Previsualización del entreno */}
      <div className="card stack-md">
        <div className="stack-xs">
          <span className="field-label">Elige la sesión para hoy</span>
          <div className="row-wrap">
            {plan.days.map((day) => (
              <button
                key={day.dayNumber}
                id={`btn-select-day-${day.dayNumber}`}
                type="button"
                className={`chip ${selectedDay.dayNumber === day.dayNumber ? 'selected' : ''}`}
                onClick={() => setSelectedDayNum(day.dayNumber)}
              >
                Día {day.dayNumber}
                {day.dayNumber === suggestedDayNumber ? ' · Sugerido' : ''}
              </button>
            ))}
          </div>
        </div>

        <div className="card-muted stack-xs">
          <div className="row-between">
            <h2>{selectedDay.title}</h2>
            <span className="tag">
              <Clock size={14} />
              ~{selectedDay.estimatedMinutes} min
            </span>
          </div>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
            {selectedDay.focusLabel} · {selectedDay.exercises.length} bloques ({mainExercises.length}{' '}
            principales + movilidad y calma).
          </p>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>{plan.targetRpeLabel}</p>
        </div>

        {/* Vista compacta de ejercicios principales */}
        <div className="stack-xs">
          {mainExercises.map((item, idx) => (
            <div
              key={item.exercise.id}
              className="row-between"
              style={{
                padding: '0.6rem 0.75rem',
                borderRadius: '10px',
                border: '1px solid var(--border-subtle)',
                background: 'var(--bg-elevated)',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: '0.96rem' }}>
                  {idx + 1}. {item.exercise.name}
                </div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  {item.sets} series ×{' '}
                  {item.durationSeconds
                    ? `${item.durationSeconds} s`
                    : `${item.targetReps} reps`}
                  {item.suggestedLoadKg !== null ? ` · ${item.suggestedLoadKg} kg` : ''}
                </div>
              </div>
              {item.progressionNote && (
                <span className="tag tag-teal" title={item.progressionNote}>
                  <Sparkles size={13} />
                  Progreso
                </span>
              )}
            </div>
          ))}
        </div>

        {!showCheckIn ? (
          <div className="stack-xs">
            <button
              id="btn-open-checkin"
              type="button"
              className="btn btn-primary btn-full"
              onClick={() => setShowCheckIn(true)}
            >
              <Play size={20} />
              Comenzar entrenamiento de hoy
            </button>
            <button
              id="btn-today-see-routine"
              type="button"
              className="btn btn-ghost btn-full"
              onClick={onGoToRoutine}
            >
              Ver explicación de toda mi rutina semanal
            </button>
          </div>
        ) : (
          <div
            className="card stack-md"
            style={{
              borderColor: 'var(--accent-primary)',
              background: 'var(--bg-elevated)',
            }}
          >
            <div className="stack-xs">
              <h3>Chequeo rápido de 10 segundos</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                ¿Cómo te sientes hoy? Ajustamos la sesión antes de empezar.
              </p>
            </div>

            <div className="field-group">
              <span className="field-label">Tu energía hoy</span>
              <div className="grid-2">
                <button
                  id="btn-checkin-energy-normal"
                  type="button"
                  className={`choice-card ${energyLevel === 'normal' ? 'selected' : ''}`}
                  onClick={() => setEnergyLevel('normal')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                    <BatteryMedium size={18} />
                    Energía normal
                  </div>
                </button>
                <button
                  id="btn-checkin-energy-low"
                  type="button"
                  className={`choice-card ${energyLevel === 'low' ? 'selected' : ''}`}
                  onClick={() => setEnergyLevel('low')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 600 }}>
                    <BatteryLow size={18} />
                    Baja energía
                  </div>
                </button>
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">¿Alguna molestia nueva hoy? (opcional)</span>
              <div className="row-wrap">
                {CHECKIN_JOINTS.map((joint) => {
                  const active = todayDiscomfortJoints.includes(joint)
                  return (
                    <button
                      key={joint}
                      id={`btn-checkin-joint-${joint}`}
                      type="button"
                      className={`chip caution ${active ? 'selected' : ''}`}
                      onClick={() => toggleTempJoint(joint)}
                    >
                      {JOINT_LABELS[joint]}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Tiempo disponible hoy</span>
              <div className="grid-2">
                <button
                  id="btn-checkin-time-full"
                  type="button"
                  className={`choice-card ${!shortSession ? 'selected' : ''}`}
                  onClick={() => setShortSession(false)}
                >
                  <span style={{ fontWeight: 600 }}>
                    Completa (~{selectedDay.estimatedMinutes} min)
                  </span>
                </button>
                <button
                  id="btn-checkin-time-short"
                  type="button"
                  className={`choice-card ${shortSession ? 'selected' : ''}`}
                  onClick={() => setShortSession(true)}
                >
                  <span style={{ fontWeight: 600 }}>Versión corta (~25 min)</span>
                </button>
              </div>
            </div>

            <div className="row-between">
              <button
                id="btn-checkin-cancel"
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowCheckIn(false)}
              >
                Volver
              </button>
              <button
                id="btn-checkin-start-session"
                type="button"
                className="btn btn-primary"
                onClick={handleConfirmStart}
              >
                <CheckCircle2 size={19} />
                Iniciar sesión guiada
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
