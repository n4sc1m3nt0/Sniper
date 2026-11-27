# Changelog archive — rounds 37-37

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 37 — C2.5: `strictNullChecks`, fase 1 (v2.0.37)

- `strictNullChecks` ainda **não** está ligada no `tsconfig.json` (a flag é global; só liga quando chegar a 0). Medi de novo: 135 erros em 23 ficheiros (o 121 do estado da ronda 35 estava desatualizado); agora 123.
- Fase 1: `src/heartbeat.js`, `src/evidencia.js` e `src/pontosControlo.js` ficam a 0 com a flag. Só anotações JSDoc (`@type` com `| null` em `timer`, `inFlight`, `antes`, `resposta`, `erroArranque`) e três conversões para `string` em `pingUrl`/`pauseUrl`/`apiKey`, que o `iniciar()` já valida antes de `terminar()` correr. Lógica e asserções intactas.
- 180 testes passam em Node 22; `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos. Não vi estes erros «falhar» em teste (são erros de tipo): a prova de vermelho foi a medição com a flag antes das alterações.
- Próximo: fase 2 (`otimizador.js` 8, `warmup.js` 2, `telemetria.js`/`relatorio.js`/`listarTurmas.js` 1 cada); depois `inscrever.js` (41) e `test/`.

