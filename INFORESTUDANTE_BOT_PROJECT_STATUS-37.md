# Project status

Created by `chicla init`. This file is the memory of the project between sessions: the state, the decisions, the gates and the next task. Keep it true; the agent reads it first, every session.

## Instructions

1. **Cold start.** Read `CLAUDE.md`, then only the Instructions block, the Fingerprint paragraph and the newest «Last updated» entry of this file. One command prints exactly these:
   ```
   f=$(ls INFORESTUDANTE_BOT_PROJECT_STATUS-*.md | sort -t- -k2 -n | tail -1); n=$(grep -n '^\*\*Current version:\*\*' $f | head -1 | cut -d: -f1); sed -n "1,$((n-1))p" $f; sed -n '/^\*\*Fingerprint:\*\*/,/^\*\*Last updated (round/p' $f
   ```
   Open everything else on demand: search for a term, do not re-read everything.
2. **Short commands.** `next` means the task under «Next up».
3. **Roadmap.** If the project has a `ROADMAP.md`, read only the part for the task at hand.
4. **Map.** `CLAUDE.md` holds the rules; this file holds the process and the state; `CHANGELOG.md` holds what each round did.
5. **Keep the docs true.** New work goes into the plan in its place, never done silently. Record what is finished.
6. **History is never deleted.** Move old entries to an archive; do not erase them.
7. **Round consistency.** The round in the changelog and in this file, the version in `version.mjs` and the newest files must agree.
8. **Status file number.** `INFORESTUDANTE_BOT_PROJECT_STATUS-N.md`, one running integer, raised by `chicla bump-round` each time the file is delivered.
9. **App version.** Edit `APP_VERSION` in `version.mjs` in every output that changes the project.
10. **Session-start check.** After item 1 run `chicla bump-round --verify`. If it fails, STOP and tell the owner; do not work on top of files that disagree.
11. **Fingerprint.** The paragraph below, the third line of `version.mjs` and the first line of `CHANGELOG.md` carry the same numbers. `chicla bump-round` writes them; never edit them by hand. If they do not match, stop and tell the owner.
12. **Delivery commands.** After a delivery the reply gives the git commands to paste, printed by `chicla git-plan --against <the previous zip or its FILES.manifest>` and copied as they are: the code box holds commands only, never a comment and never a `chicla` command; the explanation goes outside the box.

**Current version:** v2.0.37 (round 37, C2.5: strictNullChecks fase 1)

**Fingerprint:** seq=37 · app=version.mjs ·
app_sha256_12=04080f0908fe (of everything below the app file's own
fingerprint comment; unchanged at this seq — rewritten by `chicla bump-round`) ·
changelog=CHANGELOG.md ·
changelog_sha256_12=5e494807df7e (hash of `CHANGELOG.md` below its own
fingerprint line; recomputed by `chicla bump-round` at seq 37) · matches the
`STATUS_FILE_FINGERPRINT` comment on line 2–3 of the app file and the
`CHANGELOG_FINGERPRINT` comment on line 1 of `CHANGELOG.md`. If any of
these three don't match what you're looking at, stop and see
instructions item 11 above before doing anything else.

