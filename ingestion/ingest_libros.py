# -*- coding: utf-8 -*-
"""Chiño AI · Ingesta de libros/documentos de la raíz del proyecto a knowledge_facts.

- PDFs con pypdf (página a página, para citar "p.N"), TXT en UTF-8.
- Limpia, trocea (~1000 chars, solape 150, respetando párrafos) y filtra basura.
- Inserta por REST con la service key (.env.txt), con prefijo de fuente:
    "[Libro: Título · p.12] texto…"
- Idempotente: salta los trozos que ya existen (mismo prefijo + texto).
- Los hechos se insertan SIN embedding: ejecutar después
    python ingestion/embed_facts.py
  cuando haya créditos en OpenRouter (hoy /api/embeddings devuelve 402).

Uso:
  python ingestion/ingest_libros.py --dry-run
  python ingestion/ingest_libros.py
  python ingestion/ingest_libros.py --limit 20 --only "Anécdotas del Celta"
"""
import io, json, os, re, sys, urllib.parse, urllib.request
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SB = os.environ.get("SUPABASE_URL", "https://kxfokjtfzdznvfykumxy.supabase.co")

# (fichero, título para citas, categoría, tipo)
SOURCES = [
    ("las-100-mejores-historias-del-futbol.pdf", "Las 100 mejores historias del fútbol", "historia", "pdf"),
    # pdf_anecdotas.txt se excluye: es una extracción duplicada del libro anterior (0 menciones al Celta).
    ("O DESAFIO CELESTE.txt", "O Desafío Celeste", "general", "txt"),
    ("libro preguntas o desafio celeste.txt", "Libro de preguntas · Desafío Celeste", "general", "txt"),
]

CHUNK = 1000
OVERLAP = 150
MIN_LEN = 120


def grab_env(name):
    if os.environ.get(name):
        return os.environ[name]
    local = os.path.join(ROOT, ".env.txt")
    if os.path.exists(local):
        m = re.search(rf"{name}\s*=\s*(\S+)", open(local, encoding='utf-8', errors='ignore').read())
        if m:
            return m.group(1).strip().strip('"').strip("'")
    return None


SERVICE = grab_env("SUPABASE_SERVICE_ROLE_KEY") or grab_env("SUPABASE_SECRET_APY_KEY")
if not SERVICE:
    raise SystemExit("Falta SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_APY_KEY en .env.txt")


def sb(path, method="GET", data=None, extra=None):
    headers = {"apikey": SERVICE, "Authorization": f"Bearer {SERVICE}", "Content-Type": "application/json", **(extra or {})}
    req = urllib.request.Request(SB + "/rest/v1/" + path, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=120) as r:
        body = r.read().decode('utf-8', 'replace')
        return r.status, (json.loads(body) if body.strip() else None)


def read_pdf(path):
    from pypdf import PdfReader
    pages = []
    for i, pg in enumerate(PdfReader(path).pages, 1):
        t = (pg.extract_text() or '').strip()
        if t:
            pages.append((i, t))
    return pages


def read_txt(path):
    return [(1, open(path, encoding='utf-8', errors='replace').read())]


STOP_ONE = {'a', 'y', 'o', 'u', 'e', 'al', 'la', 'el', 'lo', 'de', 'en'}


def clean(text):
    text = re.sub(r'---\s*PAGE\s*\d+\s*---', ' ', text, flags=re.I)
    text = text.replace('\u00ad', '').replace('\ufeff', ' ')
    # Ruido del text layer: "L os" -> "Los" (salvo que la 2ª parte sea una palabra funcional)
    def join(m):
        return m.group(1) + m.group(2) if m.group(2).lower() not in STOP_ONE else m.group(0)
    text = re.sub(r'\b([A-ZÁÉÍÓÚÑ]) (?=([a-záéíóúñ]{2,})\b)', join, text)
    text = re.sub(r'[ \t]+', ' ', text)
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()


