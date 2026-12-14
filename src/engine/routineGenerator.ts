import { EXERCISE_BY_ID, EXERCISES } from '../data/exercises.ts'
import type {
  DailyCheckIn,
  Exercise,
  FitnessGoal,
  GeneratedRoutinePlan,
  JointCondition,
  MovementPattern,
  PrescribedExercise,
  UserProfile,
  WorkoutDayPlan,
  WorkoutSessionLog,
} from '../types/domain.ts'
import { GOAL_LABELS, JOINT_LABELS, MEDICAL_LABELS } from '../types/domain.ts'

export function hasParqAlert(profile: UserProfile): boolean {
  return (
    (profile.parq.chestPainOrDizziness ||
      profile.parq.recentSurgeryOrAcuteInjury ||
      profile.parq.uncontrolledBpOrHeart) &&
    !profile.parq.doctorCleared
  )
}

export function isExerciseSafeForProfile(
  exercise: Exercise,
  profile: UserProfile,
  tempDiscomfortJoints: JointCondition[] = [],
  options: { ignoreExcluded?: boolean } = {},
): boolean {
  if (!exercise.equipment.includes(profile.environment)) {
    return false
  }

  if (!options.ignoreExcluded && profile.excludedExerciseIds.includes(exercise.id)) {
    return false
  }

  const activeJoints = new Set<JointCondition>([
    ...profile.jointConditions,
    ...tempDiscomfortJoints,
  ])

  for (const j of activeJoints) {
    if (exercise.contraindicatedJoints.includes(j)) {
      return false
    }
    if (exercise.jointStress[j] === 'high') {
      return false
    }
  }

  for (const m of profile.medicalConditions) {
    if (exercise.contraindicatedMedical.includes(m)) {
      return false
    }
  }

  // Protección estricta de columna en dolor lumbar u osteoporosis
  if (
    exercise.axialLoad &&
    (activeJoints.has('lumbar') || profile.medicalConditions.includes('osteoporosis'))
  ) {
    return false
  }

  // Evitar isométricos sostenidos que elevan presión arterial en hipertensión o antecedente cardíaco
  if (
    exercise.isIsometricHold &&
    (profile.medicalConditions.includes('hypertension') ||
      profile.medicalConditions.includes('heart'))
  ) {
    return false
  }

  return true
}

function scoreExerciseForProfile(
  exercise: Exercise,
  profile: UserProfile,
  tempDiscomfortJoints: JointCondition[],
  usedRecentlyIds: Set<string>,
): number {
  let score = 100

  const activeJoints = new Set<JointCondition>([
    ...profile.jointConditions,
    ...tempDiscomfortJoints,
  ])

  // Preferir ejercicios no usados en días previos para variar estímulos
  if (usedRecentlyIds.has(exercise.id)) {
    score -= 22
  }

  // Penalizar carga moderada en articulaciones sensibles del usuario
  for (const j of activeJoints) {
    if (exercise.jointStress[j] === 'moderate') {
      score -= 32
    }
  }

  // Deprioritizar ejercicios en el suelo para +70 o condiciones cardiovasculares/sobrepeso
  const preferNoFloor =
    profile.age >= 70 ||
    profile.medicalConditions.includes('hypertension') ||
    profile.medicalConditions.includes('heart') ||
    profile.medicalConditions.includes('overweight')

  if (exercise.requiresFloor && preferNoFloor) {
    score -= 40
  }

  // Priorizar máquinas guiadas o apoyos estables en principiantes o +60
  if (
    (profile.age >= 60 || profile.experience === 'beginner') &&
    exercise.equipmentLabel.toLowerCase().includes('máquina')
  ) {
    score += 10
  }

  // Priorizar equilibrio si el objetivo o edad lo demanda
  if (
    (profile.age >= 60 ||
      profile.primaryGoal === 'longevity_balance' ||
      profile.secondaryGoal === 'longevity_balance' ||
      profile.medicalConditions.includes('osteoporosis')) &&
    (exercise.id.includes('equilibrio') || exercise.id.includes('tandem'))
  ) {
    score += 14
  }

  // Priorizar cardio sin impacto y respiración en hipertensión / diabetes / pérdida de grasa
  if (
    (profile.medicalConditions.includes('hypertension') ||
      profile.medicalConditions.includes('heart')) &&
    exercise.id === 'cooldown-respiracion-4-6'
  ) {
    score += 20
  }

  if (
    (profile.primaryGoal === 'cardio_energy' ||
      profile.primaryGoal === 'fat_loss' ||
      profile.medicalConditions.includes('diabetes')) &&
    (exercise.id === 'cardio-bici-moderada' || exercise.id === 'cardio-caminata-ritmo')
  ) {
    score += 14
  }

  return score
}

