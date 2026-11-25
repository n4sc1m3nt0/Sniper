# Changelog archive — rounds 29-29

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 29 — C2.5: tipos em preflight, diagnostico, pontosControlo e notificacoes (v2.0.29)

- `tsc` cobre também `src/preflight.js`, `src/diagnostico.js`, `src/pontosControlo.js` e `src/notificacoes.js` (JSDoc e `tsconfig.json`; comportamento igual). `notificacoes.js` entra porque os outros dois o importam e os erros vinham do `log` por omissão (`() => {}` passou a `(_mensagem) => {}`); é o quarto ficheiro desta ronda, com 3 linhas mudadas.
- `pontosControlo.js`: `PONTOS` tipado como `Array<[string, number]>` e `antesDoPonto` com um parâmetro. `diagnostico.js`: JSDoc com `destino`.
- Visto falhar antes (8 erros em 4 módulos); agora 0. 180 testes passam em Node 22. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real.
- Falta tipar: `shutdown.js`, `heartbeat.js`, `agendar.js`, `inscrever.js`, `warmup.js`, `listarTurmas.js`, `ensaioCaos.js`.

