export type JointCondition =
  | 'lumbar'
  | 'knee'
  | 'shoulder'
  | 'wrist'
  | 'hip'
  | 'neck'

export type MedicalCondition =
  | 'hypertension'
  | 'diabetes'
  | 'overweight'
  | 'heart'
  | 'osteoporosis'
  | 'arthritis'

export type FitnessGoal =
  | 'strength'
  | 'fat_loss'
  | 'joint_mobility'
  | 'cardio_energy'
  | 'longevity_balance'

export type TrainingEnvironment = 'full_gym' | 'building_gym' | 'home'

export type ExperienceLevel = 'beginner' | 'returning' | 'intermediate'

export type ExercisePhase = 'warmup' | 'main' | 'cooldown'

export type MovementPattern =
  | 'warmup'
  | 'lower_push'
  | 'lower_hinge'
  | 'upper_push'
  | 'upper_pull'
  | 'core_balance'
  | 'cardio_cooldown'

export type DiagramKey =
  | 'mobility_spine'
  | 'shoulder_mobility'
  | 'squat_support'
  | 'leg_press'
  | 'hip_hinge_bridge'
  | 'standing_hip'
  | 'chest_press'
  | 'incline_pushup'
  | 'seated_row'
  | 'lat_pulldown'
  | 'shoulder_scaption'
  | 'arm_neutral'
  | 'pallof_core'
  | 'single_leg_balance'
  | 'walking_march'
  | 'cardio_walk_bike'
  | 'breathing_stretch'

export type LoadUnit = 'kg' | 'bodyweight' | 'band' | 'time'

export type ExerciseFeedback = 'easy' | 'just_right' | 'heavy'

export interface ParqAnswers {
  chestPainOrDizziness: boolean
  recentSurgeryOrAcuteInjury: boolean
  uncontrolledBpOrHeart: boolean
  doctorCleared: boolean
}

export interface UserPreferences {
  theme: 'light' | 'dark'
  fontScale: 'normal' | 'large'
  soundEnabled: boolean
}

export interface UserProfile {
  id: string
  name: string
  age: number
  experience: ExperienceLevel
  jointConditions: JointCondition[]
  medicalConditions: MedicalCondition[]
  parq: ParqAnswers
  primaryGoal: FitnessGoal
  secondaryGoal: FitnessGoal | null
  daysPerWeek: 2 | 3 | 4 | 5
  sessionMinutes: 30 | 45 | 60
  environment: TrainingEnvironment
  excludedExerciseIds: string[]
  preferences: UserPreferences
  createdAt: string
  updatedAt: string
}

export interface Exercise {
  id: string
  name: string
  phase: ExercisePhase
  pattern: MovementPattern
  equipment: TrainingEnvironment[]
  equipmentLabel: string
  primaryMuscles: string[]
  diagramKey: DiagramKey
  jointStress: Partial<Record<JointCondition, 'low' | 'moderate' | 'high'>>
  contraindicatedJoints: JointCondition[]
  contraindicatedMedical: MedicalCondition[]
  axialLoad: boolean
  requiresFloor: boolean
  isIsometricHold?: boolean
  howTo: string[]
  breathing: string
  avoid: string
  videoQuery: string
  baseSets: number
  repRange: [number, number]
  durationSeconds?: number
  defaultLoadKg: number | null
  loadUnit: LoadUnit
  baseRestSeconds: number
  safeAlternatives: string[]
}

export interface PrescribedExercise {
  exercise: Exercise
  sets: number
  targetReps: number
  durationSeconds?: number
  suggestedLoadKg: number | null
  restSeconds: number
  progressionNote: string | null
  safetyNote: string | null
  wasSubstituted?: boolean
  originalExerciseName?: string
}

export interface WorkoutDayPlan {
  dayNumber: number
  title: string
  focusLabel: string
  estimatedMinutes: number
  exercises: PrescribedExercise[]
}

export interface GeneratedRoutinePlan {
  generatedAt: string
  splitLabel: string
  targetRpeLabel: string
  adaptationsApplied: string[]
  safetyReminders: string[]
  parqAlert: boolean
  days: WorkoutDayPlan[]
}

export interface DailyCheckIn {
  energyLevel: 'normal' | 'low'
  todayDiscomfortJoints: JointCondition[]
  shortSession: boolean
}

export interface CompletedSetLog {
  setNumber: number
  repsOrSeconds: number
  loadKg: number | null
}

export interface CompletedExerciseLog {
  exerciseId: string
  exerciseName: string
  pattern: MovementPattern
  setsCompleted: CompletedSetLog[]
  feedback: ExerciseFeedback
  hadDiscomfort: boolean
  swappedFromId?: string
}

export interface WorkoutSessionLog {
  id: string
  profileId: string
  dayNumber: number
  dayTitle: string
  performedAt: string
  durationMinutes: number
  energyBefore: 'normal' | 'low'
  jointComfortAfter: 1 | 2 | 3 | 4 | 5
  energyAfter: 1 | 2 | 3 | 4 | 5
  exercises: CompletedExerciseLog[]
  notes?: string
  updatedAt: string
}

export interface HealthMetricLog {
  id: string
  profileId: string
  recordedAt: string
  weightKg?: number
  systolicBp?: number
  diastolicBp?: number
  glucoseMgDl?: number
  jointComfortScore?: 1 | 2 | 3 | 4 | 5
  energyScore?: 1 | 2 | 3 | 4 | 5
  notes?: string
  updatedAt: string
}

export interface CoachMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
  source: 'local-engine' | 'gemini'
}

export const JOINT_LABELS: Record<JointCondition, string> = {
  lumbar: 'Espalda baja / Lumbar',
  knee: 'Rodillas',
  shoulder: 'Hombros',
  wrist: 'Muñecas / Manos',
  hip: 'Cadera',
  neck: 'Cuello / Cervical',
}

export const MEDICAL_LABELS: Record<MedicalCondition, string> = {
  hypertension: 'Hipertensión arterial',
  diabetes: 'Diabetes / Resistencia a insulina',
  overweight: 'Sobrepeso u obesidad',
  heart: 'Antecedente cardíaco controlado',
  osteoporosis: 'Osteoporosis / Osteopenia',
  arthritis: 'Artritis / Artrosis',
}

export const GOAL_LABELS: Record<FitnessGoal, string> = {
  strength: 'Fuerza y masa muscular',
  fat_loss: 'Pérdida de grasa / peso saludable',
  joint_mobility: 'Salud articular y movilidad',
  cardio_energy: 'Salud cardiovascular y energía',
  longevity_balance: 'Funcionalidad y equilibrio (longevidad)',
}

export const ENVIRONMENT_LABELS: Record<TrainingEnvironment, string> = {
  full_gym: 'Gimnasio completo',
  building_gym: 'Gimnasio pequeño / de edificio',
  home: 'En casa (mancuernas, bandas, silla)',
}

export const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  beginner: 'Principiante (empezando desde cero)',
  returning: 'Retomando tras una pausa',
  intermediate: 'Entreno con regularidad',
}
