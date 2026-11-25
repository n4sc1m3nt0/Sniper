<!-- CHANGELOG_FINGERPRINT: seq=46 file=INFORESTUDANTE_BOT_PROJECT_STATUS-46.md app_sha256_12=b45d4f7b4720 changelog_sha256_12=b8c8f298b840 (bump-round.mjs: app hash unchanged, changelog hash recomputed) -->
# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`

## Round 46 — D33: o push de T-60 diz o modo (v2.0.46)

- O dono aceitou a D33. `verificarComPush` (`src/pontosControlo.js`) aceita `modo` e, só em T-60, põe o título a começar por «SIMULAÇÃO · » ou «GRAVAÇÃO REAL · » (ex.: «SIMULAÇÃO · InforEstudante T-60: VERDE»). T-10, T-2 e chamadas sem `modo` ficam iguais. `src/agendar.js` passa `modo: modoDeGravacao(process.env.DRY_RUN)` (o `dotenv` já foi carregado no início de `main`); o mesmo `src/modo.js` que o arranque do bot usa.
- Testes primeiro: 3 novos (2 em `test/checkpoints.test.js`, 1 em `test/agendar.test.js`); os de comportamento do T-60 e o do `agendar.js` vistos falhar antes do código (o de compatibilidade T-10/T-2/sem modo já passava: guarda que nada mudou). 3 mutações apanhadas: trocar SIMULAÇÃO por GRAVAÇÃO REAL, pôr o prefixo em todos os pontos e retirar o `modo` do `agendar.js`.
- 183 testes passam em Node 22 (180 + 3); `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nenhum push real enviado, nada no site real, nada gravado; não li ficheiros secretos. O teste do `agendar.js` lê o código-fonte (como os vizinhos); o fluxo completo do agendador não foi corrido.
- Próximo: nada decidido; ver as notas (2) a (5) do estado.

## Round 45 — C2.5 (D32): `strictPropertyInitialization` e `strictBuiltinIteratorReturn` ligadas (v2.0.45)

- O dono aceitou a D32. `tsconfig.json` liga `strictPropertyInitialization` e `strictBuiltinIteratorReturn` (`strict` continua `false`). Ambas tinham 0 erros na medição da ronda 44 e continuam a 0 com a flag ligada: ficam como proteção para código futuro, **sem prova de vermelho**.
- `noImplicitAny` (576 erros) fica de fora até depois do dia D (30-11, 10:00), como aceite na D32.
- 180 testes passam em Node 22; `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos.
- Próximo: a proposta (1) das notas: o go/no-go de T-60 dizer o modo no push (D33, a decidir pelo dono).

## Round 44 — C2.5: medição de `noImplicitAny` e do resto de `strict` (v2.0.44)

- O dono confirmou a D31 (medir primeiro, só leitura). Nenhum ficheiro de código nem o `tsconfig.json` mudou; só estado, CHANGELOG e versão.
- Medido com `tsc --noEmit --<flag>` sobre o `tsconfig.json` atual (`strictNullChecks` já ligada): **`noImplicitAny` 576 erros** (`src/` 355, `test/` 186, `mock/` 32, `scripts/` 3); **`strictPropertyInitialization` 0**; **`strictBuiltinIteratorReturn` 0**.
- Dos 576: 418 são parâmetros sem tipo (TS7006), 50 `let x = []`/`null` sem tipo (TS7005), 37 TS7034, 19 desestruturações (TS7031) e 52 de outros tipos. Maiores ficheiros: `src/inscrever.js` 80, `mock/servidor.js` 31, `src/horarios.js` 25, `test/heartbeat.test.js` 24, `src/nucleo.js` 23, `test/perfis.test.js` 22, `src/config.js` 21.
- Por ser global, `noImplicitAny` só protege quando chegar a 0: calculo cerca de 10 a 12 rondas pequenas sem proteção nenhuma pelo caminho. As duas flags a 0 podem ligar já, sem prova de vermelho (como na ronda 35).
- Não corri os 180 testes nesta ronda (nada de código mudou), `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos.

## Round 43 — C2.5: `strictNullChecks` ligada (v2.0.43)

- `tsconfig.json` liga `strictNullChecks`. Estava em 41 erros (`mock/servidor.js` 9 e `test/` 32 em 7 ficheiros); agora 0 em `src/`, `mock/`, `scripts/` e `test/`. `strict` continua `false`; faltam `noImplicitAny`, `strictPropertyInitialization` e as restantes (ver ROADMAP).
- Só conversões e anotações JSDoc. Nos testes, nenhuma asserção mudou: `/** @type {any} */ (...)` ou `/** @type {string} */ (...)` onde o teste já pressupõe o valor (por exemplo `registo.resposta`, `m.aviso`, `process.env.ESTADO_PATH`). Em `mock/servidor.js`: `[].concat` com `any[]`, `estado` como `any`, `req.url` e `query.get('id')` como `string` (o mock já tratava `null` como a chave «null»; comportamento igual).
- Prova de vermelho: medição com a flag antes (41 erros); com a flag ligada, retirar a conversão de `apiKey` em `src/heartbeat.js` dá erro do `tsc` e repô-la limpa-o.
- 180 testes passam em Node 22; `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real, nada gravado; não li ficheiros secretos.
- Próximo: `noImplicitAny` (a medir; sem decisão tomada: fora por agora, D30).

