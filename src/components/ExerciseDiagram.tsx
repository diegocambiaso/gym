import type { DiagramKey } from '../types/domain.ts'

interface ExerciseDiagramProps {
  diagramKey: DiagramKey
  title: string
  muscles: string[]
}

const DIAGRAM_CAPTIONS: Record<DiagramKey, string> = {
  mobility_spine: 'Columna neutra y movimiento suave sin forzar',
  shoulder_mobility: 'Hombros relajados y lejos de las orejas',
  squat_support: 'Cadera atrás y apoyo firme sobre toda la planta',
  leg_press: 'Espalda pegada al respaldo, rodillas alineadas',
  hip_hinge_bridge: 'Impulso desde glúteos, espalda baja neutra',
  standing_hip: 'Tronco erguido con apoyo estable de seguridad',
  chest_press: 'Codos a ~45° del cuerpo y empuje controlado',
  incline_pushup: 'Cuerpo alineado de cabeza a talones sin hundir cintura',
  seated_row: 'Pecho estable, junta omóplatos al tirar hacia atrás',
  lat_pulldown: 'Agarre neutro hacia el pecho, espalda larga',
  shoulder_scaption: 'Brazos en diagonal V suave bajo la línea del hombro',
  arm_neutral: 'Codos pegados al costado, muñecas firmes y neutras',
  pallof_core: 'Abdomen firme evitando que el torso gire',
  single_leg_balance: 'Mirada fija al frente y silla cerca para apoyo',
  walking_march: 'Paso erguido, braceo suave y pisada sin impacto',
  cardio_walk_bike: 'Ritmo continuo cómodo que permite hablar',
  breathing_stretch: 'Inhala suave 4s y exhala lento 6s relajando hombros',
}

export function ExerciseDiagram({ diagramKey, title, muscles }: ExerciseDiagramProps) {
  return (
    <div className="diagram-frame" role="img" aria-label={`Diagrama postural: ${title}`}>
      <svg viewBox="0 0 280 156" fill="none" xmlns="http://www.w3.org/2000/svg">
        {/* Floor baseline */}
        <line
          x1="18"
          y1="140"
          x2="262"
          y2="140"
          stroke="var(--border-strong)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        {renderScene(diagramKey)}
      </svg>
      <div
        style={{
          fontSize: '0.84rem',
          color: 'var(--text-secondary)',
          textAlign: 'center',
          fontWeight: 600,
        }}
      >
        {DIAGRAM_CAPTIONS[diagramKey]} • <span style={{ color: 'var(--accent-primary)' }}>{muscles[0]}</span>
      </div>
    </div>
  )
}

