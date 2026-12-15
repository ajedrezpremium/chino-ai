# -*- coding: utf-8 -*-
"""Chiño AI · Backfill de embeddings para knowledge_facts (Fase 3+).

Genera el embedding de cada hecho verificado SIN embedding vía el endpoint
de producción POST /api/embeddings (la clave OpenRouter vive en servidor) y
lo guarda por REST (service key desde .env.txt o entorno).

Requisito previo: créditos en OpenRouter (sin ellos el endpoint devuelve 402
y este script aborta con el diagnóstico). Uso:
  python ingestion/embed_facts.py [--limit N]
"""
import io, json, os, re, sys, urllib.request, urllib.error
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SB = os.environ.get("SUPABASE_URL", "https://kxfokjtfzdznvfykumxy.supabase.co")
API = os.environ.get("CHINO_API_URL", "https://chinoaiagent.vercel.app")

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
    raise SystemExit("Falta SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_APY_KEY")

def sb_request(path, method="GET", data=None, extra=None):
    headers = {"apikey": SERVICE, "Authorization": f"Bearer {SERVICE}", "Content-Type": "application/json", **(extra or {})}
    req = urllib.request.Request(SB + "/rest/v1/" + path, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=90) as r:
        body = r.read().decode('utf-8', 'replace')
        return r.status, r.headers, (json.loads(body) if body.strip() else None)

def count_where(where):
    _, headers, _ = sb_request(f"knowledge_facts?select=id&{where}&limit=1", "HEAD", None, {"Prefer": "count=exact"})
    cr = headers.get("Content-Range", "*/0")
    return int(cr.split("/")[-1])

def embed(text):
    payload = json.dumps({"text": text}).encode('utf-8')
    req = urllib.request.Request(API + "/api/embeddings", data=payload, headers={"Content-Type": "application/json"}, method='POST')
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            j = json.loads(r.read().decode('utf-8'))
            return j.get("embedding")
    except urllib.error.HTTPError as e:
        body = e.read().decode('utf-8', 'replace')[:200]
        raise RuntimeError(f"HTTP {e.code}: {body}")

def main():
    limit = None
    if "--limit" in sys.argv:
        limit = int(sys.argv[sys.argv.index("--limit") + 1])
    total = count_where("verified=eq.true")
    done = count_where("verified=eq.true&embedding=not.is.null")
    print(f"hechos verificados: {total} · con embedding: {done} · pendientes: {total - done}")
    if total - done == 0:
        print("nada que hacer")
        return
    processed, cursor = 0, 0
    while True:
        batch = 200 if limit is None else min(200, limit - processed)
        if batch <= 0:
            break
        _, _, rows = sb_request(f"knowledge_facts?select=id,fact_text&verified=eq.true&embedding=is.null&id=gt.{cursor}&order=id.asc&limit={batch}")
        if not rows:
            break
        for row in rows:
            cursor = row["id"]
            try:
                emb = embed(row["fact_text"])
            except RuntimeError as e:
                msg = str(e)
                if "402" in msg:
                    print(f"\nABORTADO: embeddings 402 (sin créditos en OpenRouter). Recarga en https://openrouter.ai/settings/credits y relanza.")
                    print(f"procesados en esta corrida: {processed}")
                    raise SystemExit(2)
                print(f"  id {row['id']}: error {msg[:120]}")
                continue
            if not emb:
                print(f"  id {row['id']}: respuesta sin embedding")
                continue
            sb_request(f"knowledge_facts?id=eq.{row['id']}", "PATCH", json.dumps({"embedding": emb}).encode('utf-8'), {"Prefer": "return=minimal"})
            processed += 1
            if processed % 50 == 0:
                print(f"  ...{processed} embeddings guardados")
        if len(rows) < batch:
            break
    done2 = count_where("verified=eq.true&embedding=not.is.null")
    print(f"FIN · procesados {processed} · con embedding ahora: {done2}/{total}")

if __name__ == "__main__":
    main()
