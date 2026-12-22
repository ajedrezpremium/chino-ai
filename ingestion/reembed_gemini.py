# -*- coding: utf-8 -*-
"""Chiño AI · Re-embeddear knowledge_facts con Gemini (free tier).

Necesario al cambiar de proveedor de embeddings: la consulta y los hechos deben
vivir en el mismo espacio vectorial (gemini-embedding-001, 1536 dims).

- Idempotente y reanudable: solo procesa filas sin `embedding_model` = MODEL
  (la función match_knowledge también filtra por ese modelo).
- Lotes pequeños con pausa (free tier: RPM/TPM). Reintentos con backoff ante
  429 y errores de red (URLError/DNS/timeout).
- Guarda cada vector + embedding_model por REST con la service key de .env.txt.

Uso: python ingestion/reembed_gemini.py [--limit N] [--dry-run]
"""
import io, json, os, re, socket, sys, time, urllib.request, urllib.error
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SB = os.environ.get("SUPABASE_URL", "https://kxfokjtfzdznvfykumxy.supabase.co")
MODEL = "gemini-embedding-001"
DIMS = 1536
BATCH = 5      # textos por batchEmbedContents
SLEEP = 8      # segundos entre lotes
RETRIES = 5    # reintentos por lote ante 429 / red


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
GEMINI = grab_env("GEMINI_API_KEY")
if not SERVICE or not GEMINI:
    raise SystemExit("Falta SUPABASE service key o GEMINI_API_KEY en .env.txt")


def sb(path, method="GET", data=None, extra=None):
    headers = {"apikey": SERVICE, "Authorization": f"Bearer {SERVICE}", "Content-Type": "application/json", **(extra or {})}
    req = urllib.request.Request(SB + "/rest/v1/" + path, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=120) as r:
        body = r.read().decode('utf-8', 'replace')
        return r.status, (json.loads(body) if body.strip() else None)


def embed_batch(texts):
    payload = {
        "requests": [
            {"model": f"models/{MODEL}", "content": {"parts": [{"text": t[:8000]}]}, "outputDimensionality": DIMS}
            for t in texts
        ]
    }
    req = urllib.request.Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:batchEmbedContents",
        data=json.dumps(payload).encode('utf-8'),
        headers={"Content-Type": "application/json", "x-goog-api-key": GEMINI},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=180) as r:
        data = json.loads(r.read().decode('utf-8'))
    return [e.get("values", []) for e in data.get("embeddings", [])]


def pending_rows(limit=None):
    rows, offset = [], 0
    while True:
        _, batch = sb(f"knowledge_facts?select=id,fact_text,embedding_model&order=id.asc&limit=1000&offset={offset}")
        if not batch:
            break
        rows += [r for r in batch if r.get("embedding_model") != MODEL]
        if limit and len(rows) >= limit:
            return rows[:limit]
        if len(batch) < 1000:
            break
        offset += 1000
    return rows


def main():
    dry = '--dry-run' in sys.argv
    limit = int(sys.argv[sys.argv.index('--limit') + 1]) if '--limit' in sys.argv else None
    rows = pending_rows(limit)
    print(f"hechos pendientes ({MODEL}): {len(rows)}{' (dry-run)' if dry else ''}", flush=True)
    if dry or not rows:
        return
    done, failed = 0, 0
    for i in range(0, len(rows), BATCH):
        chunk = rows[i:i + BATCH]
        vectors, delay = None, 30
        for attempt in range(RETRIES + 1):
            try:
                vectors = embed_batch([r['fact_text'] for r in chunk])
                break
            except urllib.error.HTTPError as e:
                code = e.code
                detail = e.read().decode('utf-8', 'replace')[:300]
                print(f"  batch {i}: HTTP {code} (intento {attempt + 1}) {detail if code != 429 else ''}".strip(), flush=True)
                if code == 429 and attempt < RETRIES:
                    time.sleep(delay)
                    delay *= 2
                    continue
                break
            except (urllib.error.URLError, socket.timeout, TimeoutError, ConnectionError, OSError) as e:
                print(f"  batch {i}: red ({e}) intento {attempt + 1}", flush=True)
                if attempt < RETRIES:
                    time.sleep(min(delay, 60))
                    delay *= 2
                    continue
                break
        if vectors is None:
            failed += len(chunk)
            time.sleep(SLEEP)
            continue
        for row, vec in zip(chunk, vectors):
            if not vec:
                failed += 1
                continue
            try:
                sb(f"knowledge_facts?id=eq.{row['id']}", "PATCH",
                   json.dumps({"embedding": vec, "embedding_model": MODEL}).encode('utf-8'),
                   {"Prefer": "return=minimal"})
                done += 1
            except Exception as e:
                failed += 1
                print(f"  patch id {row['id']}: {e}", flush=True)
        print(f"  ...{done}/{len(rows)} (fallidos {failed})", flush=True)
        time.sleep(SLEEP)
    rest = pending_rows()
    print(f"FIN · re-embedded {done} · fallidos {failed} · quedan {len(rest)}", flush=True)


if __name__ == "__main__":
    main()