BOILER = ('reservados todos los derechos', 'diseño de maqueta', 'maquetación', 'contenidos multiplataforma',
          'depósito legal', 'isbn', 'diseño y realización de cubierta')


def usable(chunk):
    if len(chunk) < MIN_LEN:
        return False
    low = chunk.lower()
    if any(b in low for b in BOILER):          # créditos legales / colofón
        return False
    if re.search(r'\.{6,}', chunk):            # índice con puntos guía
        return False
    if re.search(r'\d{25,}', chunk):           # números de página encadenados
        return False
    letters = sum(ch.isalpha() or ch.isspace() for ch in chunk)
    if letters / len(chunk) < 0.55:            # tablas, basura OCR
        return False
    if len(re.findall(r'\d', chunk)) / len(chunk) > 0.35:
        return False
    return True


def chunks_of(text):
    paras = [p.strip() for p in re.split(r'\n\s*\n', text) if p.strip()]
    buf = ''
    for p in paras:
        if len(buf) + len(p) + 2 <= CHUNK:
            buf = (buf + '\n\n' + p).strip()
            continue
        if buf:
            yield buf
        while len(p) > CHUNK:
            yield p[:CHUNK]
            p = p[CHUNK - OVERLAP:]
        buf = (buf[-OVERLAP:] + '\n\n' + p).strip() if buf and OVERLAP else p
    if buf:
        yield buf


def existing_texts(title):
    prefix = f"[Libro: {title}"
    rows, offset = [], 0
    while True:
        _, data = sb(f"knowledge_facts?select=fact_text&fact_text=like.{urllib.parse.quote(prefix + '%')}&limit=1000&offset={offset}")
        if not data:
            break
        rows += data
        if len(data) < 1000:
            break
        offset += 1000
    return {r['fact_text'] for r in rows}


def main():
    dry = '--dry-run' in sys.argv
    limit = int(sys.argv[sys.argv.index('--limit') + 1]) if '--limit' in sys.argv else None
    only = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
    total_new = 0
    global_seen = set()  # evita duplicar texto entre libros distintos
    for fname, title, category, kind in SOURCES:
        if only and only.lower() not in title.lower():
            continue
        path = os.path.join(ROOT, fname)
        if not os.path.exists(path):
            print(f"· {title}: ficheiro non atopado, sáltase")
            continue
        pages = read_pdf(path) if kind == 'pdf' else read_txt(path)
        have = set() if dry else existing_texts(title)
        batch, added, dup = [], 0, 0
        for page, raw in pages:
            for ch in chunks_of(clean(raw)):
                if not usable(ch):
                    continue
                tag = f"[Libro: {title} · p.{page}] " if len(pages) > 1 else f"[Libro: {title}] "
                fact = tag + ch
                nk = re.sub(r'\W+', ' ', fact[:160].lower())
                if nk in global_seen or fact in have:
                    dup += 1
                    continue
                global_seen.add(nk)
                batch.append({"fact_text": fact, "category": category, "verified": True})
                added += 1
                if len(batch) >= 50 and not dry:
                    sb("knowledge_facts", "POST", json.dumps(batch).encode(), {"Prefer": "return=minimal"})
                    batch = []
                if limit and added >= limit:
                    break
            if limit and added >= limit:
                break
        if batch and not dry:
            sb("knowledge_facts", "POST", json.dumps(batch).encode(), {"Prefer": "return=minimal"})
        total_new += added
        print(f"· {title}: {len(pages)} páxinas · novos {added} · duplicados {dup}{' (dry-run)' if dry else ''}")
    print(f"TOTAL novos: {total_new}")
    if not dry and total_new:
        print("Lembra: sen créditos OpenRouter os feitos quedan sen embedding →")
        print("  python ingestion/embed_facts.py   (cando /api/embeddings responda)")


if __name__ == "__main__":
    main()
