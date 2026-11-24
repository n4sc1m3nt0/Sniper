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

**Current version:** v2.0.12 (round 12, C1.2: ler a lista antes da primeira gravação e reconhecer turmas alvo já inscritas)

**Fingerprint:** seq=13 · app=version.mjs ·
app_sha256_12=91cc161d2157 (of everything below the app file's own
fingerprint comment; unchanged at this seq — rewritten by `chicla bump-round`) ·
changelog=CHANGELOG.md ·
changelog_sha256_12=5bbc25c01e60 (hash of `CHANGELOG.md` below its own
fingerprint line; recomputed by `chicla bump-round` at seq 13) · matches the
`STATUS_FILE_FINGERPRINT` comment on line 2–3 of the app file and the
`CHANGELOG_FINGERPRINT` comment on line 1 of `CHANGELOG.md`. If any of
these three don't match what you're looking at, stop and see
instructions item 11 above before doing anything else.

**Last updated (round 12):** C1.2: `executarInscricao` lê a lista antes da primeira gravação; se todas as turmas alvo já lá aparecem, confirma a UC sem gravar. Para `perfis`, uma inscrição completa é reconhecida e uma inscrição parcial preserva as turmas encontradas para a rota atual tratar os tipos em falta. Se a lista não puder ser lida ou mostrar turmas fora das opções configuradas, não grava. Dois testes novos contra o mock falharam antes do código; ao remover temporariamente a reconciliação, ambos voltaram a falhar. 109 testes passam em Node 26 (macOS); não corri nada no site real e nada foi gravado. G-4 continua aberto: o comportamento de gravação com duas turmas ainda precisa de evidência real do dono. Ronda 11 e anteriores continuam abaixo.

## Snapshot

- Done: round 12: C1.2 (reconciliação antes da primeira gravação; turmas alvo já inscritas confirmadas sem gravar; falha fechada se a lista não puder ser lida ou mostrar turmas fora das opções).
- Done: round 11: arrumação das notas da ronda 10 (`saltarPorConflito`, `perfis` no config.example.json, `test/sequencial.test.js`); D20 a D22 confirmadas.
- Done: round 10: C1.1 (máquina de estados por UC, persistida; `maquinaEstados.js`, `registarFase`, `reconciliarIncerta`; `test/estados.test.js` e 8 testes novos em `perfis.test.js`).
- Done: round 9: C1.9 fatia 2 (parcial e reconciliação; cenário `nao-pre-marca` no mock).
- Done: round 8: C1.9 fatia 1 (`perfis`, uma gravação por UC, confirmação de todas as turmas, mock com `grava-so-uma`; `test/perfis.test.js`).
- Done: round 7 (docs): as 5 UCs «desconhecido» confirmadas pelo dono como 2.º semestre; README das fixtures atualizado.
- Done: round 6: C0.2 fatia c (21 fixtures reais em `test/fixtures/real/`, README, teste-guarda); as 5 UCs «desconhecido» explicadas no README das fixtures.
- Done: round 5 (docs): D13 e D14 registadas; princípio 7 e C3.8 (interface interativa, depois do núcleo) no ROADMAP.
- Done: round 4 (docs): G-1 e G-2 registados como fechados pelo dono, com a evidência em `docs/NOTAS-DE-DESENVOLVIMENTO.md` (ronda 8); ROADMAP com C0.6 (anonimizador automático) e C1.9 (UCs com mais de uma turma, TP + PL: o bot só inscreve numa turma por UC); README com `npm run anonimizar`.
- Done: round 3: `src/anonimizar.js` (`npm run anonimizar`): troca nome, número, docentes (`--docente`), imagens e `args`; falha fechado sem imprimir valores; não copia PNG nem MANIFESTO; 9 testes novos.
- Archived «Done» lines (nothing deleted): `docs/archive/status/status-archive-done-1-1.md`, `docs/archive/status/status-archive-done-2-2.md`

## Next up

**Open decisions:** nenhuma (D20 a D22 confirmadas pelo dono na ronda 11). **Task:** C1.3, evidência por gravação (screenshot, HTML e resposta HTTP antes e depois de «Gravar»; ativa em modo real). Notado fora da tarefa: a evidência de uma gravação real com duas turmas continua pendente do dono (gate G-4); não corri no site real nem gravei.

## Gates

A gate is a step only the owner can do (a review, a release, a run on another machine). The agent never marks one done.

| Gate | What | State |
| --- | --- | --- |
| G-1 | Correr `npm run preflight -- --login` com um config do 1.º semestre e confirmar a leitura da coluna «Turmas» (até 30-11) | closed by the owner, 2026-11-24 (his instruction; evidence in the notes, round 8) |
| G-2 | Correr `npm run capturar` nas páginas reais, com a coluna «Inscrever» aberta (até 30-11, 10:00); guardar `capturas/` em segurança | closed by the owner, 2026-11-24 (his instruction; 10 UCs captured, 0 errors; where `capturas/` is kept is the owner's to confirm) |
| G-3 | Mudar a palavra-passe do InforEstudante; não enviar `.env` e `auth.json` em zips | open |
| G-4 | Rever a primeira evidência de uma gravação real (se D1 a permitir) | open |
| G-5 | Go/no-go do dia D | open |
