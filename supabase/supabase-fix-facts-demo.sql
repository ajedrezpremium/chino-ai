-- ============================================================
-- Chiño AI · Corrección de hechos verificados antes de la demo (22-dic)
-- Ejecutar en Supabase → SQL Editor, y después el backfill de embeddings
-- (script de backfill pendiente) para las filas modificadas.
-- Idempotente: se puede ejecutar varias veces sin duplicar nada.
-- ============================================================

-- ------------------------------------------------------------
-- 1) MOURIÑO: la presidencia de Marián empieza en DECEMBRO 2023
--    (Carlos Mouriño: 2006–2023). Nunca 2025.
-- ------------------------------------------------------------
UPDATE knowledge_facts
   SET fact_text = REPLACE(fact_text, '2025-actualidad', 'diciembre 2023-actualidad')
 WHERE fact_text ILIKE '%Mouriño%' AND fact_text ILIKE '%2025-actualidad%';

UPDATE knowledge_facts
   SET fact_text = REPLACE(fact_text, 'desde 2025', 'desde decembro de 2023')
 WHERE fact_text ILIKE '%Mouriño%' AND fact_text ILIKE '%desde 2025%';

UPDATE knowledge_facts
   SET fact_text = REPLACE(fact_text, 'de 2006 a 2025', 'de 2006 a 2023')
 WHERE fact_text ILIKE '%Mouriño%' AND fact_text ILIKE '%de 2006 a 2025%';

UPDATE knowledge_facts
   SET fact_text = REPLACE(fact_text, '2006-2025', '2006-2023')
 WHERE fact_text ILIKE '%Mouriño%' AND fact_text ILIKE '%2006-2025%';

UPDATE knowledge_facts
   SET fact_text = REPLACE(fact_text, '(2025-)', '(desde decembro de 2023)')
 WHERE fact_text ILIKE '%Mouriño%' AND fact_text ILIKE '%(2025-)%';

-- Si existe la columna embedding, invalidar el vector de las filas corregidas
-- (así no mezclan texto nuevo con vector viejo; el backfill lo regenera).
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'knowledge_facts' AND column_name = 'embedding'
  ) THEN
    UPDATE knowledge_facts SET embedding = NULL
     WHERE fact_text ILIKE '%Mouriño%' AND fact_text ILIKE '%2023%';
  END IF;
END $$;

-- Eliminar duplicados con fecha errónea que pudieran quedar.
DELETE FROM knowledge_facts WHERE fact_text IN (
  'Carlos Mouriño foi presidente do Celta de 2006 a 2025.',
  'Marián Mouriño é a actual presidenta do Celta desde 2025.',
  'Carlos Mouriño (2006-2025): Propietario. Delegó la presidencia en su filla.',
  'Marián Mouriño Terrazo (2025-actualidad): Primeira muller presidenta na historia do Celta. Filla de Carlos.',
  'Marián Mouriño Terrazo (2025-actualidad): Primeira muller presidenta na historia do Celta.',
  'Presidenta: Marián Mouriño (2025-), primeira muller presidenta.'
);

-- ------------------------------------------------------------
-- 2) Asegurar hechos clave (solo si no existen ya)
-- ------------------------------------------------------------
INSERT INTO knowledge_facts (fact_text, category, verified, created_at)
SELECT v.fact_text, v.category, TRUE, NOW()
FROM (VALUES
  ('Marián Mouriño Terrazo é presidenta do Celta desde decembro de 2023 (primeira muller presidenta). Carlos Mouriño foi presidente de 2006 a 2023. Fonte: RC Celta', 'presidentes'),
  ('Iago Aspas é o máximo goleador histórico do Celta, con máis de 200 goles en competicións oficiais. Fonte: RC Celta / LaLiga', 'jugadores'),
  ('Iago Aspas debutou co primeiro equipo en 2008, cando o EuroCelta xa rematara. Fonte: Moiceleste', 'jugadores'),
  ('Campaña de abonos 26/27: renovación do 11 ao 19 de xuño no Portal do Celtista; desde 54€ (peques Gol Baixo/Marcador Alto) ata 773€ (adulto Tribuna Alta Central). Fonte: rccelta.es', 'servicios'),
  ('Suplemento Europa League 26/27: 20% da cota base do abono; pago con tarxeta do 3 ao 10 de agosto. Fonte: rccelta.es', 'servicios'),
  ('Tour Abanca Balaídos: entradas en Bstadium.es; 15€ adultos, 9€ nenos; punto de encontro na Área Celtista, portas 14-15, 10 min antes. Fonte: Bstadium.es', 'servicios'),
  ('Balaídos inaugurouse o 30 de decembro de 1928; capacidade actual ~29.000. Fonte: RC Celta', 'estadio'),
  ('Mellor posto do Celta na Liga: 4º (1947-48 e 2002-03). Fonte: LaLiga', 'historia')
) AS v(fact_text, category)
WHERE NOT EXISTS (SELECT 1 FROM knowledge_facts k WHERE k.fact_text = v.fact_text);

-- ------------------------------------------------------------
-- 2b) Descensos 2025-26 (Q13 del test de experto)
-- ------------------------------------------------------------
INSERT INTO knowledge_facts (fact_text, category, verified, created_at)
SELECT v.fact_text, v.category, TRUE, NOW()
FROM (VALUES
  ('Na tempada 2025-26 descenderon a Segunda División: Mallorca, Girona e Real Oviedo. Fonte: LaLiga / Transfermarkt', 'liga')
) AS v(fact_text, category)
WHERE NOT EXISTS (SELECT 1 FROM knowledge_facts k WHERE k.fact_text = v.fact_text);

-- ------------------------------------------------------------
-- 3) Verificación (debe devolver 0 filas con datos erróneos)
-- ------------------------------------------------------------
-- SELECT fact_text FROM knowledge_facts
--  WHERE fact_text ILIKE '%Mouriño%' AND fact_text ILIKE '%2025%' AND fact_text NOT ILIKE '%2025-26%';
-- SELECT count(*) FROM knowledge_facts WHERE fact_text LIKE '%Bstadium%';
-- SELECT count(*) FROM knowledge_facts WHERE fact_text LIKE '%54€%';
-- SELECT count(*) FROM knowledge_facts WHERE fact_text LIKE '%máis de 200 goles%';
