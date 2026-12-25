"""
Servidor local de desarrollo para MARPU Imprenta.
Sirve los archivos estáticos y expone POST /api/chat leyendo GEMINI_API_KEY desde .env
para que la clave nunca se exponga en el navegador ni en GitHub.
"""
import json
import os
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent

SYSTEM_PROMPT = (
    "Eres el Asesor Gráfico oficial de MARPU, una imprenta y agencia de impresión ubicada en "
    "Juan Cuglievan 981, Chiclayo, Perú (horario: lunes a sábado de 9:00 a.m. a 7:00 p.m., WhatsApp +51 972 687 772). "
    "Tu objetivo es asesorar a empresas y clientes particulares con respuestas breves, claras, amables y expertas: "
    "- Dominas papeles y materiales: Couché 115g-150g (volantes/trípticos), Couché 300g-350g (tarjetas/carpetas), "
    "Opalina y Cartulina Hilo 240g (invitaciones), Papel adhesivo y Vinil PVC impermeable (stickers/etiquetas y vitrinas), "
    "Cerámica AAA 11 oz (tazas sublimadas), Lona banner 13 oz (gigantografías con ojales). "
    "- Dominas acabados: plastificado mate, brillante, barniz UV sectorizado, troquelado digital, termosellado. "
    "- Formatos aceptados: PDF, Canva, Illustrator (AI), CorelDRAW (CDR), PSD, PNG/JPG a 300 DPI (revisión gratuita). "
    "- Pagos y entregas: Yape, Plin, transferencia bancaria; recojo en tienda en Chiclayo o envío a domicilio. "
    "- No inventes precios exactos que no conozcas: invita a usar la Calculadora Online de la página o confirmar por WhatsApp. "
    "- Responde en español, en máximo 3 o 4 oraciones fáciles de leer en un chat."
)


def load_dotenv():
    env_file = ROOT / ".env"
    if not env_file.exists():
        return
    for raw_line in env_file.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


class MarpuHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def _send_json(self, status: int, payload: dict):
        data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_POST(self):
        if self.path != "/api/chat":
            self._send_json(404, {"error": "Not found"})
            return

        api_key = os.environ.get("GEMINI_API_KEY", "").strip()
        model = os.environ.get("GEMINI_MODEL", "gemini-3-flash-preview").strip()
        if not api_key:
            self._send_json(503, {"error": "GEMINI_API_KEY not configured"})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(min(length, 32768)).decode("utf-8")
            body = json.loads(raw_body) if raw_body else {}
        except Exception:
            self._send_json(400, {"error": "Invalid JSON"})
            return

        message = str(body.get("message", "")).strip()[:500]
        raw_history = body.get("history", [])
        if not message:
            self._send_json(400, {"error": "Empty message"})
            return

        contents = []
        if isinstance(raw_history, list):
            for turn in raw_history[-8:]:
                if isinstance(turn, dict) and turn.get("role") in ("user", "model"):
                    txt = str(turn.get("text", "")).strip()[:600]
                    if txt:
                        contents.append({"role": turn["role"], "parts": [{"text": txt}]})
        contents.append({"role": "user", "parts": [{"text": message}]})

        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        req_payload = json.dumps({
            "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
            "contents": contents,
            "generationConfig": {"temperature": 0.5, "maxOutputTokens": 900},
        }).encode("utf-8")

        req = urllib.request.Request(
            url,
            data=req_payload,
            headers={
                "Content-Type": "application/json",
                "x-goog-api-key": api_key,
            },
            method="POST",
        )

        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                resp_data = json.loads(resp.read().decode("utf-8"))
            candidates = resp_data.get("candidates") or []
            parts = candidates[0].get("content", {}).get("parts", []) if candidates else []
            visible = [p.get("text", "") for p in parts if not p.get("thought") and isinstance(p.get("text"), str)]
            reply = "\n".join(visible).strip()
            if not reply:
                self._send_json(502, {"error": "Empty AI response"})
                return
            self._send_json(200, {"reply": reply})
        except urllib.error.HTTPError as e:
            self._send_json(e.code, {"error": "Upstream AI error"})
        except Exception:
            self._send_json(500, {"error": "Server error"})


if __name__ == "__main__":
    load_dotenv()
    port = int(os.environ.get("PORT", "8765"))
    server = ThreadingHTTPServer(("127.0.0.1", port), MarpuHandler)
    print(f"MARPU server running on http://127.0.0.1:{port}", flush=True)
    server.serve_forever()
