import { describe, expect, it } from 'vitest'
import { EXERCISE_BY_ID } from '../../data/exercises.ts'
import type {
  TrainingEnvironment,
  UserProfile,
  WorkoutSessionLog,
} from '../../types/domain.ts'
import {
  applyDailyCheckIn,
  computeNextPrescription,
  findSafeAlternatives,
  generateRoutinePlan,
  isExerciseSafeForProfile,
} from '../routineGenerator.ts'

function createBaseProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'test-user',
    name: 'Carlos',
    age: 58,
    experience: 'returning',
    jointConditions: [],
    medicalConditions: [],
    parq: {
      chestPainOrDizziness: false,
      recentSurgeryOrAcuteInjury: false,
      uncontrolledBpOrHeart: false,
      doctorCleared: false,
    },
    primaryGoal: 'strength',
    secondaryGoal: 'joint_mobility',
    daysPerWeek: 3,
    sessionMinutes: 45,
    environment: 'full_gym',
    excludedExerciseIds: [],
    preferences: {
      theme: 'light',
      fontScale: 'normal',
      soundEnabled: true,
    },
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  }
}

describe('Motor Fisiológico de Rutinas VitalGym', () => {
  it('protege a adulto de 68 años con rodilla, lumbar, hipertensión y osteoporosis', () => {
    const profile = createBaseProfile({
      age: 68,
      jointConditions: ['knee', 'lumbar'],
      medicalConditions: ['hypertension', 'osteoporosis'],
      primaryGoal: 'longevity_balance',
      daysPerWeek: 3,
      sessionMinutes: 45,
    })

    const plan = generateRoutinePlan(profile, [])

    expect(plan.days).toHaveLength(3)
    expect(plan.targetRpeLabel).toContain('RPE 6')
    expect(plan.adaptationsApplied.some((a) => a.includes('equilibrio'))).toBe(true)
    expect(plan.safetyReminders.some((r) => r.includes('Respiración continua'))).toBe(true)
    expect(plan.safetyReminders.some((r) => r.includes('Osteoporosis'))).toBe(true)

    for (const day of plan.days) {
      const ids = day.exercises.map((item) => item.exercise.id)
      // Sin duplicados en el día
      expect(new Set(ids).size).toBe(ids.length)

      // Debe incluir ejercicio de equilibrio y respiración 4-6
      expect(
        day.exercises.some(
          (item) =>
            item.exercise.id.includes('equilibrio') || item.exercise.id.includes('tandem'),
        ),
      ).toBe(true)
      expect(day.exercises.some((item) => item.exercise.id === 'cooldown-respiracion-4-6')).toBe(
        true,
      )

      // Ningún ejercicio puede violar seguridad ni tener carga axial o isométricos sostenidos
      for (const item of day.exercises) {
        expect(item.exercise.axialLoad).toBe(false)
        expect(item.exercise.isIsometricHold ?? false).toBe(false)
        expect(isExerciseSafeForProfile(item.exercise, profile)).toBe(true)
      }
    }
  })

  it('genera planes completos y sin duplicados en todos los entornos, duraciones y días', () => {
    const environments: TrainingEnvironment[] = ['home', 'building_gym', 'full_gym']
    const daysList: Array<2 | 3 | 4 | 5> = [2, 3, 4, 5]
    const durations: Array<30 | 45 | 60> = [30, 45, 60]

    for (const environment of environments) {
      for (const daysPerWeek of daysList) {
        for (const sessionMinutes of durations) {
          const profile = createBaseProfile({
            age: 72,
            environment,
            daysPerWeek,
            sessionMinutes,
            jointConditions: ['knee', 'lumbar', 'shoulder', 'wrist'],
            medicalConditions: ['hypertension', 'diabetes', 'osteoporosis'],
          })

          const plan = generateRoutinePlan(profile, [])
          expect(plan.days).toHaveLength(daysPerWeek)

          for (const day of plan.days) {
            expect(day.exercises.length).toBeGreaterThanOrEqual(5)
            const ids = day.exercises.map((e) => e.exercise.id)
            expect(new Set(ids).size).toBe(ids.length)

            for (const item of day.exercises) {
              expect(item.exercise.equipment).toContain(environment)
              expect(isExerciseSafeForProfile(item.exercise, profile)).toBe(true)
            }
          }
        }
      }
    }
  })

  it('encuentra alternativas seguras sin incluir el ejercicio molesto ni opciones contraindicadas', () => {
    const profile = createBaseProfile({
      environment: 'home',
      jointConditions: ['wrist'],
      medicalConditions: ['hypertension'],
    })

    const alternatives = findSafeAlternatives('push-flexiones-pared', profile, ['shoulder'])
    expect(alternatives.length).toBeGreaterThan(0)

    for (const alt of alternatives) {
      expect(alt.id).not.toBe('push-flexiones-pared')
      expect(alt.equipment).toContain('home')
      expect(isExerciseSafeForProfile(alt, profile, ['shoulder'], { ignoreExcluded: true })).toBe(
        true,
      )
    }
  })

  it('aplica progresión conservadora tras 2 sesiones cómodas y reduce si fue pesado o con molestia', () => {
    const profile = createBaseProfile({ experience: 'intermediate' })
    const chestPress = EXERCISE_BY_ID['push-press-pecho-maquina']

    const makeLog = (
      id: string,
      performedAt: string,
      loadKg: number,
      reps: number,
      feedback: 'easy' | 'just_right' | 'heavy',
      hadDiscomfort = false,
    ): WorkoutSessionLog => ({
      id,
      profileId: profile.id,
      dayNumber: 1,
      dayTitle: 'Día 1',
      performedAt,
      durationMinutes: 45,
      energyBefore: 'normal',
      jointComfortAfter: 5,
      energyAfter: 4,
      exercises: [
        {
          exerciseId: chestPress.id,
          exerciseName: chestPress.name,
          pattern: chestPress.pattern,
          feedback,
          hadDiscomfort,
          setsCompleted: [
            { setNumber: 1, repsOrSeconds: reps, loadKg },
            { setNumber: 2, repsOrSeconds: reps, loadKg },
          ],
        },
      ],
      updatedAt: performedAt,
    })

    // 2 sesiones seguidas en tope de rango (12 reps) con 15 kg y sensación 'just_right' -> sube +1 kg y reinicia reps
    const twoGoodLogs = [
      makeLog('s1', '2026-12-01T10:00:00Z', 15, 12, 'just_right'),
      makeLog('s2', '2026-12-04T10:00:00Z', 15, 12, 'easy'),
    ]
    const progressed = computeNextPrescription(chestPress, profile, twoGoodLogs)
    expect(progressed.suggestedLoadKg).toBe(16)
    expect(progressed.targetReps).toBe(10)
    expect(progressed.progressionNote).toContain('+1 kg')

    // Si la última fue pesada con 20 kg -> reduce suavemente (~10%)
    const heavyLogs = [makeLog('s3', '2026-12-07T10:00:00Z', 20, 10, 'heavy', false)]
    const deloaded = computeNextPrescription(chestPress, profile, heavyLogs)
    expect(deloaded.suggestedLoadKg).toBe(18)
    expect(deloaded.progressionNote).toContain('carga suave')
  })

  it('adapta la sesión diaria ante baja energía, sesión corta y molestia nueva hoy', () => {
    const profile = createBaseProfile({
      environment: 'full_gym',
      sessionMinutes: 60,
      experience: 'intermediate',
    })
    const plan = generateRoutinePlan(profile, [])
    const originalDay = plan.days[0]

    const adapted = applyDailyCheckIn(
      originalDay,
      profile,
      {
        energyLevel: 'low',
        todayDiscomfortJoints: ['lumbar', 'knee'],
        shortSession: true,
      },
      [],
    )

    expect(adapted.estimatedMinutes).toBeLessThan(originalDay.estimatedMinutes)
    const mainExercises = adapted.exercises.filter((e) => e.exercise.phase === 'main')
    expect(mainExercises.length).toBeLessThanOrEqual(3)

    for (const item of adapted.exercises) {
      expect(isExerciseSafeForProfile(item.exercise, profile, ['lumbar', 'knee'])).toBe(true)
      if (item.exercise.phase === 'main') {
        expect(item.sets).toBeLessThanOrEqual(2)
      }
    }
  })
})
