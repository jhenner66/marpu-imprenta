# MARPU Imprenta — Sitio Web Oficial y Cotizador Online

Sitio web corporativo y comercial para **MARPU Imprenta** (Juan Cuglievan 981, Chiclayo, Perú), diseñado para empresas y público general.

## Características principales

- **Catálogo filtrable por categorías:** Empresas, Eventos/Personal y Gran Formato con especificaciones reales de materiales y gramajes.
- **Calculadora de proyectos en tiempo real:** Cotización instantánea en soles (`S/`) por unidades, docenas, cientos, millares y cálculo dinámico por `m²` (`Ancho × Alto × Unidades`) para gigantografías y viniles, con descuento mayorista automático (`-10%`) y envío directo a WhatsApp.
- **Mapa interactivo de sede:** Ubicación exacta en el centro de Chiclayo con indicador en vivo de horario de atención (`America/Lima`).
- **Galería con Lightbox accesible** y navegación completa por teclado.
- **Asesor Gráfico IA seguro (Híbrido):** Conecta con Google Gemini mediante un proxy serverless (`/api/chat`) sin exponer la API key al público, e incluye respaldo experto local instantáneo.

---

## Cómo publicar la web con el Asesor IA activo para todo el público (Gratis en Vercel)

Nunca coloques tu `GEMINI_API_KEY` dentro de `Script.js`, ya que en el navegador sería pública y Google la bloquearía automáticamente. Para que cualquier visitante use la IA de forma segura:

1. Entra en [vercel.com](https://vercel.com/) e inicia sesión con tu cuenta de **GitHub**.
2. Haz clic en **Add New... → Project** e importa tu repositorio `jhenner66/marpu-imprenta`.
3. Antes de pulsar *Deploy*, abre la sección **Environment Variables** y agrega:
   - **Name:** `GEMINI_API_KEY`
   - **Value:** *(pega aquí tu API key privada de Google AI Studio)*
4. Haz clic en **Deploy**.
5. ¡Listo! Vercel publicará tu página web y activará automáticamente `api/chat.js` en `/api/chat`, manteniendo tu clave privada en el servidor mientras todo el público usa el Asesor Gráfico.

> **Nota si también usas GitHub Pages:** Si prefieres mantener el dominio `https://jhenner66.github.io/marpu-imprenta/`, despliega igualmente el proyecto en Vercel y cambia `AI_PROXY_URL` en `Script.js` por `https://tu-proyecto.vercel.app/api/chat` (el CORS para `jhenner66.github.io` ya viene habilitado en `api/chat.js`).

---

## Desarrollo y prueba local

1. Crea un archivo `.env` en la raíz (copiando `.env.example`) con tu `GEMINI_API_KEY` (este archivo está protegido en `.gitignore`).
2. Ejecuta:
   ```bash
   python dev_server.py
   ```
3. Abre `http://127.0.0.1:8765` en tu navegador.
