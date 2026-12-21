# -*- coding: utf-8 -*-
"""Chiño AI · Sincronizador canónico del RC Celta (Fase 2).

Fuente: ESPN (API pública sin clave) — calendarios/resultados por competición,
clasificación de LaLiga y roster actual. Reemplaza las filas generadas por
seed_matches.mjs en las competiciones sincronizadas (match_history.source:
'seed' = fabricado pre-Fase2 · 'ESPN' = real).

Uso local:   python ingestion/sync_celta.py
Uso CI:      variables SUPABASE_DB_PASSWORD (+ opcional SUPABASE_PROJECT_REF
             o DATABASE_URL completa). Ver .github/workflows/sync-celta.yml
"""
import io, json, os, re, sys, time, urllib.request, urllib.error
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
import psycopg2

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def grab_env(name):
    if os.environ.get(name):
        return os.environ[name]
    local = os.path.join(ROOT, ".env.txt")  # solo conveniencia local; en CI manda el entorno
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
    # Nome legado no .env local (a clave real do proxecto Celta vive aí).
    pw = grab_env("SUPABASE_DB_PASSWORD") or grab_env("CHESSAGENCY_SUPABASE_DB_PASSWORD")
    if not pw:
        raise SystemExit("Falta SUPABASE_DB_PASSWORD (o DATABASE_URL)")
    # A conexión directa db.<ref>.supabase.co é só IPv6 e falla nos runners de GitHub.
    # Por defecto úsase o pooler (IPv4), modo sesión (porto 5432).
    host = os.environ.get("SUPABASE_POOLER_HOST", "aws-1-eu-west-2.pooler.supabase.com")
    return psycopg2.connect(host=host, port=5432, dbname="postgres", user=f"postgres.{ref}", password=pw, connect_timeout=20)

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36"}
CELTA_ESPN_ID = "85"

def fetch_json(url, retries=2):
    last = None
    for i in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read().decode('utf-8'))
        except Exception as e:
            last = e
            time.sleep(2 * (i + 1))
    raise last

def season_label(year):
    return f"{year}-{str(year + 1)[-2:]}"

LEAGUES = [("esp.1", "La Liga"), ("uefa.europa", "UEFA Europa League"), ("esp.copa_del_rey", "Copa del Rey")]

def sync_league(cur, slug, comp_label, years):
    total = 0
    for year in years:
        url = f"https://site.api.espn.com/apis/site/v2/sports/soccer/{slug}/teams/{CELTA_ESPN_ID}/schedule?season={year}"
        try:
            data = fetch_json(url)
        except Exception as e:
            print(f"  [{comp_label} {year}] sin datos ({e})")
            continue
        events = data.get("events", [])
        if not events:
            print(f"  [{comp_label} {year}] 0 eventos, se omite")
            continue
        events = sorted(events, key=lambda e: e.get("date", ""))
        label = season_label(year)
        rows = []
        for i, ev in enumerate(events):
            comp = (ev.get("competitions") or [{}])[0]
            competitors = comp.get("competitors", [])
            celta = next((c for c in competitors if str((c.get("team") or {}).get("id")) == CELTA_ESPN_ID), None)
            opp = next((c for c in competitors if c is not celta), None)
            if not celta or not opp:
                continue
            home = celta.get("homeAway") == "home"
            st = (comp.get("status") or {}).get("type") or {}
            completed = bool(st.get("completed"))
            def score(c):
                v = ((c.get("score") or {}).get("value"))
                return int(v) if v is not None else None
            hs, as_ = score(celta if home else opp), score(opp if home else celta)
            result = f"{hs}-{as_}" if (completed and hs is not None and as_ is not None) else None
            notes = comp.get("notes") or []
            headline = notes[0].get("headline") if notes else None
            round_label = headline or (f"Jornada {i + 1}" if comp_label == "La Liga" else comp_label)
            venue = ((comp.get("venue") or {}).get("fullName")) or ("Balaídos" if home else None)
            rows.append((
                label, (ev.get("date") or "")[:10], comp_label,
                (opp.get("team") or {}).get("displayName"), home, result,
                json.dumps([]), comp.get("attendance") and str(comp["attendance"]),
                round_label, None, json.dumps({"goals": []}), headline, venue, "ESPN",
            ))
        cur.execute("delete from public.match_history where season=%s and competition=%s", (label, comp_label))
        deleted = cur.rowcount
        for r in rows:
            cur.execute("""insert into public.match_history
                (season, date, competition, opponent, home, result, scorers, attendance, round, video_url, details, summary, venue, source)
                values (%s,%s,%s,%s,%s,%s,%s::jsonb,%s,%s,%s,%s::jsonb,%s,%s,%s)""", r)
        print(f"  [{comp_label} {label}] borradas {deleted} filas previas, insertadas {len(rows)} reales")
        total += len(rows)
    return total

def zone_for(pos):
    if 1 <= pos <= 5: return "champions"
    if pos == 6: return "europa"
    if pos == 7: return "conference"
    if pos >= 18: return "relegation"
    return None

