# -*- coding: utf-8 -*-
"""Sonda read-only de la BD de producción: tablas relevantes, columnas y conteos."""
import io, re, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
import psycopg2

env = open(r"C:\Users\param\Documents\CHIÑO AI AGENT\.env.txt", encoding='utf-8', errors='ignore').read()
dbpass = re.search(r"CHESSAGENCY_SUPABASE_DB_PASSWORD\s*=\s*(\S+)", env).group(1).strip().strip('"').strip("'")
conn = psycopg2.connect(host="db.kxfokjtfzdznvfykumxy.supabase.co", port=5432, dbname="postgres", user="postgres", password=dbpass, connect_timeout=20)
cur = conn.cursor()

cur.execute("""select table_name from information_schema.tables
               where table_schema='public' order by table_name""")
tables = [r[0] for r in cur.fetchall()]
print("TABLAS public:", ", ".join(tables))

for t in ("match_history", "liga_standings", "ofertas_celta", "promo_codes"):
    if t not in tables:
        print(f"\n[{t}] NO existe")
        continue
    cur.execute("""select column_name, data_type from information_schema.columns
                   where table_schema='public' and table_name=%s order by ordinal_position""", (t,))
    print(f"\n[{t}] columnas:", ", ".join(f"{c}:{d}" for c, d in cur.fetchall()))
    cur.execute(f"select count(*) from public.{t}")
    print(f"[{t}] filas: {cur.fetchone()[0]}")

if "match_history" in tables:
    cur.execute("""select season, competition, count(*), count(result)
                   from public.match_history group by season, competition order by season desc limit 20""")
    print("\nmatch_history por temporada/competición:")
    for r in cur.fetchall():
        print("  ", r)
    cur.execute("select date, season, competition, opponent, home, result from public.match_history order by date desc limit 5")
    print("últimos partidos:")
    for r in cur.fetchall():
        print("  ", r)

cur.execute("""select category, fact_text, source_name, source_url from public.knowledge_facts
               where verified and (fact_text ilike '%bstadium%' or fact_text ilike '%54 €%' or fact_text ilike '%54€%')
               limit 8""")
print("\nhechos abono/tour con fuente:")
for cat, ft, sn, su in cur.fetchall():
    print(f"  [{cat}] ({sn}) {ft[:140]} -> {su}")
conn.close()