function selectBestExercise(
  pattern: MovementPattern,
  profile: UserProfile,
  alreadyInDay: Set<string>,
  usedAcrossWeek: Set<string>,
  tempDiscomfortJoints: JointCondition[] = [],
  preferredIds: string[] = [],
): Exercise | null {
  const candidates = EXERCISES.filter(
    (ex) =>
      ex.pattern === pattern &&
      !alreadyInDay.has(ex.id) &&
      isExerciseSafeForProfile(ex, profile, tempDiscomfortJoints),
  )

  if (candidates.length === 0) {
    return null
  }

  const ranked = [...candidates].sort((a, b) => {
    const aPreferred = preferredIds.includes(a.id) ? 25 : 0
    const bPreferred = preferredIds.includes(b.id) ? 25 : 0
    const scoreA =
      scoreExerciseForProfile(a, profile, tempDiscomfortJoints, usedAcrossWeek) + aPreferred
    const scoreB =
      scoreExerciseForProfile(b, profile, tempDiscomfortJoints, usedAcrossWeek) + bPreferred
    return scoreB - scoreA
  })

  return ranked[0]
}

function getAgeParameters(age: number, profile: UserProfile) {
  const cardioSensitive =
    profile.medicalConditions.includes('hypertension') ||
    profile.medicalConditions.includes('heart') ||
    hasParqAlert(profile)

  let warmupCount = 2
  let restBonusSeconds = 0
  let requireBalance =
    profile.primaryGoal === 'longevity_balance' ||
    profile.secondaryGoal === 'longevity_balance' ||
    profile.medicalConditions.includes('osteoporosis')
  let targetRpeLabel = 'RPE 7 — Esfuerzo firme (deja ~3 repeticiones en reserva)'

  if (age >= 70) {
    warmupCount = 3
    restBonusSeconds = 30
    requireBalance = true
    targetRpeLabel = 'RPE 6 — Ritmo suave y controlado (siempre con margen seguro)'
  } else if (age >= 60) {
    warmupCount = 3
    restBonusSeconds = 20
    requireBalance = true
    targetRpeLabel = 'RPE 6–7 — Esfuerzo moderado sin llegar al agotamiento'
  } else if (age >= 50) {
    warmupCount = 3
    restBonusSeconds = 10
    targetRpeLabel = 'RPE 7 — Esfuerzo moderado-firme (~3 repeticiones en reserva)'
  }

  if (cardioSensitive) {
    targetRpeLabel = 'RPE 6 — Esfuerzo conversacional (prohibido aguantar el aire)'
  }

  return { warmupCount, restBonusSeconds, requireBalance, targetRpeLabel }
}

interface ExerciseHistoryPoint {
  performedAt: string
  feedback: 'easy' | 'just_right' | 'heavy'
  hadDiscomfort: boolean
  lastLoadKg: number | null
  avgReps: number
}