def sync_standings(cur, years):
    total = 0
    for year in years:
        url = f"https://site.api.espn.com/apis/v2/sports/soccer/esp.1/standings?season={year}"
        data = fetch_json(url)
        entries = []
        if data.get("children"):
            entries = ((data["children"][0].get("standings") or {}).get("entries") or [])
        elif data.get("standings"):
            entries = data["standings"].get("entries") or []
        if not entries:
            print(f"  [standings {year}] sin entradas")
            continue
        label = season_label(year)
        rows = []
        for ent in entries:
            stats = {s.get("name"): s.get("value") for s in ent.get("stats", [])}
            team = (ent.get("team") or {}).get("displayName")
            if team == "Celta Vigo":
                team = "RC Celta"
            pos = int(stats.get("rank") or 0) or None
            rows.append((label, pos, team,
                         int(stats.get("gamesPlayed") or 0), int(stats.get("wins") or 0),
                         int(stats.get("ties") or 0), int(stats.get("losses") or 0),
                         int(stats.get("goalsFor") or 0), int(stats.get("goalsAgainst") or 0),
                         int(stats.get("goalDifferential") or 0), int(stats.get("points") or 0),
                         zone_for(pos or 99)))
        rows = [r for r in rows if r[1] and r[2]]
        cur.execute("delete from public.liga_standings where season=%s", (label,))
        for r in rows:
            cur.execute("""insert into public.liga_standings
                (season,pos,team,played,won,drawn,lost,gf,ga,gd,points,zone)
                values (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)
                on conflict (season,team) do update set pos=excluded.pos, played=excluded.played,
                won=excluded.won, drawn=excluded.drawn, lost=excluded.lost, gf=excluded.gf,
                ga=excluded.ga, gd=excluded.gd, points=excluded.points, zone=excluded.zone,
                updated_at=now()""", r)
        celta = next((r for r in rows if r[2] == "RC Celta"), None)
        print(f"  [standings {label}] {len(rows)} equipos | Celta pos={celta[1] if celta else '?'} pts={celta[10] if celta else '?'}")
        total += len(rows)
    return total

POS_MAP = [
    (("goalkeeper", "keeper"), "Portero"),
    (("defender", "back", "full-back"), "Defensa"),
    (("forward", "striker", "winger"), "Delantero"),
    (("midfielder", "midfield"), "Centrocampista"),
]

def map_position(p):
    if not p:
        return "Centrocampista"
    low = p.lower()
    for keys, out in POS_MAP:
        if any(k in low for k in keys):
            return out
    return p if p in ("Portero", "Defensa", "Centrocampista", "Delantero", "Entrenador") else "Centrocampista"

def sync_roster(cur):
    data = fetch_json(f"https://site.api.espn.com/apis/site/v2/sports/soccer/esp.1/teams/{CELTA_ESPN_ID}/roster")
    athletes = data.get("athletes") or []
    cur.execute("update public.players set current_squad=false where current_squad=true")
    n_new = 0
    for a in athletes:
        full = a.get("displayName")
        if not full:
            continue
        parts = full.split()
        first = parts[0]
        last = " ".join(parts[1:]) if len(parts) > 1 else ""
        pos = map_position(((a.get("position") or {}).get("displayName")) or ((a.get("position") or {}).get("abbreviation")))
        dob = (a.get("dateOfBirth") or "")[:10] or None
        nat = a.get("citizenship") or None
        cur.execute("select id from public.players where full_name=%s", (full,))
        row = cur.fetchone()
        if row:
            cur.execute("""update public.players set first_name=%s, last_name=%s, birth_date=%s,
                           position=%s, nationality=coalesce(%s, nationality), current_squad=true where id=%s""",
                        (first, last, dob, pos, nat, row[0]))
        else:
            cur.execute("""insert into public.players
                (first_name,last_name,birth_date,nationality,position,total_matches,total_goals,total_assists,is_legend,current_squad)
                values (%s,%s,%s,%s,%s,0,0,0,false,true)""", (first, last, dob, nat, pos))
            n_new += 1
    print(f"  [roster] {len(athletes)} atletas ESPN ({n_new} nuevos en players)")
    return len(athletes)

OFERTAS = [
    ("tour", "Tour Abanca Balaídos", "15€ adultos · 9€ niños · entrada flexible 8€ · tarifas especiales abonados. Punto de encuentro: Área Celtista, puertas 14-15, 10 min antes.", 15, "15€ adultos", "https://bstadium.es", None, None),
    ("museo", "Museo do Celta", "4€ · acceso por puertas 14-15 de Marcador (Área Celtista) · L-V 10:00-14:00 y 16:00-19:00 · duración 45-60 min.", 4, "4€", "https://rccelta.es/el-club/historia", None, None),
    ("abono", "Abonos 2026/27", "Desde 54€ (peques, Gol Baixo/Marcador Alto) hasta 773€ (adulto Tribuna Alta Central). Descuentos: Sub30 40%, Sub25 55%, Sub15 70%, mayores de 65 35%. Verificar ventana de renovación vigente en rccelta.es.", 54, "desde 54€", "https://rccelta.es", "2026-07-01", "2027-06-30"),
    ("tienda", "Tienda oficial RC Celta", "Camisetas, ropa oficial y regalos celestes en la tienda oficial.", None, "tienda oficial", "https://shop.rccelta.es", None, None),
    ("entradas", "Entradas RC Celta", "Venta oficial de entradas para partidos en Balaídos y a domicilio.", None, "venta oficial", "https://rccelta.es/entradas", None, None),
]

