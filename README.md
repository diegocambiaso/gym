# VitalGym — Entrenamiento Seguro (+40 a +70 años)

Aplicación Web Progresiva (PWA) **minimalista, offline-first y costo $0**, diseñada para ayudar a adultos de **+40 a +70 años** a entrenar en el gimnasio o en casa de forma segura, progresiva y adaptada a su **edad, condición de salud y objetivos**.

---

## Características principales

- **Perfil Integral de Edad y Salud:**
  - Cuestionario preventivo **PAR-Q** con alertas de seguridad médica.
  - Adaptación automática por edad (`40–49`, `50–59`, `60–69`, `70+`): más calentamiento articular, descansos adecuados, equilibrio obligatorio desde los 60 años y esfuerzo controlado (sin llegar al fallo).
  - Protección activa por zona articular (**lumbar, rodillas, hombros, muñecas, cadera, cuello**) y condiciones médicas (**hipertensión, diabetes, sobrepeso, antecedente cardíaco controlado, osteoporosis/osteopenia, artritis**).
- **Motor Fisiológico Determinista (100% seguro y gratuito):**
  - Selecciona ejercicios compatibles con tu equipamiento (**Gimnasio completo**, **Gimnasio de edificio** o **En casa**), días por semana (**2 a 5**) y duración (**30, 45 o 60 min**).
- **Modo Entreno Minimalista y Accesible:**
  - Letra normal o **Grande (`A+`)**, tema **Claro cálido** u **Oscuro de alto contraste**, y botones táctiles amplios (`54 px+`).
  - Chequeo rápido de 10 segundos antes de entrenar (*energía, molestia nueva hoy, versión corta*).
  - Diagramas posturales SVG integrados que funcionan **sin internet**, cronómetro automático de descanso y botón inmediato **“Siento molestia”** para cambiar un ejercicio al instante.
- **Salud, Reporte Médico y Compartir:**
  - Seguimiento de constancia semanal, bienestar articular, fuerza segura, peso, presión arterial y glucosa.
  - **Informe imprimible / PDF** pensado para mostrar al médico o fisioterapeuta.
  - Código **QR offline** y enlace para invitar a familiares o amigos.

---

## Ejecución local

```bash
npm install
npm run dev
```

Para ejecutar las pruebas unitarias del motor fisiológico y validar la compilación de producción + Service Worker PWA:

```bash
npm run test
npm run build
```

---

## Despliegue y Nube en Capa Gratuita ($0)

La aplicación funciona desde el primer segundo **100% local en el dispositivo** usando IndexedDB (`Dexie.js`), sin costos ni cuentas obligatorias. Si deseas sincronizar entre dispositivos o habilitar cuentas en la nube sin pagar:

1. **Hosting gratuito ($0):** Despliega el directorio `dist/` en **Vercel Hobby** o **GitHub Pages** directamente desde este repositorio.
2. **Base de datos y autenticación gratuita ($0):**
   - Crea un proyecto gratuito en [Supabase](https://supabase.com) (Free Tier).
   - Abre el **SQL Editor** de Supabase, pega el contenido de [`supabase/schema.sql`](supabase/schema.sql) y presiona **Run**.
   - Copia tu `Project URL` y `Anon Key` en el archivo `.env` (basado en `.env.example`) o ingrésalos directamente dentro de la app en **Perfil → Configurar servidor**.
3. **Coach IA opcional ($0):**
   - Por defecto la app incluye un Coach fisiológico offline gratuito.
   - Si deseas respuestas abiertas con IA, puedes añadir una clave gratuita de **Google Gemini Flash** en `.env` (`VITE_GEMINI_API_KEY`) o en la pestaña **Perfil**.
