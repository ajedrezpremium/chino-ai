# -*- coding: utf-8 -*-
import io, re, sys
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
import psycopg2
env = open(r"C:\Users\param\Documents\CHIÑO AI AGENT\.env.txt", encoding='utf-8', errors='ignore').read()
dbpass = re.search(r"CHESSAGENCY_SUPABASE_DB_PASSWORD\s*=\s*(\S+)", env).group(1).strip().strip('"').strip("'")
conn = psycopg2.connect(host="db.kxfokjtfzdznvfykumxy.supabase.co", port=5432, dbname="postgres", user="postgres", password=dbpass, connect_timeout=20)
cur = conn.cursor()
cur.execute("""select fact_text, source_name, source_url from public.knowledge_facts
               where verified and fact_text ilike '%suplemento%' limit 10""")
for ft, sn, su in cur.fetchall():
    print(f"[suplemento] ({sn}) {ft[:260]}")
cur.execute("""select fact_text from public.knowledge_facts
               where verified and (fact_text ilike '%renovac%' and fact_text ilike '%abono%') limit 6""")
for (ft,) in cur.fetchall():
    print(f"[renovacion] {ft[:220]}")
conn.close()
