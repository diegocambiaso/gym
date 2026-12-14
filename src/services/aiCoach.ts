import { getMetaValue, META_KEYS, setMetaValue } from '../db/database.ts'
import type { GeneratedRoutinePlan, UserProfile } from '../types/domain.ts'
import { GOAL_LABELS, JOINT_LABELS, MEDICAL_LABELS } from '../types/domain.ts'

export interface CoachReply {
  answer: string
  source: 'local-engine' | 'gemini'
}

export async function getGeminiApiKey(): Promise<string> {
  const envKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim() ?? ''
  if (envKey) return envKey
  return (await getMetaValue(META_KEYS.GEMINI_API_KEY)) ?? ''
}

export async function saveGeminiApiKey(key: string): Promise<void> {
  await setMetaValue(META_KEYS.GEMINI_API_KEY, key)
}

export async function askVitalCoach(
  question: string,
  profile: UserProfile,
  plan: GeneratedRoutinePlan,
): Promise<CoachReply> {
  const apiKey = await getGeminiApiKey()
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine

  if (apiKey && isOnline) {
    try {
      const geminiAnswer = await queryGeminiFlash(apiKey, question, profile, plan)
      if (geminiAnswer) {
        return { answer: geminiAnswer, source: 'gemini' }
      }
    } catch {
      // Fallback limpio al motor fisiológico local si falla la red o cuota gratuita
    }
  }

  return {
    answer: generateLocalPhysiologicalAnswer(question, profile, plan),
    source: 'local-engine',
  }
}

async function queryGeminiFlash(
  apiKey: string,
  question: string,
  profile: UserProfile,
  plan: GeneratedRoutinePlan,
): Promise<string | null> {
  const joints =
    profile.jointConditions.length > 0
      ? profile.jointConditions.map((j) => JOINT_LABELS[j]).join(', ')
      : 'Ninguna reportada'
  const medicals =
    profile.medicalConditions.length > 0
      ? profile.medicalConditions.map((m) => MEDICAL_LABELS[m]).join(', ')
      : 'Ninguna reportada'

  const systemPrompt = [
    'Eres el Asistente Seguro de VitalGym para adultos de +40 a +70 años.',
    'Responde siempre en español claro, cálido, breve y práctico (máximo 150 palabras).',
    'NUNCA sugieras ignorar dolores agudos, levantar pesos máximos al fallo ni ejercicios que contradigan las lesiones del usuario.',
    `Perfil del usuario: ${profile.name}, ${profile.age} años, experiencia ${profile.experience}.`,
    `Objetivo principal: ${GOAL_LABELS[profile.primaryGoal]}.`,
    `Zonas articulares a cuidar: ${joints}.`,
    `Condiciones médicas: ${medicals}.`,
    `División actual: ${plan.splitLabel}. Intensidad objetivo: ${plan.targetRpeLabel}.`,
    'Si hay síntomas de alarma (mareo, dolor en pecho, dolor articular punzante), recomienda parar y consultar con un médico.',
  ].join('\n')

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: question }] }],
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens: 320,
      },
    }),
  })

  if (!res.ok) return null
  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
  }
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
  return text || null
}

function generateLocalPhysiologicalAnswer(
  rawQuestion: string,
  profile: UserProfile,
  plan: GeneratedRoutinePlan,
): string {
  const q = rawQuestion.toLowerCase()

  if (q.includes('respir') || q.includes('presion') || q.includes('presión') || q.includes('hipert')) {
    return [
      `Para ti (${profile.age} años), la respiración continua es clave:`,
      '• Exhala suavemente mientras haces el esfuerzo (al empujar o subir el peso).',
      '• Inhala al regresar despacio a la posición inicial.',
      '• Nunca aguantes el aire ni aprietes el rostro; si sientes falta de aliento para hablar en frases cortas, reduce un poco el peso o descansa 20 segundos extra.',
    ].join('\n')
  }

  if (q.includes('dolor') || q.includes('molestia') || q.includes('agujetas') || q.includes('rodilla') || q.includes('espalda') || q.includes('lumbar') || q.includes('hombro')) {
    return [
      'Diferencia importante para entrenar seguro:',
      '• Fatiga muscular ("quemazón suave" en el músculo trabajado) es normal y desaparece al descansar.',
      '• Pinchazo agudo, ardor o presión dentro de la articulación NO es normal.',
      'Si sientes molestia articular hoy, pulsa el botón naranja "Siento molestia" durante el ejercicio: la app lo cambiará al instante por una alternativa amigable con tu articulación.',
    ].join('\n')
  }

  if (q.includes('subir') || q.includes('peso') || q.includes('progres') || q.includes('carga')) {
    return [
      `En VitalGym aplicamos progresión conservadora pensada para cuidar tendones y articulaciones a los ${profile.age} años:`,
      '1. Primero completa cómodamente todas las repeticiones con técnica lenta (2–3 s al bajar).',
      '2. Cuando marques "Fácil" o "Justo" en 2 sesiones seguidas sin molestias, la app te sugerirá subir +1 repetición o el mínimo salto de peso (+1 a +2 kg).',
      `Tu ritmo ideal hoy: ${plan.targetRpeLabel}.`,
    ].join('\n')
  }

  if (q.includes('diabet') || q.includes('azúcar') || q.includes('azucar') || q.includes('glucosa') || q.includes('comer')) {
    return [
      'Consejos prácticos de seguridad metabólica:',
      '• Evita entrenar en ayunas largas si tomas medicación hipoglucemiante.',
      '• Lleva agua y algo de carbohidrato rápido (ej. un caramelo o jugo pequeño) por si notas temblor o mareo.',
      '• Combinar fuerza suave con la caminata o bicicleta final ayuda muchísimo a mejorar la sensibilidad a la insulina durante las siguientes 24 horas.',
    ].join('\n')
  }

  if (q.includes('descans') || q.includes('días') || q.includes('dias') || q.includes('seman')) {
    return [
      `Tu plan actual está organizado en ${plan.splitLabel} con sesiones de ~${profile.sessionMinutes} minutos.`,
      'Entre sesiones de fuerza conviene dejar al menos 1 día intermedio de recuperación o hacer solo una caminata tranquila.',
      'El músculo y los tendones se fortalecen mientras descansas y duermes bien, no solo durante la hora del gimnasio.',
    ].join('\n')
  }

  const adaptationsPreview = plan.adaptationsApplied.slice(0, 2).map((a) => `• ${a}`).join('\n')
  return [
    `Hola ${profile.name} (Modo Coach Offline Activo):`,
    'Tu rutina actual ya protege tu perfil automáticamente:',
    adaptationsPreview,
    '',
    'Puedes preguntarme sobre: respiración y presión arterial, dolor vs fatiga muscular, cuándo subir peso, diabetes o días de descanso. (También puedes conectar una clave gratuita de Gemini en Perfil si deseas respuestas abiertas con IA).',
  ].join('\n')
}
