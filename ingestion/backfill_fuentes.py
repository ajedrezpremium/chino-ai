# -*- coding: utf-8 -*-
"""Fase 3 · Backfill de procedencia en knowledge_facts.

Muchos hechos verificados traen la fuente dentro del propio texto
(URL, 'Fonte: X', 'Fuente: X'). Se extrae a source_url/source_name sin
sobrescribir valores existentes. Conservador: sin fuente detectable, no toca.
"""
import io, re, sys
from urllib.parse import urlparse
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
cur.execute("select count(*) from public.knowledge_facts where verified")
total = cur.fetchone()[0]
print(f"antes: {before_name} con nombre, {before_url} con URL, de {total} verificados")

cur.execute("select id, fact_text, source_name, source_url from public.knowledge_facts where verified")
rows = cur.fetchall()

URL_RE = re.compile(r"https?://[^\s\)\]\"]+")
NAME_RE = re.compile(r"(?:Fonte|Fuente|Segons|Selon|According to)[:\s]+([^\.\n,;]{2,60})", re.I)

updated = 0
for fid, text, sname, surl in rows:
    if sname and surl:
        continue
    new_url = surl
    new_name = sname
    if not new_url:
        m = URL_RE.search(text or "")
        if m:
            new_url = m.group(0).rstrip(".,;:)\"'")
    if not new_name:
        m = NAME_RE.search(text or "")
        if m:
            cand = m.group(1).strip().strip('"').strip("'")
            # Señales de stop: frases largas en medio de una oración no son un nombre de fuente
            if cand and len(cand.split()) <= 6 and not any(w in cand.lower() for w in (" o c", " el c", " a liga")):
                new_name = cand
        if not new_name and new_url:
            new_name = urlparse(new_url).hostname.replace("www.", "") if urlparse(new_url).hostname else None
    if new_name or new_url:
        cur.execute("""update public.knowledge_facts
                       set source_name=coalesce(source_name,%s), source_url=coalesce(source_url,%s)
                       where id=%s""", (new_name, new_url, fid))
        updated += 1
conn.commit()

cur.execute("select count(*) from public.knowledge_facts where verified and source_name is not null")
after_name = cur.fetchone()[0]
cur.execute("select count(*) from public.knowledge_facts where verified and source_url is not null")
after_url = cur.fetchone()[0]
print(f"actualizadas {updated} filas")
print(f"después: {after_name} con nombre (+{after_name-before_name}), {after_url} con URL (+{after_url-before_url})")
cur.execute("""select source_name, count(*) from public.knowledge_facts
               where verified and source_name is not null group by source_name order by 2 desc limit 12""")
print("fuentes principales:", cur.fetchall())
conn.close()
