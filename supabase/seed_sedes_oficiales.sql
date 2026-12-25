-- Chiño AI · Sedes e lugares oficiais do RC Celta
-- Tres lugares oficiais verificados con contacto, departamento responsable e fonte.
-- Idempotente: só inserta se o feito non existe xa.
-- Mesmo texto que LOCAL_PLACE_FACTS en frontend/src/rag-context.js.

INSERT INTO knowledge_facts (fact_text, category, verified, source_name, source_url, created_at)
SELECT v.fact_text, v.category, v.verified, v.source_name, v.source_url, NOW()
FROM (VALUES
  (
    'Lugares oficiales del RC Celta (1 de 3): A Sede, en c/ Príncipe 44, 36202 Vigo (Pontevedra). Es un espacio oficial del club con Restaurante Silabario (reservas 986 077 363), Café A Sede, tienda oficial, Clínica RC Celta (886 160 955) y Salón Regio. Contacto, reservas y eventos: asede@rccelta.es · teléfono 986 110 900 · https://asede.rccelta.es/es/',
    'sedes', TRUE, 'A Sede · RC Celta', 'https://asede.rccelta.es/es/'
  ),
  (
    'Lugares oficiales del RC Celta (2 de 3): Celta · El Club, web oficial https://rccelta.es/, con el Estadio Municipal de Abanca Balaídos en Av. de Balaídos, s/n, 36210 Vigo (Pontevedra), teléfono 986 213 233, y A Madroa. Atención al Celtista: celtistas@celta.gal; Abonados: abonados@celta.gal; teléfono 986 213 230 (L-V 10:00-14:00 y 16:00-19:00). Más información: https://rccelta.es/club/instalaciones/',
    'sedes', TRUE, 'Celta · El Club', 'https://rccelta.es/'
  ),
  (
    'Lugares oficiales del RC Celta (3 de 3): Ciudad Deportiva Afouteza | Celta360, en Camiño do Monte do Coto, 53, 36416 Pontevedra (Mos). Es la ciudad deportiva del club y sede del proyecto Celta360. Contacto: info@celta360.gal · teléfono +34 986 110 900 · formulario en https://celta360.gal/contacto · más información en https://rccelta.es/club/instalaciones/',
    'sedes', TRUE, 'Celta360 · Ciudad Deportiva Afouteza', 'https://celta360.gal/contacto'
  )
) AS v(fact_text, category, verified, source_name, source_url)
WHERE NOT EXISTS (
  SELECT 1 FROM knowledge_facts kf WHERE kf.fact_text = v.fact_text
);
