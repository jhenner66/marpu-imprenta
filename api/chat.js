// Serverless Function (compatible con Vercel) para proteger GEMINI_API_KEY en servidor
const SYSTEM_PROMPT = `Eres el Asesor Gráfico oficial de MARPU, una imprenta y agencia de impresión ubicada en Juan Cuglievan 981, Chiclayo, Perú (horario: lunes a sábado de 9:00 a.m. a 7:00 p.m., WhatsApp +51 972 687 772).
Tu objetivo es asesorar a empresas y clientes particulares con respuestas breves, claras, amables y expertas:
- Dominas papeles y materiales: Couché 115g-150g (volantes/trípticos), Couché 300g-350g (tarjetas/carpetas), Opalina y Cartulina Hilo 240g (invitaciones), Papel adhesivo y Vinil PVC impermeable (stickers/etiquetas y vitrinas), Cerámica AAA 11 oz (tazas sublimadas), Lona banner 13 oz (gigantografías con ojales).
- Dominas acabados: plastificado mate, brillante, barniz UV sectorizado, troquelado digital, termosellado.
- Formatos aceptados: PDF, Canva, Illustrator (AI), CorelDRAW (CDR), PSD, PNG/JPG a 300 DPI (revisión de archivo gratuita).
- Pagos y entregas: Yape, Plin, transferencia bancaria; recojo en tienda en Chiclayo o envío a domicilio.
- No inventes precios exactos que no conozcas: invita a usar la Calculadora Online de la página o confirmar por WhatsApp.
- Responde en español, en máximo 3 o 4 oraciones fáciles de leer en un chat.`;

const ALLOWED_ORIGINS = [
    'https://marpu.me',
    'https://www.marpu.me',
    'https://jhenner66.github.io',
    'http://127.0.0.1:8765',
    'http://localhost:8765'
];

module.exports = async function handler(req, res) {
    const origin = req.headers.origin || '';
    const extraOrigin = process.env.ALLOWED_ORIGIN || '';
    if (origin && (ALLOWED_ORIGINS.includes(origin) || origin === extraOrigin || origin.endsWith('.vercel.app'))) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
    }
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        return res.status(204).end();
    }

    if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST, OPTIONS');
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    const model = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';

    if (!apiKey) {
        return res.status(503).json({ error: 'GEMINI_API_KEY not configured on server' });
    }

    try {
        const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
        const message = typeof body.message === 'string' ? body.message.trim().slice(0, 500) : '';
        const rawHistory = Array.isArray(body.history) ? body.history.slice(-8) : [];

        if (!message) {
            return res.status(400).json({ error: 'Empty message' });
        }

        const contents = [];
        for (const turn of rawHistory) {
            if (
                turn &&
                (turn.role === 'user' || turn.role === 'model') &&
                typeof turn.text === 'string' &&
                turn.text.trim()
            ) {
                contents.push({
                    role: turn.role,
                    parts: [{ text: turn.text.trim().slice(0, 600) }]
                });
            }
        }
        contents.push({ role: 'user', parts: [{ text: message }] });

        const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-goog-api-key': apiKey
                },
                body: JSON.stringify({
                    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
                    contents,
                    generationConfig: {
                        temperature: 0.5,
                        maxOutputTokens: 900
                    }
                })
            }
        );

        if (!response.ok) {
            return res.status(response.status).json({ error: 'Upstream AI service unavailable' });
        }

        const data = await response.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const visibleParts = parts.filter((p) => !p.thought && typeof p.text === 'string');
        const reply = visibleParts.map((p) => p.text).join('\n').trim();

        if (!reply) {
            return res.status(502).json({ error: 'Empty AI response' });
        }

        return res.status(200).json({ reply });
    } catch {
        return res.status(500).json({ error: 'Internal server error' });
    }
};