function renderScene(key: DiagramKey) {
  const ink = 'var(--text-primary)'
  const muted = 'var(--text-muted)'
  const accent = 'var(--accent-primary)'
  const cue = 'var(--caution-color)'
  const softFill = 'var(--accent-primary-tint)'

  switch (key) {
    case 'squat_support':
      return (
        <>
          {/* Chair */}
          <path d="M56 88H102V140M62 88V48M96 96V140" stroke={muted} strokeWidth="4" strokeLinecap="round" />
          {/* Person sitting back toward chair */}
          <circle cx="158" cy="36" r="12" fill={softFill} stroke={ink} strokeWidth="3.5" />
          <path d="M153 48L130 90L166 96L172 138" stroke={ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M148 58L182 70" stroke={ink} strokeWidth="4" strokeLinecap="round" />
          {/* Active quads/glutes highlight */}
          <circle cx="132" cy="90" r="9" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="2.5" />
          {/* Direction arrow */}
          <path d="M116 64C106 72 104 82 108 92" stroke={cue} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 4" />
          <path d="M103 88L108 94L114 88" stroke={cue} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )

    case 'leg_press':
      return (
        <>
          {/* Backrest and sled */}
          <path d="M50 66L86 116H138" stroke={muted} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M188 46L218 86" stroke={muted} strokeWidth="6" strokeLinecap="round" />
          <line x1="120" y1="116" x2="210" y2="80" stroke={muted} strokeWidth="3" strokeDasharray="4 4" />
          {/* Person */}
          <circle cx="64" cy="54" r="11" fill={softFill} stroke={ink} strokeWidth="3.5" />
          <path d="M71 66L94 106L142 78L196 64" stroke={ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          {/* Active leg highlight */}
          <circle cx="142" cy="78" r="9" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="2.5" />
          {/* Push arrow */}
          <path d="M168 46L196 36" stroke={cue} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M190 33L198 36L193 43" stroke={cue} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )

    case 'hip_hinge_bridge':
      return (
        <>
          {/* Mat */}
          <rect x="44" y="132" width="192" height="6" rx="3" fill={muted} fillOpacity="0.4" />
          {/* Person in glute bridge */}
          <circle cx="72" cy="116" r="11" fill={softFill} stroke={ink} strokeWidth="3.5" />
          <path d="M84 120L148 86L192 94L204 132" stroke={ink} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M98 114L114 132" stroke={ink} strokeWidth="4" strokeLinecap="round" />
          {/* Active glutes */}
          <circle cx="148" cy="86" r="10" fill={accent} fillOpacity="0.3" stroke={accent} strokeWidth="2.5" />
          {/* Upward arrow */}
          <path d="M148 70V48" stroke={cue} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M142 54L148 47L154 54" stroke={cue} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )

    case 'standing_hip':
      return (
        <>
          {/* Support chair */}
          <path d="M84 64V138M84 96H110V138" stroke={muted} strokeWidth="4" strokeLinecap="round" />
          {/* Standing person */}
          <circle cx="148" cy="34" r="12" fill={softFill} stroke={ink} strokeWidth="3.5" />
          <path d="M148 46V90L144 138" stroke={ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          {/* Hand holding chair */}
          <path d="M148 58L114 66H88" stroke={ink} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          {/* Moving leg */}
          <path d="M148 90L186 122" stroke={accent} strokeWidth="5" strokeLinecap="round" />
          <circle cx="148" cy="90" r="9" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="2.5" />
          <path d="M174 96C184 102 190 108 194 116" stroke={cue} strokeWidth="2.5" strokeLinecap="round" />
        </>
      )

    case 'chest_press':
      return (
        <>
          {/* Machine seat and backrest */}
          <path d="M88 46V110H132M106 110V140" stroke={muted} strokeWidth="4.5" strokeLinecap="round" />
          {/* Person */}
          <circle cx="104" cy="40" r="11" fill={softFill} stroke={ink} strokeWidth="3.5" />
          <path d="M102 52V104H142L146 138" stroke={ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          {/* Pressing arm */}
          <path d="M104 64H162" stroke={accent} strokeWidth="5" strokeLinecap="round" />
          <rect x="160" y="50" width="7" height="28" rx="3.5" fill={ink} />
          <circle cx="114" cy="64" r="9" fill={accent} fillOpacity="0.26" stroke={accent} strokeWidth="2.5" />
          {/* Forward arrow */}
          <path d="M174 64H202" stroke={cue} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M196 58L203 64L196 70" stroke={cue} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )

    case 'incline_pushup':
      return (
        <>
          {/* Wall */}
          <line x1="202" y1="24" x2="202" y2="140" stroke={muted} strokeWidth="5" strokeLinecap="round" />
          {/* Person angled against wall */}
          <circle cx="152" cy="44" r="11" fill={softFill} stroke={ink} strokeWidth="3.5" />
          <path d="M148 56L116 138" stroke={ink} strokeWidth="5.5" strokeLinecap="round" />
          <path d="M146 66L198 66" stroke={accent} strokeWidth="5" strokeLinecap="round" />
          <circle cx="146" cy="66" r="8" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="2.5" />
          {/* Back and forth cues */}
          <path d="M164 46L186 46" stroke={cue} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M180 41L187 46L180 51" stroke={cue} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )

    case 'seated_row':
      return (
        <>
          {/* Machine chest pad + seat */}
          <path d="M84 106H126M104 106V140M148 56L142 96" stroke={muted} strokeWidth="4.5" strokeLinecap="round" />
          {/* Person */}
          <circle cx="116" cy="42" r="11" fill={softFill} stroke={ink} strokeWidth="3.5" />
          <path d="M116 54L112 102H144L148 138" stroke={ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          {/* Pulling arm */}
          <path d="M166 64L124 72L98 66" stroke={accent} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="114" cy="62" r="9" fill={accent} fillOpacity="0.26" stroke={accent} strokeWidth="2.5" />
          {/* Pull arrow */}
          <path d="M150 42H124" stroke={cue} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M130 37L123 42L130 47" stroke={cue} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )

    case 'lat_pulldown':
      return (
        <>
          {/* Pulley bar overhead */}
          <line x1="140" y1="16" x2="140" y2="38" stroke={muted} strokeWidth="3" />
          <line x1="112" y1="38" x2="168" y2="38" stroke={ink} strokeWidth="5" strokeLinecap="round" />
          {/* Seat */}
          <path d="M114 104H166M140 104V140" stroke={muted} strokeWidth="4.5" strokeLinecap="round" />
          {/* Person */}
          <circle cx="140" cy="56" r="11" fill={softFill} stroke={ink} strokeWidth="3.5" />
          <path d="M140 68V102H166L170 138" stroke={ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M140 74L118 40M140 74L162 40" stroke={accent} strokeWidth="4.5" strokeLinecap="round" />
          {/* Down arrow */}
          <path d="M188 42V72" stroke={cue} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M183 66L188 73L193 66" stroke={cue} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )

    case 'shoulder_scaption':
      return (
        <>
          {/* Standing / seated figure front view */}
          <circle cx="140" cy="34" r="12" fill={softFill} stroke={ink} strokeWidth="3.5" />
          <path d="M140 46V94M126 138L134 94H146L154 138" stroke={ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          {/* Arms in 30° scaption below shoulder line */}
          <path d="M132 56L92 70M148 56L188 70" stroke={accent} strokeWidth="5" strokeLinecap="round" />
          <circle cx="90" cy="70" r="5" fill={ink} />
          <circle cx="190" cy="70" r="5" fill={ink} />
          <line x1="80" y1="54" x2="200" y2="54" stroke={muted} strokeWidth="2" strokeDasharray="4 4" />
          <path d="M90 86L90 74M190 86L190 74" stroke={cue} strokeWidth="2.5" strokeLinecap="round" />
        </>
      )

    case 'arm_neutral':
      return (
        <>
          <circle cx="132" cy="34" r="12" fill={softFill} stroke={ink} strokeWidth="3.5" />
          <path d="M132 46V96L128 138M132 96L144 138" stroke={ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          {/* Upper arm glued to torso, forearm moving */}
          <path d="M134 56V84L168 68" stroke={accent} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="170" cy="67" r="6" fill={ink} />
          <circle cx="134" cy="84" r="7" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="2" />
          <path d="M174 88C180 78 180 68 174 58" stroke={cue} strokeWidth="2.5" strokeLinecap="round" />
        </>
      )

    case 'pallof_core':
      return (
        <>
          {/* Anchor band on left */}
          <circle cx="52" cy="68" r="6" fill={muted} />
          <line x1="56" y1="68" x2="156" y2="68" stroke={cue} strokeWidth="3" strokeDasharray="5 3" />
          {/* Person facing front, pressing forward */}
          <circle cx="140" cy="36" r="12" fill={softFill} stroke={ink} strokeWidth="3.5" />
          <path d="M140 48V94L126 138M140 94L154 138" stroke={ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="128" y="64" width="24" height="24" rx="6" fill={accent} fillOpacity="0.26" stroke={accent} strokeWidth="2.5" />
          <path d="M132 62L156 68L132 72" stroke={ink} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )

    case 'single_leg_balance':
      return (
        <>
          {/* Support chair */}
          <path d="M84 62V138M84 96H108V138" stroke={muted} strokeWidth="4" strokeLinecap="round" />
          {/* Person balancing */}
          <circle cx="148" cy="32" r="12" fill={softFill} stroke={ink} strokeWidth="3.5" />
          <path d="M148 44V92L146 138" stroke={ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M148 92L172 104L170 122" stroke={accent} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M146 56L114 64H88" stroke={ink} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="146" cy="136" r="7" fill={accent} fillOpacity="0.28" stroke={accent} strokeWidth="2" />
        </>
      )

    case 'mobility_spine':
      return (
        <>
          {/* Chair back support */}
          <path d="M186 70V138M166 98H186" stroke={muted} strokeWidth="4.5" strokeLinecap="round" />
          {/* Person leaning gently */}
          <circle cx="144" cy="52" r="11" fill={softFill} stroke={ink} strokeWidth="3.5" />
          <path d="M138 62C122 68 112 78 108 92L108 138" stroke={accent} strokeWidth="5" strokeLinecap="round" />
          <path d="M138 66L184 72" stroke={ink} strokeWidth="4.5" strokeLinecap="round" />
          <path d="M116 54C124 46 136 46 144 52" stroke={cue} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 3" />
        </>
      )

    case 'shoulder_mobility':
      return (
        <>
          <circle cx="140" cy="34" r="12" fill={softFill} stroke={ink} strokeWidth="3.5" />
          <path d="M140 46V96L128 138M140 96L152 138" stroke={ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M140 58L94 58M140 58L186 58" stroke={accent} strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="122" cy="58" r="12" stroke={cue} strokeWidth="2.2" strokeDasharray="4 3" />
          <circle cx="158" cy="58" r="12" stroke={cue} strokeWidth="2.2" strokeDasharray="4 3" />
        </>
      )

    case 'walking_march':
      return (
        <>
          {/* Standing marching / walking figure */}
          <circle cx="140" cy="30" r="12" fill={softFill} stroke={ink} strokeWidth="3.5" />
          <path d="M140 42V88" stroke={ink} strokeWidth="5" strokeLinecap="round" />
          {/* Gentle arm swing */}
          <path d="M140 52L116 68M140 52L166 64" stroke={ink} strokeWidth="4.5" strokeLinecap="round" />
          {/* Marching legs (one knee raised smoothly, no impact) */}
          <path d="M140 88L128 138" stroke={ink} strokeWidth="5" strokeLinecap="round" />
          <path d="M140 88L164 100L164 122" stroke={accent} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="164" cy="100" r="8" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="2" />
          {/* Gentle upward knee arrow + pulse */}
          <path d="M180 112V94" stroke={cue} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M175 100L180 93L185 100" stroke={cue} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M46 56H60L66 42L74 70L82 50L88 56H100" stroke={accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )

    case 'cardio_walk_bike':
      return (
        <>
          {/* Stationary bike / walking path silhouette */}
          <circle cx="102" cy="112" r="22" stroke={muted} strokeWidth="4" />
          <path d="M102 112L134 74L168 112M134 74L126 54M168 112L180 58H166" stroke={muted} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          {/* Rider */}
          <circle cx="140" cy="32" r="11" fill={softFill} stroke={ink} strokeWidth="3.5" />
          <path d="M138 44L126 76L144 106L134 124" stroke={ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M138 52L172 60" stroke={ink} strokeWidth="4" strokeLinecap="round" />
          {/* Heart rhythm pulse */}
          <path d="M40 54H54L60 40L68 68L76 48L82 54H94" stroke={accent} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )

    case 'breathing_stretch':
    default:
      return (
        <>
          {/* Seated calm figure */}
          <path d="M112 104H168M140 104V140M116 54V104" stroke={muted} strokeWidth="4.5" strokeLinecap="round" />
          <circle cx="140" cy="40" r="12" fill={softFill} stroke={ink} strokeWidth="3.5" />
          <path d="M140 52V102H164L166 138" stroke={ink} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M140 66L154 84L138 84" stroke={accent} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
          {/* Calm breath waves */}
          <path d="M174 34C184 38 184 48 174 52" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M186 28C198 34 198 52 186 58" stroke={accent} strokeWidth="2.5" strokeOpacity="0.65" strokeLinecap="round" />
        </>
      )
  }
}