function extractExerciseHistory(
  exerciseId: string,
  history: WorkoutSessionLog[],
): ExerciseHistoryPoint[] {
  const points: ExerciseHistoryPoint[] = []
  const sorted = [...history].sort((a, b) => a.performedAt.localeCompare(b.performedAt))

  for (const session of sorted) {
    for (const item of session.exercises) {
      if (item.exerciseId !== exerciseId) continue
      const sets = item.setsCompleted
      const lastLoadKg = sets.length > 0 ? sets[sets.length - 1].loadKg : null
      const avgReps =
        sets.length > 0
          ? Math.round(sets.reduce((sum, s) => sum + s.repsOrSeconds, 0) / sets.length)
          : 0
      points.push({
        performedAt: session.performedAt,
        feedback: item.feedback,
        hadDiscomfort: item.hadDiscomfort,
        lastLoadKg,
        avgReps,
      })
    }
  }
  return points
}

export function computeNextPrescription(
  exercise: Exercise,
  profile: UserProfile,
  history: WorkoutSessionLog[],
  restBonusSeconds = 0,
  maxSetsOverride?: number,
): PrescribedExercise {
  const [minRep, maxRep] = exercise.repRange
  const goalBonusReps =
    profile.primaryGoal === 'joint_mobility' ||
    profile.primaryGoal === 'fat_loss' ||
    profile.medicalConditions.includes('arthritis')
      ? 2
      : 0

  const effectiveMin = minRep
  const effectiveMax = exercise.loadUnit === 'time' ? maxRep : Math.min(20, maxRep + goalBonusReps)

  let sets = exercise.baseSets
  if (profile.experience === 'beginner' && exercise.phase === 'main') {
    sets = Math.min(sets, 2)
  }
  if (typeof maxSetsOverride === 'number') {
    sets = Math.min(sets, maxSetsOverride)
  }

  let targetReps = effectiveMin
  let suggestedLoadKg = exercise.defaultLoadKg
  let progressionNote: string | null = null

  const points = extractExerciseHistory(exercise.id, history)
  if (points.length > 0) {
    const last = points[points.length - 1]
    const prev = points.length >= 2 ? points[points.length - 2] : null

    if (last.lastLoadKg !== null) {
      suggestedLoadKg = last.lastLoadKg
    }

    if (last.hadDiscomfort || last.feedback === 'heavy') {
      if (suggestedLoadKg !== null && suggestedLoadKg > 2) {
        const reduced = Math.max(1, Math.round(suggestedLoadKg * 0.9 * 2) / 2)
        suggestedLoadKg = reduced
      }
      targetReps = Math.max(effectiveMin, last.avgReps > 0 ? Math.min(last.avgReps, effectiveMin) : effectiveMin)
      progressionNote = 'Ajustamos carga suave para priorizar técnica cómoda sin molestias.'
    } else if (
      prev &&
      !prev.hadDiscomfort &&
      !last.hadDiscomfort &&
      (last.feedback === 'easy' || last.feedback === 'just_right') &&
      (prev.feedback === 'easy' || prev.feedback === 'just_right')
    ) {
      if (exercise.loadUnit === 'time') {
        targetReps = effectiveMin
      } else if (last.avgReps < effectiveMax) {
        targetReps = Math.min(effectiveMax, Math.max(effectiveMin, last.avgReps + 1))
        progressionNote = `Progresión segura: +1 rep (${targetReps} reps) tras 2 sesiones cómodas.`
      } else if (suggestedLoadKg !== null) {
        const stepKg = exercise.pattern.startsWith('lower_') ? 2 : 1
        suggestedLoadKg = suggestedLoadKg + stepKg
        targetReps = effectiveMin
        progressionNote = `Subida gradual +${stepKg} kg manteniendo rango cómodo (${targetReps} reps).`
      } else {
        targetReps = effectiveMax
        progressionNote = 'Buen progreso: mantén ritmo controlado de 3 segundos al bajar.'
      }
    } else if (last.avgReps > 0 && exercise.loadUnit !== 'time') {
      targetReps = Math.min(effectiveMax, Math.max(effectiveMin, last.avgReps))
    }
  }

  let safetyNote: string | null = null
  if (
    profile.medicalConditions.includes('hypertension') ||
    profile.medicalConditions.includes('heart')
  ) {
    safetyNote = 'Exhala durante el esfuerzo; nunca contengas la respiración.'
  } else if (profile.jointConditions.some((j) => exercise.jointStress[j] === 'moderate')) {
    safetyNote = 'Usa un recorrido cómodo y detente si aparece pinchazo articular.'
  }

  const extraRestForCondition =
    profile.medicalConditions.includes('hypertension') ||
    profile.medicalConditions.includes('heart')
      ? 15
      : 0

  return {
    exercise,
    sets,
    targetReps,
    durationSeconds: exercise.durationSeconds,
    suggestedLoadKg,
    restSeconds: exercise.baseRestSeconds + restBonusSeconds + extraRestForCondition,
    progressionNote,
    safetyNote,
  }
}