**Last updated (round 37):** C2.5: `strictNullChecks` fase 1: `heartbeat.js`, `evidencia.js` e `pontosControlo.js` a 0 erros (só JSDoc); a flag fica desligada até chegar a 0 (135 medidos → 123 restantes; o 121 anterior estava desatualizado); 180 testes passam em Node 22. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos. Nenhuma decisão aberta; gates a cargo do dono. Ronda 36: C2.5: ligada `useUnknownInCatchVariables` (37 erros em 20 ficheiros → 0, vistos falhar antes; só conversões JSDoc nos `catch`, lógica intacta; 180 testes passam em Node 22). Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos. Nenhuma decisão aberta; gates a cargo do dono. Ronda 35: o dono confirmou a D30; C2.5: ligadas `strictFunctionTypes` (3 erros → 0, vistos falhar antes), `strictBindCallApply`, `noImplicitThis` e `alwaysStrict` (já com 0 erros, sem prova de vermelho); 180 testes passam em Node 22. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos. Nenhuma decisão aberta; gates a cargo do dono. Ronda 34: C2.5/D29 fase 2 feita: `test/` inteiro no `tsc` (21 erros → 0; dublês com conversão JSDoc; `aquecerSessao` ganhou JSDoc das opções; 180 testes passam em Node 22). `tsc` está limpo em `src/`, `mock/`, `scripts/` e `test/`. Medi o `strict` por flag (ver CHANGELOG, ronda 34) e deixei a D30. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos. Gates a cargo do dono. Ronda 33: C2.5/D29: `test/heartbeat`, `test/agendar` e `test/evidencia` entram no `tsc` (29 erros → 0, conversões JSDoc nos dublês, nenhuma asserção mudou; 180 testes passam em Node 22). Faltam 9 ficheiros de `test/` (21 erros). Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos. Nenhuma decisão aberta; gates a cargo do dono. Ronda 32: o dono confirmou a D29; C2.5: `mock/` e `scripts/` entram no `tsc` (1 erro → 0; 180 testes passam em Node 22). Medido: `test/` tem 50 erros em 12 ficheiros; `strict` em `src/` cerca de 500. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos. Nenhuma decisão aberta; gates a cargo do dono. Ronda 31: C2.5: `tsc` cobre agora todo o `src/` (`include` `src/**/*.js`): tipados `warmup.js`, `ensaioCaos.js` e `inscrever.js` (12 erros → 0, só JSDoc; 180 testes passam em Node 22). Falta `mock/`, `scripts/`, `test/` e `strict`. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos. Decisão aberta D29 abaixo; gates a cargo do dono. Ronda 30: C2.5: `tsc` cobre também `shutdown.js`, `heartbeat.js` e `listarTurmas.js` (JSDoc; 7 erros → 0; 180 testes passam em Node 22). Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos. Nenhuma decisão aberta; gates a cargo do dono. Ronda 29: C2.5: `tsc` cobre também `preflight.js`, `diagnostico.js`, `pontosControlo.js` e `notificacoes.js` (JSDoc; 8 erros → 0; 180 testes passam em Node 22). Quatro ficheiros em vez de três: `notificacoes.js` é importado pelos outros e tinha a causa de 4 dos erros. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos. Nenhuma decisão aberta; gates a cargo do dono. Ronda 28: C2.5: `tsc` cobre também `deriva.js` e `nucleo.js` (JSDoc; 2 erros → 0; 180 testes passam em Node 22). Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li ficheiros secretos. Nenhuma decisão aberta; gates a cargo do dono. Ronda 27: C2.5: `tsc` cobre agora também `latencia.js`, `limitePedidos.js` e `hostGuard.js` (só JSDoc e `tsconfig.json`, com `"types": ["node"]` porque o TypeScript 7 não carrega `@types/*` por omissão). Visto falhar antes (11 erros) e passar depois; 180 testes passam em Node 22. Não corri `npm run check`, `ensaio`, `ensaio-caos` nem macOS; nada no site real; não li `.env`, `auth.json`, `config.json` nem `capturas/`. Nenhuma decisão aberta; gates a cargo do dono. Ronda 26: o dono confirmou a D28 e o Claude implementou-a: sem `DRY_RUN` escrito o bot simula; só `DRY_RUN=false` grava a sério (`src/modo.js`); o arranque diz «SIMULAÇÃO» ou «GRAVAÇÃO REAL» no registo e no push e avisa quando o modo é por omissão. README e `.env.example` atualizados. 180 testes passam em Node 22 (172 + 8); 6 dos 8 novos vistos falhar antes do código e 5 mutações apanhadas. Não corri nada no site real; nada gravado; não corri em macOS, nem `npm run check`, `ensaio` ou `ensaio-caos` (precisam do `config.json` do dono). **Para o dono:** no dia D escreve `DRY_RUN=false` no `.env`, senão o bot só simula. Como o `.env` do dono não foi visto, não sei se já tem a variável. Ronda 25: o dono pediu para verificar o que o codex fez nas rondas 12 a 24 e corrigir como o Claude achasse melhor. Verificado: consistência, manifesto, 153 testes e `tsc` bem; sem dependências novas além das aprovadas. Corrigido: (1) o limite de pedidos travava todos os pedidos a 2/s (uma página real tem 55 a 68 recursos, cerca de 30 s por página, estimativa por medir no site real): só `document`, `xhr` e `fetch` esperam (D27); (2) a primeira leitura da lista (C1.2) repetia-se a cada ronda: agora é uma por UC e execução; lista ilegível já não faz desistir (D25, máximo 2 leituras falhadas); turma fora das opções continua a travar (D26). 172 testes passam em Node 22 (153 + 19); 11 dos 19 novos vistos falhar antes do código e 6 mutações apanhadas. Não corri nada no site real; nada gravado; não corri em macOS, nem `npm run check`, `ensaio` ou `ensaio-caos` (precisam do `config.json` do dono). O zip enviado pelo dono trazia `auth.json`, `config.json`, `agendador.log` e `capturas/`: não os abri (G-3). Ronda 24: C3.1: o otimizador pontua dias livres, janelas horárias e ordem das opções, explica cada escolha e mantém a minimização de conflitos como prioridade. Configuração apenas proposta em `config.example.json`; não alterei `config.json`. Suite completa passou (153 testes); Chromium local ficou disponível. C2.5 continua em curso, com cobertura inicial em três módulos; o restante `src/` ainda tem erros de tipagem. Não existe `outputs/` no projeto nem nos pacotes. Não acessei o site nem submeti formulários. Nenhuma decisão aberta; gates G-3, G-4, G-5 e G-6 continuam a cargo do dono.

## Snapshot

