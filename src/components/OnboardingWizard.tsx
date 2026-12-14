import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Cloud,
  HeartPulse,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
import { createUuid } from '../db/database.ts'
import type {
  ExperienceLevel,
  FitnessGoal,
  JointCondition,
  MedicalCondition,
  ParqAnswers,
  TrainingEnvironment,
  UserProfile,
} from '../types/domain.ts'
import {
  ENVIRONMENT_LABELS,
  EXPERIENCE_LABELS,
  GOAL_LABELS,
  JOINT_LABELS,
  MEDICAL_LABELS,
} from '../types/domain.ts'

interface OnboardingWizardProps {
  initialProfile?: UserProfile | null
  isEditing?: boolean
  onComplete: (profile: UserProfile) => Promise<void>
  onLoadDemo: () => Promise<void>
  onOpenCloudSignIn?: () => void
  onCancelEdit?: () => void
}

const JOINT_LIST: JointCondition[] = ['lumbar', 'knee', 'shoulder', 'wrist', 'hip', 'neck']
const MEDICAL_LIST: MedicalCondition[] = [
  'hypertension',
  'diabetes',
  'overweight',
  'heart',
  'osteoporosis',
  'arthritis',
]
const GOAL_LIST: FitnessGoal[] = [
  'strength',
  'fat_loss',
  'joint_mobility',
  'cardio_energy',
  'longevity_balance',
]

const GOAL_DESCRIPTIONS: Record<FitnessGoal, string> = {
  strength: 'Mantener o recuperar masa muscular y fuerza útil para el día a día.',
  fat_loss: 'Combinar fuerza segura y gasto calórico suave cuidando tus articulaciones.',
  joint_mobility: 'Mejorar postura, rango de movimiento y reducir rigidez matutina.',
  cardio_energy: 'Fortalecer corazón y pulmones para sentir más vitalidad diaria.',
  longevity_balance: 'Prevenir caídas, fortalecer huesos y ganar estabilidad al caminar.',
}

const ENVIRONMENT_DESCRIPTIONS: Record<TrainingEnvironment, string> = {
  full_gym: 'Máquinas guiadas, poleas, prensa, mancuernas y bicicletas/cintas.',
  building_gym: 'Máquinas básicas de pecho/espalda/piernas, mancuernas y bicicleta o banda.',
  home: 'Mancuernas ligeras, banda elástica, pared y una silla firme.',
}