interface DayTemplate {
  title: string
  focusLabel: string
  mainPatterns: MovementPattern[]
}

function getSplitTemplates(daysPerWeek: 2 | 3 | 4 | 5): {
  splitLabel: string
  templates: DayTemplate[]
} {
  if (daysPerWeek <= 3) {
    const allThree: DayTemplate[] = [
      {
        title: 'Día 1 · Fuerza Base y Postura',
        focusLabel: 'Cuerpo completo con énfasis postural',
        mainPatterns: [
          'lower_push',
          'upper_push',
          'upper_pull',
          'lower_hinge',
          'core_balance',
          'upper_pull',
        ],
      },
      {
        title: 'Día 2 · Cadena Posterior y Equilibrio',
        focusLabel: 'Glúteos, espalda sana y estabilidad',
        mainPatterns: [
          'lower_hinge',
          'upper_pull',
          'lower_push',
          'upper_push',
          'core_balance',
          'upper_push',
        ],
      },
      {
        title: 'Día 3 · Vitalidad Global y Movilidad',
        focusLabel: 'Fuerza funcional y control articular',
        mainPatterns: [
          'lower_push',
          'upper_pull',
          'upper_push',
          'lower_hinge',
          'core_balance',
          'core_balance',
        ],
      },
    ]
    return {
      splitLabel: `Cuerpo Completo (${daysPerWeek} días/semana)`,
      templates: allThree.slice(0, daysPerWeek),
    }
  }

  const fullFive: DayTemplate[] = [
    {
      title: 'Día 1 · Tren Superior y Postura',
      focusLabel: 'Pecho, espalda y hombros cuidados',
      mainPatterns: [
        'upper_push',
        'upper_pull',
        'upper_push',
        'upper_pull',
        'core_balance',
        'upper_pull',
      ],
    },
    {
      title: 'Día 2 · Tren Inferior Seguro y Equilibrio',
      focusLabel: 'Piernas fuertes, caderas y estabilidad',
      mainPatterns: [
        'lower_push',
        'lower_hinge',
        'lower_push',
        'lower_hinge',
        'core_balance',
        'core_balance',
      ],
    },
    {
      title: 'Día 3 · Movilidad, Core y Postura',
      focusLabel: 'Recuperación activa y centro fuerte',
      mainPatterns: [
        'upper_pull',
        'core_balance',
        'upper_push',
        'core_balance',
        'lower_hinge',
        'upper_pull',
      ],
    },
    {
      title: 'Día 4 · Fuerza Funcional Global',
      focusLabel: 'Combinado de piernas, empuje y tracción',
      mainPatterns: [
        'lower_push',
        'upper_pull',
        'upper_push',
        'lower_hinge',
        'core_balance',
        'upper_push',
      ],
    },
    {
      title: 'Día 5 · Longevidad, Equilibrio y Cardio Suave',
      focusLabel: 'Estabilidad, resistencia y movilidad final',
      mainPatterns: [
        'lower_hinge',
        'upper_pull',
        'core_balance',
        'lower_push',
        'core_balance',
        'upper_push',
      ],
    },
  ]

  return {
    splitLabel: `División Alternada Protectora (${daysPerWeek} días/semana)`,
    templates: fullFive.slice(0, daysPerWeek),
  }
}