- Done: round 14: C1.4 (vaga recusada tenta próxima opção; sessão e conflito interrompem; erros ambíguos continuam incertos).
- Done: round 15: C1.5 (go/no-go sequencial T-60/T-10/T-2, preflight + horários + deriva, push semáforo; falhas bloqueiam inscrição).
- Done: round 16: C1.6 (host macOS: corrente, rede, disco, caffeinate, salto de relógio e modelo LaunchAgent watchdog).
- Done: round 17: C1.7 (heartbeat periódico com monitor externo de silêncio; falha reportada e monitor pausado no sucesso).
- Done: round 22: C2.4 (fuzz determinístico nos três parsers; corrigidos inputs inválidos e matching no Playwright).
- In progress: round 23: C2.5 (JSDoc e verificação TypeScript inicial em três módulos; cobertura restante pendente).
- Done: round 37: C2.5 strictNullChecks fase 1 (3 ficheiros).
- Done: round 36: C2.5 useUnknownInCatchVariables.
- Done: round 35: C2.5/D30 quatro flags estritas.
- Done: round 34: C2.5/D29 `test/` inteiro no tsc.
- Done: round 33: C2.5/D29 três testes no tsc.
- Done: round 32: C2.5/D29 `mock/` e `scripts/` no tsc.
- Archived «Done» lines (nothing deleted): `docs/archive/status/status-archive-done-1-1.md`, `docs/archive/status/status-archive-done-2-2.md`, `docs/archive/status/status-archive-done-3-3.md`, `docs/archive/status/status-archive-done-4-4.md`, `docs/archive/status/status-archive-done-5-5.md`, `docs/archive/status/status-archive-done-6-6.md`, `docs/archive/status/status-archive-done-7-7.md`, `docs/archive/status/status-archive-done-8-8.md`, `docs/archive/status/status-archive-done-9-9.md`, `docs/archive/status/status-archive-done-10-10.md`, `docs/archive/status/status-archive-done-11-11.md`, `docs/archive/status/status-archive-done-12-12.md`, `docs/archive/status/status-archive-done-13-18.md`, `docs/archive/status/status-archive-done-19-21.md`, `docs/archive/status/status-archive-done-24-24.md`, `docs/archive/status/status-archive-done-25-25.md`, `docs/archive/status/status-archive-done-26-26.md`, `docs/archive/status/status-archive-done-27-27.md`, `docs/archive/status/status-archive-done-28-28.md`, `docs/archive/status/status-archive-done-29-29.md`, `docs/archive/status/status-archive-done-30-30.md`, `docs/archive/status/status-archive-done-31-31.md`

## Next up

**Open decisions:** nenhuma (D30 confirmada pelo dono). **Task:** C2.5 `strictNullChecks` fase 2: `otimizador.js` (8), `warmup.js` (2), `telemetria.js`, `relatorio.js`, `listarTurmas.js` (1 cada); depois `inscrever.js` (41) e `test/`; liga a flag quando chegar a 0; `noImplicitAny` fora por agora. Notado fora da tarefa: (1) o go/no-go de T-60 podia dizer o modo («SIMULAÇÃO» ou «GRAVAÇÃO REAL») no push, para o dono ver no telemóvel antes do dia D (proposta, pequena); (2) medir no site real quanto demora abrir uma página com o limite de 2/s nos documentos; (3) na rota `perfis`, uma UC em parcial relê a lista a cada ronda; (4) evidência de gravação real com duas turmas (G-4), configuração Healthchecks.io + ntfy (G-6) e ensaio do LaunchAgent continuam pendentes do dono; (5) muda a palavra-passe e invalida a sessão, porque `auth.json` e `config.json` saíram da tua máquina no zip (G-3).

Confirmada pelo dono na ronda 35: **D30** `strict` por flags, as baratas primeiro, `noImplicitAny` fora. Ronda 32: **D29** tsc também em `mock/`, `scripts/`, `test/` e depois `strict`. Ronda 26: **D28** o bot simula por omissão. Ronda 25 («corrige tu tudo como achares melhor»): **D25** lista ilegível antes da primeira gravação avisa e segue; **D26** turma fora das opções continua a travar; **D27** o limite de pedidos só trava `document`, `xhr` e `fetch`. Ronda 23: **D23** TypeScript e **D24** `@types/node` como dependências de desenvolvimento; D2 mantém o código da aplicação em JavaScript com JSDoc.

## Gates

A gate is a step only the owner can do (a review, a release, a run on another machine). The agent never marks one done.

| Gate | What | State |
| --- | --- | --- |
| G-1 | Correr `npm run preflight -- --login` com um config do 1.º semestre e confirmar a leitura da coluna «Turmas» (até 30-11) | closed by the owner, 2026-11-24 (his instruction; evidence in the notes, round 8) |
| G-2 | Correr `npm run capturar` nas páginas reais, com a coluna «Inscrever» aberta (até 30-11, 10:00); guardar `capturas/` em segurança | closed by the owner, 2026-11-24 (his instruction; 10 UCs captured, 0 errors; where `capturas/` is kept is the owner's to confirm) |
| G-3 | Mudar a palavra-passe do InforEstudante; não enviar `.env` e `auth.json` em zips | open |
| G-4 | Rever a primeira evidência de uma gravação real (se D1 a permitir) | open |
| G-5 | Go/no-go do dia D | open |
| G-6 | Criar o check Healthchecks.io (1 min + 2 min grace), ligar notificações ntfy e preencher URLs/chave no `.env` local | open |
