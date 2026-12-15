# -*- coding: utf-8 -*-
"""Chiño AI · Archivo histórico real (Fase 3).

Sustituye las filas generadas por seed_matches.mjs (source='seed') de las
temporadas 1998-99, 2000-01 y 2016-17 por resultados reales de
football-data.co.uk (SP1). Borra las 38 filas fabricadas de 1923-24
(Campeonato de Galicia: no hay fuente estructurada fiable; la UI conserva
el partido inaugural de ejemplo). Añade la oferta canónica del suplemento
de Europa League desde los hechos verificados.

Uso: python ingestion/sync_historico.py   (idempotente)
"""
import csv, io as _io, io, os, re, sys, urllib.request
from datetime import datetime
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
import psycopg2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def grab_env(name):
    if os.environ.get(name):
        return os.environ[name]
    local = os.path.join(ROOT, ".env.txt")
    if os.path.exists(local):
        m = re.search(rf"{name}\s*=\s*(\S+)", open(local, encoding='utf-8', errors='ignore').read())
        if m:
            return m.group(1).strip().strip('"').strip("'")
    return None

def db_conn():
    url = os.environ.get("DATABASE_URL")
    if url:
        return psycopg2.connect(url, connect_timeout=20)
    ref = os.environ.get("SUPABASE_PROJECT_REF", "kxfokjtfzdznvfykumxy")
    pw = grab_env("SUPABASE_DB_PASSWORD") or grab_env("CHESSAGENCY_SUPABASE_DB_PASSWORD")
    return psycopg2.connect(host=f"db.{ref}.supabase.co", port=5432, dbname="postgres", user="postgres", password=pw, connect_timeout=20)

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36"}
NAME_MAP = {
    "La Coruna": "Deportivo de La Coruña",
    "Ath Bilbao": "Athletic Club",
    "Ath Madrid": "Atlético Madrid",
    "Betis": "Real Betis",
    "La Coruna ": "Deportivo de La Coruña",
}

SEASONS = [("9899", "1998-99"), ("0001", "2000-01"), ("1617", "2016-17")]

def fetch_csv(path):
    req = urllib.request.Request(f"https://www.football-data.co.uk/mmz4281/{path}", headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read().decode('utf-8', 'replace')

def sync_season(cur, code, label):
    txt = fetch_csv(f"{code}/SP1.csv")
    reader = csv.DictReader(_io.StringIO(txt))
    rows = []
    for r in reader:
        home_t, away_t = (r.get("HomeTeam") or "").strip(), (r.get("AwayTeam") or "").strip()
        if "Celta" not in home_t and "Celta" not in away_t:
            continue
        is_home = home_t.lower().startswith("celta")
        opp = away_t if is_home else home_t
        opp = NAME_MAP.get(opp, opp)
        raw_date = (r.get("Date") or "").strip()
        try:
            d = datetime.strptime(raw_date, "%d/%m/%Y")
        except ValueError:
            d = datetime.strptime(raw_date, "%d/%m/%y")
        try:
            hg, ag = int(r.get("FTHG")), int(r.get("FTAG"))
            result = f"{hg}-{ag}"
        except (TypeError, ValueError):
            result = None
        att = (r.get("Attendance") or "").strip()
        rows.append((d.date().isoformat(), opp, is_home, result, att or None))
    rows.sort(key=lambda x: x[0])
    cur.execute("delete from public.match_history where season=%s and competition='La Liga'", (label,))
    deleted = cur.rowcount
    for i, (date_str, opp, is_home, result, att) in enumerate(rows, start=1):
        cur.execute("""insert into public.match_history
            (season,date,competition,opponent,home,result,scorers,attendance,round,video_url,details,summary,venue,source)
            values (%s,%s,'La Liga',%s,%s,%s,%s::jsonb,%s,%s,%s,%s::jsonb,%s,%s,%s)""",
            (label, date_str, opp, is_home, result, "[]", att, f"Jornada {i}", None,
             '{"goals": []}', None, "Balaídos" if is_home else None, "football-data"))
    first = rows[0] if rows else None
    print(f"[{label}] borradas {deleted} seed, insertados {len(rows)} reales" + (f" · primero: {first[0]} vs {first[1]} ({first[3]})" if first else ""))
    return len(rows)

def main():
    conn = db_conn()
    cur = conn.cursor()
    print("== Histórico La Liga (football-data) ==")
    total = 0
    for code, label in SEASONS:
        total += sync_season(cur, code, label)
    conn.commit()

    print("== Limpieza 1923-24 fabricada ==")
    cur.execute("delete from public.match_history where season='1923-24' and source='seed'")
    print(f"  borradas {cur.rowcount} filas seed de 1923-24 (sin fuente estructurada fiable)")
    conn.commit()

    print("== Oferta suplemento Europa League ==")
    cur.execute("""insert into public.ofertas_celta (tipo,titulo,descripcion,precio_desde,precio_texto,url,vigente_desde,vigente_hasta)
                   values (%s,%s,%s,%s,%s,%s,%s,%s)
                   on conflict (titulo) do update set descripcion=excluded.descripcion,
                   precio_desde=excluded.precio_desde, precio_texto=excluded.precio_texto, url=excluded.url""",
                ("abono", "Suplemento Europa League 2026/27",
                 "20% de la cuota base del abono (ej.: 155€ Tribuna Alta Central adulto, 71€ Gol Baixo). Incluye fase de grupos + eliminatorias en Balaídos. Pago con tarjeta del 3 al 10 de agosto; automático si domiciliado. Gestión: Portal do Celtista (abonados@celta.gal).",
                 None, "20% de la cuota", "https://rccelta.es", "2026-01-01", None))
    conn.commit()
    print("  suplemento upsert OK")

    cur.execute("select source, count(*) from public.match_history group by source order by source")
    print("match_history por fuente:", cur.fetchall())
    cur.execute("select season, count(*) from public.match_history where competition='La Liga' group by season order by season")
    print("La Liga por temporada:", cur.fetchall())
    conn.close()
    print(f"HISTÓRICO OK · {total} partidos reales de liga insertados")

if __name__ == "__main__":
    main()
