# -*- coding: utf-8 -*-
"""Fase 3 · DDL perfil del celtista (idempotente) en user_profiles."""
import io, re, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
import psycopg2

env = open(r"C:\Users\param\Documents\CHIÑO AI AGENT\.env.txt", encoding='utf-8', errors='ignore').read()
dbpass = re.search(r"CHESSAGENCY_SUPABASE_DB_PASSWORD\s*=\s*(\S+)", env).group(1).strip().strip('"').strip("'")
conn = psycopg2.connect(host="db.kxfokjtfzdznvfykumxy.supabase.co", port=5432, dbname="postgres", user="postgres", password=dbpass, connect_timeout=20)
cur = conn.cursor()
stmts = [
    "alter table public.user_profiles add column if not exists es_abonado boolean not null default false",
    "alter table public.user_profiles add column if not exists abonado_desde integer",
    "alter table public.user_profiles add column if not exists pena text",
    "alter table public.user_profiles add column if not exists localidad text",
    "alter table public.user_profiles add column if not exists sigue_femenino boolean not null default false",
    "alter table public.user_profiles add column if not exists sigue_b boolean not null default false",
]
for s in stmts:
    cur.execute(s)
    print("OK:", " ".join(s.split())[:70])
conn.commit()
cur.execute("""select column_name from information_schema.columns where table_name='user_profiles'
               and column_name in ('es_abonado','abonado_desde','pena','localidad','sigue_femenino','sigue_b') order by column_name""")
print("columnas perfil presentes:", [r[0] for r in cur.fetchall()])
conn.close()
print("DDL Fase 3 aplicada")