## Round 42 — C2.5: `strictNullChecks`, fase 4b: `src/` a 0 (v2.0.42)

- `strictNullChecks` continua desligada no `tsconfig.json` (global; só liga a 0 erros). Medidos 64 → 41 restantes, todos em `mock/` (9) e `test/` (32); **`src/` está a 0 com a flag**.
- `src/inscrever.js` fecha: `browser` tipado `Browser | null`; `metricasPedidos`, `medidorLatencia` e `limitePedidos` tipados `any` (são preenchidos mais tarde, dentro do `try`); `fecharBrowserPromise` `Promise<void> | null`; JSDoc em `processarTodasSequencialmente` (`sinalAbort` é `AbortSignal | null`, como o default). Só comentários JSDoc: nenhuma linha de lógica, nada do caminho de gravação mudou.
- 180 testes passam em Node 22; `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real, nada gravado; não li ficheiros secretos. Prova de vermelho: a medição com a flag antes das alterações (erros de tipo).
- Próximo: fase 5: `mock/servidor.js` (9) e os `test/` (32 em 7 ficheiros); depois liga-se a flag no `tsconfig.json`.

## Round 41 — C2.5: `strictNullChecks`, fase 4a: `inscrever.js` até à linha 600 (v2.0.41)

- `strictNullChecks` continua desligada (global; só liga a 0 erros). Medidos 87 → 64 restantes. `inscrever.js` tinha 41 erros; ficam os que estão da linha 691 em diante (a função `main`: `signal`, `telemetria`, `limitador`, `browser`), para a ronda seguinte.
- Só anotações JSDoc, nenhuma linha de lógica (e nada do caminho de gravação) mudou: `ResultadoInscricao.turma` aceita `null` (já era devolvido assim); `clicarConfirmar` ganha `@param` (os ganchos aceitam retorno `unknown`, como o teste `perfis` usa); `erroClique` e `motivoUltimaRecusa` tipados; `registarFase` (`estado.js`), `classificarErro` (`erros.js`), `mensagens` em `capturarErroDaPagina` (`nucleo.js`) e `antes`/`depois` de `evidencia.js` ganham JSDoc, porque eram a causa de erros em `inscrever.js`.
- Passou do limite de «cerca de três ficheiros» (cinco tocados, todos só com comentários JSDoc ou uma anotação de tipo): fica registado.
- 180 testes passam em Node 22; `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real, nada gravado; não li ficheiros secretos. Prova de vermelho: a medição com a flag antes das alterações (erros de tipo).
- Próximo: fase 4b, o resto de `inscrever.js` (cerca de 25 erros na `main`), depois `mock/` e `test/`.

## Round 40 — C2.5: `strictNullChecks`, fase 3b (v2.0.40)

