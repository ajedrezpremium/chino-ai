# -*- coding: utf-8 -*-
"""Fase 3 · Backfill de fuentes (2ª pasada, conservadora).

Solo patrones con alta precisión: dominios pelados en el texto
('rccelta.es/...') y créditos explícitos ('vía X', 'datos de X',
'información de X', '— X' al final). Sin coincidencia clara, no toca.
"""
import io, re, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
import psycopg2

env = open(r"C:\Users\param\Documents\CHIÑO AI AGENT\.env.txt", encoding='utf-8', errors='ignore').read()
dbpass = re.search(r"CHESSAGENCY_SUPABASE_DB_PASSWORD\s*=\s*(\S+)", env).group(1).strip().strip('"').strip("'")
conn = psycopg2.connect(host="db.kxfokjtfzdznvfykumxy.supabase.co", port=5432, dbname="postgres", user="postgres", password=dbpass, connect_timeout=20)
cur = conn.cursor()
cur.execute("select count(*) from public.knowledge_facts where verified and source_name is not null")
before_name = cur.fetchone()[0]
cur.execute("select count(*) from public.knowledge_facts where verified and source_url is not null")
before_url = cur.fetchone()[0]
print(f"antes: {before_name} con nombre, {before_url} con URL")

cur.execute("select id, fact_text, source_name, source_url from public.knowledge_facts where verified and (source_name is null or source_url is null)")
rows = cur.fetchall()

DOMAIN_RE = re.compile(r"\b((?:www\.)?[a-z0-9-]+\.(?:es|com|gal)(?:/[A-Za-z0-9\-._~:/?#\[\]@!$&'()*+,;=%]*)?)", re.I)
CREDIT_RE = re.compile(r"(?:v[ií]a|datos de|informaci[oó]n de|info de)\s+([A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚáéíóúñü.\-]*(?:\s+(?:de|do|da|del|di|the)\s+[\wÁÉÍÓÚáéíóúñü.\-]+)?(?:\s+[A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚáéíóúñü.\-]*)?)")
TAIL_RE = re.compile(r"[\u2014\u2013-]\s*([A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚáéíóúñü.\-]*(?:\s+[A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚáéíóúñü.\-]*){0,3})\s*\.?\s*$")

updated = 0
samples = []
for fid, text, sname, surl in rows:
    t = text or ""
    new_name, new_url = sname, surl
    if not new_url:
        m = DOMAIN_RE.search(t)
        if m:
            dom = m.group(1).rstrip(".,;:")
            new_url = "https://" + dom.lstrip("www.") if dom.startswith("www.") else "https://" + dom
            # normalize: https://www.x -> https://x
            new_url = new_url.replace("https://www.", "https://")
    if not new_name:
        m = CREDIT_RE.search(t)
        if m:
            new_name = m.group(1).strip().strip(".:")
        if not new_name:
            m = TAIL_RE.search(t.strip())
            if m:
                new_name = m.group(1).strip()
        if not new_name and new_url:
            host = re.sub(r"^https?://", "", new_url).split("/")[0]
            new_name = host
    if new_name or new_url:
        cur.execute("""update public.knowledge_facts
                       set source_name=coalesce(source_name,%s), source_url=coalesce(source_url,%s)
                       where id=%s""", (new_name, new_url, fid))
        updated += 1
        if len(samples) < 8:
            samples.append((new_name, new_url, t[:90]))
conn.commit()

cur.execute("select count(*) from public.knowledge_facts where verified and source_name is not null")
after_name = cur.fetchone()[0]
cur.execute("select count(*) from public.knowledge_facts where verified and source_url is not null")
after_url = cur.fetchone()[0]
print(f"actualizadas {updated} filas")
print(f"después: {after_name} con nombre (+{after_name-before_name}), {after_url} con URL (+{after_url-before_url})")
print("muestras:")
for n, u, t in samples:
    print(f"  [{n}] {u} :: {t}")
cur.execute("""select source_name, count(*) from public.knowledge_facts
               where verified and source_name is not null group by source_name order by 2 desc limit 10""")
print("fuentes principales:", cur.fetchall())
conn.close()
