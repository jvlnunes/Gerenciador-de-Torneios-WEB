-- Os índices internos da quadra são diferentes das posições P1 a P6 da CBV.
UPDATE "EscalacaoSet" e SET titulares = (
  SELECT jsonb_agg(jsonb_set(j, '{indicePosicao}', to_jsonb((ARRAY[1,5,4,3,0,2])[(j->>'indicePosicao')::int])) ORDER BY n)
  FROM jsonb_array_elements(e.titulares) WITH ORDINALITY AS x(j,n)
)
FROM "Partida" p JOIN "Torneio" t ON t.id=p."torneioId"
WHERE p.id=e."partidaId" AND t.fonte='superliga-masculina-2026-27'
  AND e.titulares @> '[{"indicePosicao":6}]'::jsonb;
