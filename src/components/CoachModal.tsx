import { Bot, Send, Sparkles, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { askVitalCoach } from '../services/aiCoach.ts'
import type { CoachMessage, GeneratedRoutinePlan, UserProfile } from '../types/domain.ts'

interface CoachModalProps {
  profile: UserProfile
  plan: GeneratedRoutinePlan
  onClose: () => void
}

const QUICK_QUESTIONS = [
  '¿Cómo debo respirar para cuidar mi presión arterial?',
  '¿Cuándo sé que puedo subir el peso sin lesionarme?',
  '¿Cómo diferenciar fatiga muscular de dolor articular?',
  '¿Qué precauciones debo tener si tengo diabetes o rigidez?',
]

export function CoachModal({ profile, plan, onClose }: CoachModalProps) {
  const [messages, setMessages] = useState<CoachMessage[]>(() => [
    {
      id: 'welcome',
      role: 'assistant',
      content: `Hola ${profile.name}. Soy tu Coach de VitalGym. Conozco tu edad (${profile.age} años), tu rutina actual y las zonas que estamos cuidando. ¿Qué duda tienes hoy?`,
      createdAt: new Date().toISOString(),
      source: 'local-engine',
    },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [showQuickChips, setShowQuickChips] = useState(true)
  const chatEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  const sendQuestion = async (q: string) => {
    const trimmed = q.trim()
    if (!trimmed || loading) return

    setShowQuickChips(false)
    const userMsg: CoachMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
      source: 'local-engine',
    }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setLoading(true)

    try {
      const reply = await askVitalCoach(trimmed, profile, plan)
      const botMsg: CoachMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: reply.answer,
        createdAt: new Date().toISOString(),
        source: reply.source,
      }
      setMessages((prev) => [...prev, botMsg])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="coach-modal-title">
      <div className="modal-panel stack-md">
        <div className="row-between">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Bot size={22} color="var(--accent-primary)" />
            <h2 id="coach-modal-title">Coach VitalGym</h2>
          </div>
          <button
            id="btn-close-coach"
            type="button"
            className="icon-pill-btn"
            aria-label="Cerrar asistente"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        {showQuickChips ? (
          <div className="row-wrap">
            {QUICK_QUESTIONS.map((q, idx) => (
              <button
                key={idx}
                id={`btn-coach-quick-${idx}`}
                type="button"
                className="chip"
                onClick={() => void sendQuestion(q)}
                disabled={loading}
              >
                <Sparkles size={14} />
                {q}
              </button>
            ))}
          </div>
        ) : (
          <div>
            <button
              id="btn-coach-show-suggestions"
              type="button"
              className="btn btn-ghost btn-compact"
              onClick={() => setShowQuickChips(true)}
            >
              <Sparkles size={15} />
              Ver preguntas sugeridas
            </button>
          </div>
        )}

        <div
          className="stack-sm"
          style={{
            maxHeight: '46dvh',
            overflowY: 'auto',
            padding: '0.25rem 0',
          }}
        >
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={msg.role === 'user' ? 'chat-bubble-user' : 'chat-bubble-assistant'}
            >
              <div>{msg.content}</div>
              {msg.role === 'assistant' && (
                <div
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--text-muted)',
                    marginTop: '0.35rem',
                  }}
                >
                  {msg.source === 'gemini' ? 'Asistente Gemini IA' : 'Guía Fisiológica Offline'}
                </div>
              )}
            </div>
          ))}
          {loading && (
            <div className="chat-bubble-assistant">Analizando tu perfil seguro...</div>
          )}
          <div ref={chatEndRef} />
        </div>

        <form
          className="row-between"
          onSubmit={(e) => {
            e.preventDefault()
            void sendQuestion(input)
          }}
        >
          <input
            id="input-coach-question"
            type="text"
            className="input"
            placeholder="Escribe tu pregunta sobre la rutina..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            style={{ flex: 1 }}
          />
          <button
            id="btn-coach-send"
            type="submit"
            className="btn btn-primary"
            disabled={!input.trim() || loading}
            aria-label="Enviar pregunta"
          >
            <Send size={18} />
          </button>
        </form>
      </div>
    </div>
  )
}