export function generateRoutinePlan(
  profile: UserProfile,
  history: WorkoutSessionLog[] = [],
): GeneratedRoutinePlan {
  const { warmupCount, restBonusSeconds, requireBalance, targetRpeLabel } = getAgeParameters(
    profile.age,
    profile,
  )

  const mainCount = profile.sessionMinutes === 30 ? 4 : profile.sessionMinutes === 45 ? 5 : 6
  const maxSets = profile.sessionMinutes === 30 ? 2 : profile.experience === 'beginner' ? 2 : 3

  const { splitLabel, templates } = getSplitTemplates(profile.daysPerWeek)
  const usedAcrossWeek = new Set<string>()
  const days: WorkoutDayPlan[] = []

  const includeCardioCooldown =
    profile.primaryGoal === 'cardio_energy' ||
    profile.primaryGoal === 'fat_loss' ||
    profile.secondaryGoal === 'cardio_energy' ||
    profile.secondaryGoal === 'fat_loss' ||
    profile.medicalConditions.includes('diabetes') ||
    profile.medicalConditions.includes('overweight') ||
    profile.sessionMinutes >= 45

  for (let i = 0; i < templates.length; i++) {
    const tpl = templates[i]
    const daySet = new Set<string>()
    const prescribed: PrescribedExercise[] = []

    // 1. Warmup block
    const preferredWarmups =
      i % 2 === 0
        ? ['warmup-marcha-suave', 'warmup-movilidad-hombros', 'warmup-gato-vaca-pared']
        : ['warmup-bici-suave', 'warmup-bisagra-cadera', 'warmup-movilidad-hombros']

    for (let w = 0; w < warmupCount; w++) {
      const ex = selectBestExercise('warmup', profile, daySet, usedAcrossWeek, [], preferredWarmups)
      if (ex) {
        daySet.add(ex.id)
        usedAcrossWeek.add(ex.id)
        prescribed.push(computeNextPrescription(ex, profile, history, 0, 1))
      }
    }

    // 2. Main block
    const patterns = tpl.mainPatterns.slice(0, mainCount)
    if (requireBalance && !patterns.includes('core_balance')) {
      patterns[patterns.length - 1] = 'core_balance'
    }

    for (const pat of patterns) {
      const preferredForPattern: string[] = []
      if (pat === 'core_balance' && requireBalance) {
        preferredForPattern.push('core-equilibrio-unipodal', 'core-marcha-tandem')
      }
      const ex = selectBestExercise(pat, profile, daySet, usedAcrossWeek, [], preferredForPattern)
      if (ex) {
        daySet.add(ex.id)
        usedAcrossWeek.add(ex.id)
        prescribed.push(computeNextPrescription(ex, profile, history, restBonusSeconds, maxSets))
      }
    }

    // 3. Cardio + Stretch/Breathing Cooldown
    if (includeCardioCooldown) {
      const cardioEx = selectBestExercise(
        'cardio_cooldown',
        profile,
        daySet,
        usedAcrossWeek,
        [],
        ['cardio-bici-moderada', 'cardio-caminata-ritmo', 'cardio-eliptica-suave'],
      )
      if (cardioEx) {
        daySet.add(cardioEx.id)
        usedAcrossWeek.add(cardioEx.id)
        prescribed.push(computeNextPrescription(cardioEx, profile, history, 0, 1))
      }
    }

    const recoveryPref =
      profile.medicalConditions.includes('hypertension') ||
      profile.medicalConditions.includes('heart')
        ? ['cooldown-respiracion-4-6']
        : ['cooldown-estiramiento-pecho-espalda', 'cooldown-estiramiento-cadera-pierna']

    const stretchEx = selectBestExercise(
      'cardio_cooldown',
      profile,
      daySet,
      usedAcrossWeek,
      [],
      recoveryPref,
    )
    if (stretchEx) {
      daySet.add(stretchEx.id)
      usedAcrossWeek.add(stretchEx.id)
      prescribed.push(computeNextPrescription(stretchEx, profile, history, 0, 1))
    }

    days.push({
      dayNumber: i + 1,
      title: tpl.title,
      focusLabel: tpl.focusLabel,
      estimatedMinutes: profile.sessionMinutes,
      exercises: prescribed,
    })
  }

  const adaptationsApplied = buildAdaptationSummary(profile, warmupCount, restBonusSeconds, requireBalance)
  const safetyReminders = buildSafetyReminders(profile)

  return {
    generatedAt: new Date().toISOString(),
    splitLabel,
    targetRpeLabel,
    adaptationsApplied,
    safetyReminders,
    parqAlert: hasParqAlert(profile),
    days,
  }
}