- `strictNullChecks` continua desligada (global; só liga a 0 erros). Medidos 106 → 87 restantes.
- Fase 3b: `src/capturar.js`, `src/anonimizar.js` e `src/agendar.js` ficam a 0 com a flag. Só JSDoc: `opcoes`, `manifesto` e `o` tipados (listas deixam de ser `never[]`), `@param` em `anonimizarTexto`, `procurarResiduos` e `anonimizarPasta`, `erroArranque` como `Error | null`, e uma conversão para `string` em `linhas.pop()` (o `split` devolve sempre pelo menos um elemento). Nenhuma lógica nem asserção mudou.
- Efeito colateral bom: `test/anonimizar.test.js` perdeu os 6 erros sem lhe tocar (vinham do `docentes = []` sem tipo).
- 180 testes passam em Node 22; `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos. Prova de vermelho: a medição com a flag antes das alterações (erros de tipo).
- Próximo: `src/inscrever.js` (o maior, 41 erros medidos na ronda 36; pode ter de ser dividido em duas rondas), depois `mock/` e o resto de `test/`.

## Round 39 — C2.5: `strictNullChecks`, fase 3a (v2.0.39)

- `strictNullChecks` continua desligada (global; só liga a 0 erros). Medidos 112 → 106 restantes.
- Fase 3a: `src/relatorio.js`, `src/listarTurmas.js` e `src/testarFluxoSemelhante.js` ficam a 0 com a flag. `relatorio.js`: JSDoc em `montarRelatorio` (`logs` e `pedidos` deixam de ser `never[]`). `testarFluxoSemelhante.js`: `linhaAlvo` tipada `Locator | null`. `listarTurmas.js`: o `closest('tr')` que se chamava duas vezes passa a uma constante `linhaDaTabela` (mesmo resultado; o texto sai do mesmo elemento).
- 180 testes passam em Node 22; `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos. Prova de vermelho: a medição com a flag antes das alterações (erros de tipo).
- Próximo: fase 3b (`capturar.js` 5, `anonimizar.js` 3 e `agendar.js` 3), depois `inscrever.js` (41), `mock/` e `test/`.

## Round 38 — C2.5: `strictNullChecks`, fase 2 (v2.0.38)

- `strictNullChecks` continua desligada no `tsconfig.json` (global; só liga a 0 erros). Medidos 123 → 112 restantes.
- Fase 2: `src/otimizador.js`, `src/warmup.js` e `src/telemetria.js` ficam a 0 com a flag. Em `otimizador.js`: `@typedef Solucao`, `melhor` tipado `Solucao | null`, e os limites das janelas calculados uma vez em `inicioJanela`/`fimJanela` (a lógica é a mesma: os `=== null` já travavam antes da comparação). Em `warmup.js`: conversões JSDoc em `page.goto` e `recuperarSessao` (continua a falhar como antes se faltarem; o `catch` apanha). Em `telemetria.js`: `resposta` tipada `any`. Nenhuma asserção mudou.
- 180 testes passam em Node 22; `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos. Prova de vermelho: a medição com a flag antes das alterações (erros de tipo, não de teste).
- Próximo: fase 3 (`relatorio.js`, `listarTurmas.js`, `testarFluxoSemelhante.js`, `capturar.js`, `anonimizar.js`, `agendar.js`), depois `inscrever.js` (41), `mock/` e `test/`.

## Round 37 — C2.5: `strictNullChecks`, fase 1 (v2.0.37)

- `strictNullChecks` ainda **não** está ligada no `tsconfig.json` (a flag é global; só liga quando chegar a 0). Medi de novo: 135 erros em 23 ficheiros (o 121 do estado da ronda 35 estava desatualizado); agora 123.
- Fase 1: `src/heartbeat.js`, `src/evidencia.js` e `src/pontosControlo.js` ficam a 0 com a flag. Só anotações JSDoc (`@type` com `| null` em `timer`, `inFlight`, `antes`, `resposta`, `erroArranque`) e três conversões para `string` em `pingUrl`/`pauseUrl`/`apiKey`, que o `iniciar()` já valida antes de `terminar()` correr. Lógica e asserções intactas.
- 180 testes passam em Node 22; `tsc` limpo. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos. Não vi estes erros «falhar» em teste (são erros de tipo): a prova de vermelho foi a medição com a flag antes das alterações.
- Próximo: fase 2 (`otimizador.js` 8, `warmup.js` 2, `telemetria.js`/`relatorio.js`/`listarTurmas.js` 1 cada); depois `inscrever.js` (41) e `test/`.