export function OnboardingWizard({
  initialProfile,
  isEditing = false,
  onComplete,
  onLoadDemo,
  onOpenCloudSignIn,
  onCancelEdit,
}: OnboardingWizardProps) {
  const [step, setStep] = useState<number>(isEditing ? 1 : 0)
  const [saving, setSaving] = useState(false)

  const [name, setName] = useState(initialProfile?.name ?? '')
  const [age, setAge] = useState(initialProfile?.age ?? 56)
  const [experience, setExperience] = useState<ExperienceLevel>(
    initialProfile?.experience ?? 'returning',
  )
  const [parq, setParq] = useState<ParqAnswers>(
    initialProfile?.parq ?? {
      chestPainOrDizziness: false,
      recentSurgeryOrAcuteInjury: false,
      uncontrolledBpOrHeart: false,
      doctorCleared: false,
    },
  )
  const [jointConditions, setJointConditions] = useState<JointCondition[]>(
    initialProfile?.jointConditions ?? [],
  )
  const [medicalConditions, setMedicalConditions] = useState<MedicalCondition[]>(
    initialProfile?.medicalConditions ?? [],
  )
  const [primaryGoal, setPrimaryGoal] = useState<FitnessGoal>(
    initialProfile?.primaryGoal ?? 'strength',
  )
  const [secondaryGoal, setSecondaryGoal] = useState<FitnessGoal | null>(
    initialProfile?.secondaryGoal ?? 'joint_mobility',
  )
  const [daysPerWeek, setDaysPerWeek] = useState<2 | 3 | 4 | 5>(
    initialProfile?.daysPerWeek ?? 3,
  )
  const [sessionMinutes, setSessionMinutes] = useState<30 | 45 | 60>(
    initialProfile?.sessionMinutes ?? 45,
  )
  const [environment, setEnvironment] = useState<TrainingEnvironment>(
    initialProfile?.environment ?? 'full_gym',
  )

  const anyParqFlag =
    parq.chestPainOrDizziness || parq.recentSurgeryOrAcuteInjury || parq.uncontrolledBpOrHeart

  const toggleJoint = (joint: JointCondition) => {
    setJointConditions((prev) =>
      prev.includes(joint) ? prev.filter((item) => item !== joint) : [...prev, joint],
    )
  }

  const toggleMedical = (med: MedicalCondition) => {
    setMedicalConditions((prev) =>
      prev.includes(med) ? prev.filter((item) => item !== med) : [...prev, med],
    )
  }

  const handleFinish = async () => {
    setSaving(true)
    try {
      const now = new Date().toISOString()
      const cleanName = name.trim() || 'Mi Perfil'
      const profile: UserProfile = {
        id: initialProfile?.id ?? createUuid(),
        name: cleanName,
        age: Math.max(18, Math.min(99, age)),
        experience,
        jointConditions,
        medicalConditions,
        parq,
        primaryGoal,
        secondaryGoal: secondaryGoal === primaryGoal ? null : secondaryGoal,
        daysPerWeek,
        sessionMinutes,
        environment,
        excludedExerciseIds: initialProfile?.excludedExerciseIds ?? [],
        preferences: initialProfile?.preferences ?? {
          theme: 'light',
          fontScale: 'normal',
          soundEnabled: true,
        },
        createdAt: initialProfile?.createdAt ?? now,
        updatedAt: now,
      }
      await onComplete(profile)
    } finally {
      setSaving(false)
    }
  }

  // Welcome Screen (Step 0)
  if (step === 0) {
    return (
      <section className="stack-lg">
        <div className="card stack-md" style={{ padding: '1.5rem' }}>
          <div className="row-wrap">
            <span className="tag tag-teal">
              <ShieldCheck size={16} />
              Pensado para +40 a +70 años
            </span>
            <span className="tag">Funciona sin señal en el gym</span>
          </div>

          <div className="stack-sm">
            <h1>Entrena con fuerza, seguridad y sin dolor articular</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '1.05rem' }}>
              VitalGym adapta cada ejercicio a tu edad, zonas sensibles y condiciones médicas para que
              ganes fuerza, movilidad y vitalidad a tu ritmo.
            </p>
          </div>

          <div className="card-muted stack-xs">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
              <HeartPulse size={20} color="var(--accent-primary)" />
              ¿Qué incluye tu plan gratuito?
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
              • Rutina adaptada por edad y protección articular automática
              <br />• Modo guiado paso a paso con botones grandes y cronómetro
              <br />• Botón inmediato <strong>“Siento molestia”</strong> para cambiar cualquier ejercicio
            </p>
          </div>

          <div className="stack-sm">
            <button
              id="btn-start-onboarding"
              type="button"
              className="btn btn-primary btn-full"
              onClick={() => setStep(1)}
            >
              Crear mi rutina personalizada
              <ArrowRight size={20} />
            </button>

            <button
              id="btn-load-demo"
              type="button"
              className="btn btn-soft btn-full"
              onClick={() => {
                setSaving(true)
                void onLoadDemo().finally(() => setSaving(false))
              }}
              disabled={saving}
            >
              <Sparkles size={18} />
              Probar perfil de ejemplo (Carlos, 58 años)
            </button>

            {onOpenCloudSignIn && (
              <button
                id="btn-welcome-cloud"
                type="button"
                className="btn btn-secondary btn-full"
                onClick={onOpenCloudSignIn}
              >
                <Cloud size={18} />
                Conectar mi cuenta en la nube (opcional)
              </button>
            )}
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="stack-md">
      <div className="card stack-md">
        {/* Progress header */}
        <div className="stack-xs">
          <div className="row-between">
            <span className="tag tag-teal">Paso {step} de 5</span>
            {isEditing && onCancelEdit ? (
              <button
                id="btn-cancel-profile-edit"
                type="button"
                className="btn btn-ghost btn-compact"
                onClick={onCancelEdit}
              >
                Cancelar edición
              </button>
            ) : (
              <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
                Toma menos de 2 minutos
              </span>
            )}
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${(step / 5) * 100}%` }} />
          </div>
        </div>

        {/* STEP 1: Name, Age & Experience */}
        {step === 1 && (
          <div className="stack-md">
            <div className="stack-xs">
              <h2>Cuéntanos sobre ti</h2>
              <p style={{ color: 'var(--text-secondary)' }}>
                Tu edad nos ayuda a definir calentamiento articular, pausas de recuperación y ritmo seguro.
              </p>
            </div>

            <div className="field-group">
              <label htmlFor="input-profile-name" className="field-label">
                ¿Cómo te llamas?
              </label>
              <input
                id="input-profile-name"
                type="text"
                className="input"
                placeholder="Ej. Marta, Diego, Roberto..."
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label htmlFor="input-profile-age" className="field-label">
                Tu edad (años)
              </label>
              <div className="stepper-box">
                <button
                  id="btn-age-minus"
                  type="button"
                  className="stepper-btn"
                  aria-label="Restar 1 año"
                  onClick={() => setAge((prev) => Math.max(18, prev - 1))}
                >
                  −
                </button>
                <div className="stepper-value">
                  <div id="display-age-value" className="stepper-number">
                    {age}
                  </div>
                  <div className="stepper-unit">años</div>
                </div>
                <button
                  id="btn-age-plus"
                  type="button"
                  className="stepper-btn"
                  aria-label="Sumar 1 año"
                  onClick={() => setAge((prev) => Math.min(95, prev + 1))}
                >
                  +
                </button>
              </div>
              <div className="row-wrap" style={{ marginTop: '0.35rem' }}>
                {[45, 55, 64, 72].map((preset) => (
                  <button
                    key={preset}
                    id={`btn-age-preset-${preset}`}
                    type="button"
                    className={`chip ${age === preset ? 'selected' : ''}`}
                    onClick={() => setAge(preset)}
                  >
                    {preset} años
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Experiencia reciente en entrenamiento</span>
              <div className="stack-xs">
                {(['beginner', 'returning', 'intermediate'] as ExperienceLevel[]).map((lvl) => (
                  <button
                    key={lvl}
                    id={`btn-exp-${lvl}`}
                    type="button"
                    className={`choice-card ${experience === lvl ? 'selected' : ''}`}
                    onClick={() => setExperience(lvl)}
                  >
                    <span style={{ fontWeight: 600 }}>{EXPERIENCE_LABELS[lvl]}</span>
                    <span className="choice-check">{experience === lvl && <Check size={14} />}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: PAR-Q Medical Safety Questionnaire */}
        {step === 2 && (
          <div className="stack-md">
            <div className="stack-xs">
              <h2>Chequeo preventivo de seguridad (PAR-Q)</h2>
              <p style={{ color: 'var(--text-secondary)' }}>
                Responde con honestidad para saber si conviene entrenar con intensidad conservadora o confirmar con tu médico.
              </p>
            </div>

            <div className="stack-sm">
              <button
                id="btn-parq-chest"
                type="button"
                className={`choice-card ${parq.chestPainOrDizziness ? 'selected' : ''}`}
                onClick={() =>
                  setParq((p) => ({ ...p, chestPainOrDizziness: !p.chestPainOrDizziness }))
                }
              >
                <div>
                  <div style={{ fontWeight: 600 }}>
                    ¿Has sentido dolor en el pecho o mareos fuertes al hacer esfuerzo físico?
                  </div>
                  <div className="field-hint">Toca si la respuesta es Sí</div>
                </div>
                <span className="choice-check">
                  {parq.chestPainOrDizziness && <Check size={14} />}
                </span>
              </button>

              <button
                id="btn-parq-surgery"
                type="button"
                className={`choice-card ${parq.recentSurgeryOrAcuteInjury ? 'selected' : ''}`}
                onClick={() =>
                  setParq((p) => ({
                    ...p,
                    recentSurgeryOrAcuteInjury: !p.recentSurgeryOrAcuteInjury,
                  }))
                }
              >
                <div>
                  <div style={{ fontWeight: 600 }}>
                    ¿Tienes una cirugía reciente o lesión aguda sin alta médica?
                  </div>
                  <div className="field-hint">Toca si la respuesta es Sí</div>
                </div>
                <span className="choice-check">
                  {parq.recentSurgeryOrAcuteInjury && <Check size={14} />}
                </span>
              </button>

              <button
                id="btn-parq-bp"
                type="button"
                className={`choice-card ${parq.uncontrolledBpOrHeart ? 'selected' : ''}`}
                onClick={() =>
                  setParq((p) => ({ ...p, uncontrolledBpOrHeart: !p.uncontrolledBpOrHeart }))
                }
              >
                <div>
                  <div style={{ fontWeight: 600 }}>
                    ¿Tu presión arterial o problema cardíaco está actualmente sin control médico?
                  </div>
                  <div className="field-hint">Toca si la respuesta es Sí</div>
                </div>
                <span className="choice-check">
                  {parq.uncontrolledBpOrHeart && <Check size={14} />}
                </span>
              </button>
            </div>

            {anyParqFlag ? (
              <div className="banner banner-caution stack-xs">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700 }}>
                  <AlertTriangle size={20} color="var(--caution-color)" />
                  Recomendación médica preventiva
                </div>
                <p style={{ fontSize: '0.92rem' }}>
                  Al marcar una de estas señales, VitalGym reducirá la exigencia a ritmo suave y mostrará
                  recordatorios de seguridad. Si aún no cuentas con visto bueno médico, te recomendamos
                  consultar con tu doctor antes de exigirte.
                </p>
                <button
                  id="btn-parq-cleared"
                  type="button"
                  className={`chip ${parq.doctorCleared ? 'selected' : ''}`}
                  onClick={() => setParq((p) => ({ ...p, doctorCleared: !p.doctorCleared }))}
                >
                  {parq.doctorCleared ? <Check size={16} /> : null}
                  Mi médico ya me autorizó a hacer ejercicio moderado
                </button>
              </div>
            ) : (
              <div className="banner banner-teal">
                <ShieldCheck size={20} color="var(--accent-primary)" />
                <span>
                  Si no presentas ninguna alerta, estás listo para configurar tus articulaciones y condiciones de salud.
                </span>
              </div>
            )}
          </div>
        )}

        {/* STEP 3: Joints & Medical Conditions */}
        {step === 3 && (
          <div className="stack-md">
            <div className="stack-xs">
              <h2>Tu condición articular y médica</h2>
              <p style={{ color: 'var(--text-secondary)' }}>
                Selecciona todo lo que aplique para que el motor excluya ejercicios riesgosos automáticamente.
              </p>
            </div>

            <div className="field-group">
              <span className="field-label">Zonas con molestia o lesión a proteger</span>
              <div className="row-wrap">
                <button
                  id="btn-joint-none"
                  type="button"
                  className={`chip ${jointConditions.length === 0 ? 'selected' : ''}`}
                  onClick={() => setJointConditions([])}
                >
                  {jointConditions.length === 0 && <Check size={16} />}
                  Sin molestias articulares
                </button>
                {JOINT_LIST.map((joint) => {
                  const selected = jointConditions.includes(joint)
                  return (
                    <button
                      key={joint}
                      id={`btn-joint-${joint}`}
                      type="button"
                      className={`chip caution ${selected ? 'selected' : ''}`}
                      onClick={() => toggleJoint(joint)}
                    >
                      {selected && <Check size={16} />}
                      {JOINT_LABELS[joint]}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Condiciones médicas o metabólicas</span>
              <div className="row-wrap">
                <button
                  id="btn-med-none"
                  type="button"
                  className={`chip ${medicalConditions.length === 0 ? 'selected' : ''}`}
                  onClick={() => setMedicalConditions([])}
                >
                  {medicalConditions.length === 0 && <Check size={16} />}
                  Ninguna en particular
                </button>
                {MEDICAL_LIST.map((med) => {
                  const selected = medicalConditions.includes(med)
                  return (
                    <button
                      key={med}
                      id={`btn-med-${med}`}
                      type="button"
                      className={`chip ${selected ? 'selected' : ''}`}
                      onClick={() => toggleMedical(med)}
                    >
                      {selected && <Check size={16} />}
                      {MEDICAL_LABELS[med]}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: Goals */}
        {step === 4 && (
          <div className="stack-md">
            <div className="stack-xs">
              <h2>¿Cuál es tu objetivo principal?</h2>
              <p style={{ color: 'var(--text-secondary)' }}>
                Elige tu prioridad número 1 y, si quieres, un segundo objetivo de apoyo.
              </p>
            </div>

            <div className="stack-xs">
              {GOAL_LIST.map((goal) => (
                <button
                  key={goal}
                  id={`btn-goal-primary-${goal}`}
                  type="button"
                  className={`choice-card ${primaryGoal === goal ? 'selected' : ''}`}
                  onClick={() => {
                    setPrimaryGoal(goal)
                    if (secondaryGoal === goal) setSecondaryGoal(null)
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>{GOAL_LABELS[goal]}</div>
                    <div className="field-hint">{GOAL_DESCRIPTIONS[goal]}</div>
                  </div>
                  <span className="choice-check">{primaryGoal === goal && <Check size={14} />}</span>
                </button>
              ))}
            </div>

            <div className="field-group">
              <span className="field-label">Objetivo secundario (opcional)</span>
              <div className="row-wrap">
                <button
                  id="btn-goal-secondary-none"
                  type="button"
                  className={`chip ${secondaryGoal === null ? 'selected' : ''}`}
                  onClick={() => setSecondaryGoal(null)}
                >
                  Solo 1 objetivo
                </button>
                {GOAL_LIST.filter((g) => g !== primaryGoal).map((goal) => (
                  <button
                    key={goal}
                    id={`btn-goal-secondary-${goal}`}
                    type="button"
                    className={`chip ${secondaryGoal === goal ? 'selected' : ''}`}
                    onClick={() => setSecondaryGoal(goal)}
                  >
                    {secondaryGoal === goal && <Check size={16} />}
                    {GOAL_LABELS[goal]}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* STEP 5: Schedule & Equipment */}
        {step === 5 && (
          <div className="stack-md">
            <div className="stack-xs">
              <h2>Días, tiempo y lugar de entreno</h2>
              <p style={{ color: 'var(--text-secondary)' }}>
                Ajustamos la división semanal y el número de ejercicios para que termines sin prisas.
              </p>
            </div>

            <div className="field-group">
              <span className="field-label">¿Cuántos días por semana quieres entrenar?</span>
              <div className="row-wrap">
                {([2, 3, 4, 5] as Array<2 | 3 | 4 | 5>).map((days) => (
                  <button
                    key={days}
                    id={`btn-days-${days}`}
                    type="button"
                    className={`chip ${daysPerWeek === days ? 'selected' : ''}`}
                    onClick={() => setDaysPerWeek(days)}
                  >
                    {days} días / semana
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">Duración ideal de cada sesión</span>
              <div className="row-wrap">
                {([30, 45, 60] as Array<30 | 45 | 60>).map((mins) => (
                  <button
                    key={mins}
                    id={`btn-mins-${mins}`}
                    type="button"
                    className={`chip ${sessionMinutes === mins ? 'selected' : ''}`}
                    onClick={() => setSessionMinutes(mins)}
                  >
                    {mins} minutos
                  </button>
                ))}
              </div>
            </div>

            <div className="field-group">
              <span className="field-label">¿Dónde vas a entrenar?</span>
              <div className="stack-xs">
                {(['full_gym', 'building_gym', 'home'] as TrainingEnvironment[]).map((env) => (
                  <button
                    key={env}
                    id={`btn-env-${env}`}
                    type="button"
                    className={`choice-card ${environment === env ? 'selected' : ''}`}
                    onClick={() => setEnvironment(env)}
                  >
                    <div>
                      <div style={{ fontWeight: 700 }}>{ENVIRONMENT_LABELS[env]}</div>
                      <div className="field-hint">{ENVIRONMENT_DESCRIPTIONS[env]}</div>
                    </div>
                    <span className="choice-check">{environment === env && <Check size={14} />}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Footer step controls */}
        <div className="row-between" style={{ paddingTop: '0.5rem' }}>
          <button
            id="btn-wizard-prev"
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              if (isEditing && step === 1 && onCancelEdit) {
                onCancelEdit()
              } else {
                setStep((s) => Math.max(0, s - 1))
              }
            }}
          >
            <ArrowLeft size={18} />
            Atrás
          </button>

          {step < 5 ? (
            <button
              id="btn-wizard-next"
              type="button"
              className="btn btn-primary"
              onClick={() => setStep((s) => s + 1)}
            >
              Siguiente
              <ArrowRight size={18} />
            </button>
          ) : (
            <button
              id="btn-wizard-finish"
              type="button"
              className="btn btn-primary"
              onClick={() => void handleFinish()}
              disabled={saving}
            >
              <Check size={18} />
              {saving ? 'Generando plan...' : isEditing ? 'Guardar y actualizar rutina' : 'Crear mi rutina'}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