function buildAdaptationSummary(
  profile: UserProfile,
  warmupCount: number,
  restBonusSeconds: number,
  requireBalance: boolean,
): string[] {
  const list: string[] = []

  list.push(
    `Edad (${profile.age} años): ${warmupCount} ejercicios previos de movilidad articular` +
      (restBonusSeconds > 0
        ? ` y +${restBonusSeconds} s de descanso extra entre series.`
        : ' y descansos cómodos entre series.'),
  )

  if (requireBalance) {
    list.push('Incluye bloque obligatorio de equilibrio y estabilidad para longevidad activa.')
  }

  list.push(
    `Objetivo principal: ${GOAL_LABELS[profile.primaryGoal]}` +
      (profile.secondaryGoal ? ` + apoyo en ${GOAL_LABELS[profile.secondaryGoal]}.` : '.'),
  )

  if (profile.jointConditions.length > 0) {
    const names = profile.jointConditions.map((j) => JOINT_LABELS[j]).join(', ')
    list.push(
      `Protección articular activa (${names}): se excluyen movimientos de alto estrés o carga axial riesgosa en esas zonas.`,
    )
  }

  if (profile.medicalConditions.length > 0) {
    const medNames = profile.medicalConditions.map((m) => MEDICAL_LABELS[m]).join(', ')
    list.push(
      `Criterio médico aplicado (${medNames}): intensidad controlada sin llegar al fallo y respiración continua.`,
    )
  }

  return list
}

function buildSafetyReminders(profile: UserProfile): string[] {
  const reminders: string[] = []

  if (hasParqAlert(profile)) {
    reminders.push(
      'Aviso PAR-Q: Marcaste una alerta médica preventiva. Confirma con tu médico antes de iniciar esfuerzos moderados o intensos.',
    )
  }

  if (
    profile.medicalConditions.includes('hypertension') ||
    profile.medicalConditions.includes('heart')
  ) {
    reminders.push(
      'Respiración continua obligatoria: exhala al hacer fuerza, nunca aguantes el aire ni hagas fuerza máxima.',
    )
  }

  if (profile.medicalConditions.includes('diabetes')) {
    reminders.push(
      'Diabetes: entrena bien hidratado, evita entrenar en ayunas prolongadas y ten un carbohidrato rápido a mano si sientes mareo.',
    )
  }

  if (profile.medicalConditions.includes('osteoporosis')) {
    reminders.push(
      'Osteoporosis/Osteopenia: hemos bloqueado cargas pesadas sobre la columna y flexiones forzadas del tronco.',
    )
  }

  if (reminders.length === 0) {
    reminders.push(
      'Regla de oro: el esfuerzo muscular debe sentirse en el músculo trabajado, nunca como dolor punzante en la articulación.',
    )
  }

  return reminders
}

