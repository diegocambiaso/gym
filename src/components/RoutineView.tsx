import {
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { findSafeAlternatives } from '../engine/routineGenerator.ts'
import type {
  Exercise,
  GeneratedRoutinePlan,
  TrainingEnvironment,
  UserProfile,
} from '../types/domain.ts'
import { ENVIRONMENT_LABELS } from '../types/domain.ts'
import { ExerciseDiagram } from './ExerciseDiagram.tsx'

interface RoutineViewProps {
  profile: UserProfile
  plan: GeneratedRoutinePlan
  onUpdateQuickSchedule: (
    daysPerWeek: 2 | 3 | 4 | 5,
    sessionMinutes: 30 | 45 | 60,
    environment: TrainingEnvironment,
  ) => Promise<void>
  onExcludeExercisePermanently: (exerciseId: string) => Promise<void>
  onResetExcludedExercises: () => Promise<void>
}

export function RoutineView({
  profile,
  plan,
  onUpdateQuickSchedule,
  onExcludeExercisePermanently,
  onResetExcludedExercises,
}: RoutineViewProps) {
  const [activeDay, setActiveDay] = useState(1)
  const [expandedExerciseId, setExpandedExerciseId] = useState<string | null>(null)
  const [swapTarget, setSwapTarget] = useState<Exercise | null>(null)
  const [showScheduleEditor, setShowScheduleEditor] = useState(false)

  const currentDay = plan.days.find((d) => d.dayNumber === activeDay) ?? plan.days[0]
  const alternatives = swapTarget ? findSafeAlternatives(swapTarget.id, profile, []) : []

  return (
    <section className="stack-md">
      {/* Plan Overview & Adaptations */}
      <div className="card stack-sm">
        <div className="row-between">
          <div>
            <span className="tag tag-teal">{plan.splitLabel}</span>
          </div>
          <button
            id="btn-toggle-schedule-editor"
            type="button"
            className="btn btn-secondary btn-compact"
            onClick={() => setShowScheduleEditor((v) => !v)}
          >
            <SlidersHorizontal size={16} />
            Ajustar días/lugar
          </button>
        </div>

        <h1>Tu rutina personalizada</h1>
        <p style={{ color: 'var(--text-secondary)' }}>{plan.targetRpeLabel}</p>

        <div className="card-muted stack-xs">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700 }}>
            <ShieldCheck size={19} color="var(--accent-primary)" />
            Adaptaciones activas para tu perfil ({profile.age} años)
          </div>
          <ul style={{ margin: 0, paddingLeft: '1.25rem', display: 'grid', gap: '0.35rem' }}>
            {plan.adaptationsApplied.map((item, idx) => (
              <li key={idx} style={{ fontSize: '0.93rem', color: 'var(--text-primary)' }}>
                {item}
              </li>
            ))}
          </ul>
        </div>

        {profile.excludedExerciseIds.length > 0 && (
          <div className="row-between card-muted" style={{ padding: '0.65rem 0.9rem' }}>
            <span style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              Tienes {profile.excludedExerciseIds.length} ejercicio(s) reemplazado(s) por preferencia.
            </span>
            <button
              id="btn-reset-excluded-exercises"
              type="button"
              className="btn btn-ghost btn-compact"
              onClick={() => void onResetExcludedExercises()}
            >
              Restaurar todos
            </button>
          </div>
        )}

        {showScheduleEditor && (
          <div className="card-muted stack-sm" style={{ background: 'var(--bg-surface)' }}>
            <div className="field-group">
              <span className="field-label">Días por semana</span>
              <div className="row-wrap">
                {([2, 3, 4, 5] as Array<2 | 3 | 4 | 5>).map((d) => (
                  <button
                    key={d}
                    id={`btn-quick-days-${d}`}
                    type="button"
                    className={`chip ${profile.daysPerWeek === d ? 'selected' : ''}`}
                    onClick={() =>
                      void onUpdateQuickSchedule(d, profile.sessionMinutes, profile.environment)
                    }
                  >
                    {d} días
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Duración por sesión</span>
              <div className="row-wrap">
                {([30, 45, 60] as Array<30 | 45 | 60>).map((m) => (
                  <button
                    key={m}
                    id={`btn-quick-mins-${m}`}
                    type="button"
                    className={`chip ${profile.sessionMinutes === m ? 'selected' : ''}`}
                    onClick={() =>
                      void onUpdateQuickSchedule(profile.daysPerWeek, m, profile.environment)
                    }
                  >
                    {m} min
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Lugar de entrenamiento</span>
              <div className="row-wrap">
                {(['full_gym', 'building_gym', 'home'] as TrainingEnvironment[]).map((env) => (
                  <button
                    key={env}
                    id={`btn-quick-env-${env}`}
                    type="button"
                    className={`chip ${profile.environment === env ? 'selected' : ''}`}
                    onClick={() =>
                      void onUpdateQuickSchedule(profile.daysPerWeek, profile.sessionMinutes, env)
                    }
                  >
                    {ENVIRONMENT_LABELS[env]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Day tabs */}
      <div className="row-wrap">
        {plan.days.map((day) => (
          <button
            key={day.dayNumber}
            id={`btn-routine-day-${day.dayNumber}`}
            type="button"
            className={`chip ${currentDay.dayNumber === day.dayNumber ? 'selected' : ''}`}
            onClick={() => setActiveDay(day.dayNumber)}
          >
            Día {day.dayNumber}
          </button>
        ))}
      </div>

      {/* Selected Day Exercises */}
      <div className="card stack-md">
        <div className="row-between">
          <div>
            <h2>{currentDay.title}</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
              {currentDay.focusLabel}
            </p>
          </div>
          <span className="tag">
            <Clock size={14} />
            ~{currentDay.estimatedMinutes} min
          </span>
        </div>

        <div className="stack-sm">
          {currentDay.exercises.map((item, idx) => {
            const expanded = expandedExerciseId === item.exercise.id
            const phaseLabel =
              item.exercise.phase === 'warmup'
                ? 'Calentamiento'
                : item.exercise.phase === 'main'
                  ? 'Principal'
                  : 'Enfriamiento'

            return (
              <div
                key={item.exercise.id}
                className="card-muted stack-sm"
                style={{ background: 'var(--bg-elevated)' }}
              >
                <div className="row-between" style={{ alignItems: 'flex-start' }}>
                  <div style={{ minWidth: 0 }}>
                    <div className="row-wrap" style={{ marginBottom: '0.25rem' }}>
                      <span className="tag">{phaseLabel}</span>
                      <span className="tag">{item.exercise.equipmentLabel}</span>
                    </div>
                    <h3>
                      {idx + 1}. {item.exercise.name}
                    </h3>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.92rem' }}>
                      {item.sets} {item.sets === 1 ? 'serie' : 'series'} ×{' '}
                      {item.durationSeconds
                        ? `${item.durationSeconds} segundos`
                        : `${item.targetReps} repeticiones`}
                      {item.suggestedLoadKg !== null ? ` · ${item.suggestedLoadKg} kg` : ''} ·
                      Descanso {item.restSeconds} s
                    </p>
                  </div>

                  <button
                    id={`btn-expand-ex-${item.exercise.id}`}
                    type="button"
                    className="icon-pill-btn"
                    aria-label="Ver técnica e ilustración"
                    onClick={() =>
                      setExpandedExerciseId(expanded ? null : item.exercise.id)
                    }
                  >
                    {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                    Técnica
                  </button>
                </div>

                {expanded && (
                  <div className="stack-sm" style={{ paddingTop: '0.4rem' }}>
                    <ExerciseDiagram
                      diagramKey={item.exercise.diagramKey}
                      title={item.exercise.name}
                      muscles={item.exercise.primaryMuscles}
                    />
                    <div className="stack-xs" style={{ fontSize: '0.94rem' }}>
                      <strong>Pasos clave:</strong>
                      <ol style={{ margin: 0, paddingLeft: '1.25rem' }}>
                        {item.exercise.howTo.map((step, sIdx) => (
                          <li key={sIdx}>{step}</li>
                        ))}
                      </ol>
                      <p>
                        <strong>Respiración:</strong> {item.exercise.breathing}
                      </p>
                      <p style={{ color: 'var(--caution-color)', fontWeight: 600 }}>
                        Qué evitar: {item.exercise.avoid}
                      </p>
                    </div>
                    <div className="row-between">
                      <a
                        href={`https://www.youtube.com/results?search_query=${encodeURIComponent(
                          item.exercise.videoQuery,
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.35rem',
                          fontSize: '0.9rem',
                          fontWeight: 600,
                        }}
                      >
                        Ver video en YouTube
                        <ExternalLink size={14} />
                      </a>

                      <button
                        id={`btn-routine-swap-${item.exercise.id}`}
                        type="button"
                        className="btn btn-caution btn-compact"
                        onClick={() => setSwapTarget(item.exercise)}
                      >
                        <RefreshCw size={15} />
                        Cambiar ejercicio
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Modal to swap an exercise permanently */}
      {swapTarget && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-panel stack-md">
            <div className="row-between">
              <h3>Cambiar "{swapTarget.name}"</h3>
              <button
                id="btn-close-routine-swap"
                type="button"
                className="icon-pill-btn"
                onClick={() => setSwapTarget(null)}
              >
                <X size={18} />
              </button>
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
              Al reemplazarlo, VitalGym lo excluirá de tu rutina y elegirá una alternativa segura equivalente.
            </p>
            <div className="stack-xs">
              {alternatives.map((alt) => (
                <div key={alt.id} className="card-muted stack-xs">
                  <strong>{alt.name}</strong>
                  <span style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                    {alt.equipmentLabel} · {alt.primaryMuscles.join(', ')}
                  </span>
                </div>
              ))}
            </div>
            <button
              id="btn-confirm-routine-exclude"
              type="button"
              className="btn btn-primary btn-full"
              onClick={async () => {
                await onExcludeExercisePermanently(swapTarget.id)
                setSwapTarget(null)
              }}
            >
              Reemplazar por alternativa segura
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
