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

**Current version:** v2.0.17 (round 17, C1.7: heartbeat externo e alarme de silêncio)

**Fingerprint:** seq=18 · app=version.mjs ·
app_sha256_12=841bf60cadfb (of everything below the app file's own
fingerprint comment; unchanged at this seq — rewritten by `chicla bump-round`) ·
changelog=CHANGELOG.md ·
changelog_sha256_12=d15a4caef9bf (hash of `CHANGELOG.md` below its own
fingerprint line; recomputed by `chicla bump-round` at seq 18) · matches the
`STATUS_FILE_FINGERPRINT` comment on line 2–3 of the app file and the
`CHANGELOG_FINGERPRINT` comment on line 1 of `CHANGELOG.md`. If any of
these three don't match what you're looking at, stop and see
instructions item 11 above before doing anything else.

**Last updated (round 17):** C1.7: em T-60 o bot inicia um heartbeat a cada 60 s para Healthchecks.io; falha o job se o processo terminar sem sucesso e pausa o check após conclusão normal. Verificações C1.5 agora usam subprocessos assíncronos para não travar o heartbeat. Configuração via `.env` com URL de ping, URL de pausa e API key; nenhum segredo entra em logs ou entregas. 134 testes passam em Node 26; mutação da pausa falhou como esperado. Não criei conta/check nem acessei o site real. É necessário configurar a integração ntfy no Healthchecks.io (G-6). Gate G-4 continua aberto.

## Snapshot

- Done: round 14: C1.4 (vaga recusada tenta próxima opção; sessão e conflito interrompem; erros ambíguos continuam incertos).
- Done: round 15: C1.5 (go/no-go sequencial T-60/T-10/T-2, preflight + horários + deriva, push semáforo; falhas bloqueiam inscrição).
- Done: round 16: C1.6 (host macOS: corrente, rede, disco, caffeinate, salto de relógio e modelo LaunchAgent watchdog).
- Done: round 17: C1.7 (heartbeat periódico com monitor externo de silêncio; falha reportada e monitor pausado no sucesso).
- Done: round 13: C1.3 (HTML, screenshot, estado HTTP, URL final e mensagens por gravação; somente fora de DRY_RUN).
- Done: round 12: C1.2 (reconciliação antes da primeira gravação; turmas alvo já inscritas confirmadas sem gravar; falha fechada se a lista não puder ser lida ou mostrar turmas fora das opções).
- Done: round 11: arrumação das notas da ronda 10 (`saltarPorConflito`, `perfis` no config.example.json, `test/sequencial.test.js`); D20 a D22 confirmadas.
- Done: round 10: C1.1 (máquina de estados por UC, persistida; `maquinaEstados.js`, `registarFase`, `reconciliarIncerta`; `test/estados.test.js` e 8 testes novos em `perfis.test.js`).
- Done: round 9: C1.9 fatia 2 (parcial e reconciliação; cenário `nao-pre-marca` no mock).
- Done: round 8: C1.9 fatia 1 (`perfis`, uma gravação por UC, confirmação de todas as turmas, mock com `grava-so-uma`; `test/perfis.test.js`).
- Archived «Done» lines (nothing deleted): `docs/archive/status/status-archive-done-1-1.md`, `docs/archive/status/status-archive-done-2-2.md`, `docs/archive/status/status-archive-done-3-3.md`, `docs/archive/status/status-archive-done-4-4.md`, `docs/archive/status/status-archive-done-5-5.md`, `docs/archive/status/status-archive-done-6-6.md`, `docs/archive/status/status-archive-done-7-7.md`

## Next up

**Open decisions:** nenhuma (D20 a D22 confirmadas pelo dono na ronda 11). **Task:** C1.8, medir latência desde a deteção de inscrições abertas até ao primeiro «Gravar» por UC e impor limite de ritmo de pedidos. Notado fora da tarefa: a evidência de uma gravação real com duas turmas continua pendente do dono (gate G-4); não acessei o site real nem gravei. G-6: configurar e ensaiar Healthchecks.io + ntfy no Mac alvo. O LaunchAgent da ronda 16 ainda tem de ser instalado e ensaiado pelo dono no Mac alvo.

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