export function findSafeAlternatives(
  currentExerciseId: string,
  profile: UserProfile,
  tempDiscomfortJoints: JointCondition[] = [],
): Exercise[] {
  const current = EXERCISE_BY_ID[currentExerciseId]
  if (!current) return []

  const results: Exercise[] = []
  const addedIds = new Set<string>([currentExerciseId])

  // 1. Explicit safe alternatives first
  for (const altId of current.safeAlternatives) {
    const alt = EXERCISE_BY_ID[altId]
    if (
      alt &&
      !addedIds.has(alt.id) &&
      isExerciseSafeForProfile(alt, profile, tempDiscomfortJoints, { ignoreExcluded: true })
    ) {
      results.push(alt)
      addedIds.add(alt.id)
    }
  }

  // 2. Same movement pattern or phase fallback
  for (const ex of EXERCISES) {
    if (results.length >= 4) break
    if (addedIds.has(ex.id)) continue
    if (
      ex.pattern === current.pattern &&
      isExerciseSafeForProfile(ex, profile, tempDiscomfortJoints, { ignoreExcluded: true })
    ) {
      results.push(ex)
      addedIds.add(ex.id)
    }
  }

  // 3. Same phase general safe fallback (e.g. gentle mobility)
  if (results.length === 0) {
    for (const ex of EXERCISES) {
      if (results.length >= 4) break
      if (addedIds.has(ex.id)) continue
      if (
        ex.phase === current.phase &&
        isExerciseSafeForProfile(ex, profile, tempDiscomfortJoints, { ignoreExcluded: true })
      ) {
        results.push(ex)
        addedIds.add(ex.id)
      }
    }
  }

  return results.slice(0, 4)
}

export function applyDailyCheckIn(
  dayPlan: WorkoutDayPlan,
  profile: UserProfile,
  checkIn: DailyCheckIn,
  history: WorkoutSessionLog[] = [],
): WorkoutDayPlan {
  const { restBonusSeconds } = getAgeParameters(profile.age, profile)
  const usedIds = new Set<string>()
  const adjusted: PrescribedExercise[] = []

  // Si pidió sesión corta, reducimos a máx 3 ejercicios principales y quitamos cardio largo final
  let mainCounter = 0

  for (const item of dayPlan.exercises) {
    const ex = item.exercise

    if (checkIn.shortSession) {
      if (ex.phase === 'warmup' && adjusted.filter((a) => a.exercise.phase === 'warmup').length >= 1) {
        continue
      }
      if (ex.phase === 'main') {
        mainCounter += 1
        if (mainCounter > 3) continue
      }
      if (ex.id.startsWith('cardio-')) {
        continue
      }
    }

    const safeToday = isExerciseSafeForProfile(ex, profile, checkIn.todayDiscomfortJoints)
    let chosenItem = item

    if (!safeToday) {
      const alts = findSafeAlternatives(ex.id, profile, checkIn.todayDiscomfortJoints).filter(
        (alt) => !usedIds.has(alt.id),
      )
      if (alts.length > 0) {
        const replacement = computeNextPrescription(alts[0], profile, history, restBonusSeconds)
        chosenItem = {
          ...replacement,
          wasSubstituted: true,
          originalExerciseName: ex.name,
          safetyNote: 'Adaptado hoy automáticamente para proteger tu molestia temporal.',
        }
      } else {
        continue
      }
    }

    usedIds.add(chosenItem.exercise.id)

    let sets = chosenItem.sets
    if ((checkIn.energyLevel === 'low' || checkIn.shortSession) && chosenItem.exercise.phase === 'main') {
      sets = Math.max(1, sets - 1)
    }

    adjusted.push({
      ...chosenItem,
      sets,
    })
  }

  const estimatedMinutes = checkIn.shortSession
    ? Math.max(20, Math.round(dayPlan.estimatedMinutes * 0.6))
    : checkIn.energyLevel === 'low'
      ? Math.max(25, dayPlan.estimatedMinutes - 5)
      : dayPlan.estimatedMinutes

  return {
    ...dayPlan,
    estimatedMinutes,
    exercises: adjusted,
  }
}

export function formatGoalSummary(goal: FitnessGoal, secondary: FitnessGoal | null): string {
  return secondary ? `${GOAL_LABELS[goal]} + ${GOAL_LABELS[secondary]}` : GOAL_LABELS[goal]
}
