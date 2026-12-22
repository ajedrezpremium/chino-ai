# -*- coding: utf-8 -*-
"""Chiño AI · Re-embeddear TODOS los knowledge_facts con Gemini (free tier).

Necesario al cambiar de proveedor de embeddings: la consulta y los hechos deben
vivir en el mesmo espazo vectorial (gemini-embedding-001, 1536 dims).

- Batches de 50 vía batchEmbedContents (límite RPM del free tier).
- Garda cada vector por REST coa service key de .env.txt.
Uso: python ingestion/reembed_gemini.py [--limit N] [--dry-run]
"""
import io, json, os, re, sys, time, urllib.request, urllib.error
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SB = os.environ.get("SUPABASE_URL", "https://kxfokjtfzdznvfykumxy.supabase.co")
MODEL = "gemini-embedding-001"
DIMS = 1536
BATCH = 50
SLEEP = 6  # segundos entre batches (100 RPM en free tier)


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


def main():
    dry = '--dry-run' in sys.argv
    limit = int(sys.argv[sys.argv.index('--limit') + 1]) if '--limit' in sys.argv else None
    rows, offset = [], 0
    while True:
        _, batch = sb(f"knowledge_facts?select=id,fact_text&order=id.asc&limit=1000&offset={offset}")
        if not batch:
            break
        rows += batch
        if limit and len(rows) >= limit:
            rows = rows[:limit]
            break
        if len(batch) < 1000:
            break
        offset += 1000
    print(f"hechos a re-embeddear: {len(rows)}{' (dry-run)' if dry else ''}")
    if dry:
        return
    done = 0
    for i in range(0, len(rows), BATCH):
        chunk = rows[i:i + BATCH]
        try:
            vectors = embed_batch([r['fact_text'] for r in chunk])
        except urllib.error.HTTPError as e:
            print(f"  batch {i}: HTTP {e.code} {e.read().decode()[:160]}")
            time.sleep(20)
            continue
        for row, vec in zip(chunk, vectors):
            if not vec:
                continue
            sb(f"knowledge_facts?id=eq.{row['id']}", "PATCH",
               json.dumps({"embedding": vec}).encode('utf-8'), {"Prefer": "return=minimal"})
            done += 1
        print(f"  ...{done}/{len(rows)}")
        time.sleep(SLEEP)
    _, check = sb("knowledge_facts?select=id&embedding=not.is.null&limit=1", "HEAD", None, {"Prefer": "count=exact"})
    print(f"FIN · re-embedded {done}")


if __name__ == "__main__":
    main()