def sync_ofertas(cur):
    for tipo, titulo, desc, precio, ptxt, url, desde, hasta in OFERTAS:
        cur.execute("""insert into public.ofertas_celta (tipo,titulo,descripcion,precio_desde,precio_texto,url,vigente_desde,vigente_hasta)
                       values (%s,%s,%s,%s,%s,%s,%s,%s)
                       on conflict (titulo) do update set descripcion=excluded.descripcion,
                       precio_desde=excluded.precio_desde, precio_texto=excluded.precio_texto,
                       url=excluded.url, vigente_desde=excluded.vigente_desde, vigente_hasta=excluded.vigente_hasta""",
                    (tipo, titulo, desc, precio, ptxt, url, desde, hasta))
    print(f"  [ofertas] {len(OFERTAS)} ofertas canónicas actualizadas")

def sync_fixtures(cur, days=21):
    """Próximos partidos: el schedule de ESPN solo trae jugados en plena
    temporada; el scoreboard por fechas sí incluye los futuros."""
    import datetime as _dt
    today = _dt.date.today()
    found = 0
    for slug, comp_label in LEAGUES:
        for off in range(days):
            d = today + _dt.timedelta(days=off)
            url = f"https://site.api.espn.com/apis/site/v2/sports/soccer/{slug}/scoreboard?dates={d.strftime('%Y%m%d')}"
            try:
                data = fetch_json(url, retries=1)
            except Exception:
                continue
            for ev in data.get("events", []):
                comp = (ev.get("competitions") or [{}])[0]
                competitors = comp.get("competitors", [])
                celta = next((c for c in competitors if str((c.get("team") or {}).get("id")) == CELTA_ESPN_ID), None)
                if not celta:
                    continue
                opp = next((c for c in competitors if c is not celta), None)
                if not opp:
                    continue
                home = celta.get("homeAway") == "home"
                st = (comp.get("status") or {}).get("type") or {}
                if st.get("completed"):
                    continue  # los jugados ya vienen del schedule
                result = None  # fixture: sin jugado; el marcador del scoreboard es placeholder
                notes = comp.get("notes") or []
                headline = notes[0].get("headline") if notes else None
                date_str = (ev.get("date") or "")[:10]
                opponent = (opp.get("team") or {}).get("displayName")
                year = (ev.get("season") or {}).get("year")
                label = season_label(year) if year else season_label(d.year if d.month >= 7 else d.year - 1)
                venue = ((comp.get("venue") or {}).get("fullName")) or ("Balaídos" if home else None)
                cur.execute("delete from public.match_history where date=%s and opponent=%s and competition=%s and source='ESPN'",
                            (date_str, opponent, comp_label))
                cur.execute("""insert into public.match_history
                    (season, date, competition, opponent, home, result, scorers, attendance, round, video_url, details, summary, venue, source)
                    values (%s,%s,%s,%s,%s,%s,%s::jsonb,%s,%s,%s,%s::jsonb,%s,%s,%s)""",
                    (label, date_str, comp_label, opponent, home, result, json.dumps([]), None,
                     headline or comp_label, None, json.dumps({"goals": []}), headline, venue, "ESPN"))
                print(f"  [fixture] {date_str} {comp_label}: {'Celta vs ' if home else ''}{opponent}{' vs Celta' if not home else ''}")
                found += 1
    print(f"  [fixtures] {found} próximos partidos encontrados en {days} días")
    return found

def main():
    conn = db_conn()
    cur = conn.cursor()
    print("== Partidos (ESPN) ==")
    total = 0
    for slug, label in LEAGUES:
        total += sync_league(cur, slug, label, [2025, 2026])
    conn.commit()
    print("== Próximos partidos (scoreboard) ==")
    sync_fixtures(cur, days=21)
    conn.commit()
    print("== Clasificación LaLiga ==")
    sync_standings(cur, [2025, 2026])
    conn.commit()
    print("== Plantilla actual ==")
    sync_roster(cur)
    conn.commit()
    print("== Ofertas verificadas ==")
    sync_ofertas(cur)
    conn.commit()
    # Resumen final
    cur.execute("select source, count(*) from public.match_history group by source order by source")
    print("match_history por fuente:", cur.fetchall())
    cur.execute("select season, count(*) from public.liga_standings group by season order by season")
    print("liga_standings:", cur.fetchall())
    cur.execute("select count(*) from public.players where current_squad=true")
    print("players en plantilla actual:", cur.fetchone()[0])
    conn.close()
    print(f"SYNC OK · {total} partidos reales sincronizados")

if __name__ == "__main__":
    main()
