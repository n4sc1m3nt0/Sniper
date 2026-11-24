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

**Current version:** v2.0.1 (round 1: Chicla instalado no projeto; correção da confirmação incluída)

**Fingerprint:** seq=2 · app=version.mjs ·
app_sha256_12=114305662259 (of everything below the app file's own
fingerprint comment; CHANGED at this seq — rewritten by `chicla bump-round`) ·
changelog=CHANGELOG.md ·
changelog_sha256_12=40666837c0a8 (hash of `CHANGELOG.md` below its own
fingerprint line; recomputed by `chicla bump-round` at seq 2) · matches the
`STATUS_FILE_FINGERPRINT` comment on line 2–3 of the app file and the
`CHANGELOG_FINGERPRINT` comment on line 1 of `CHANGELOG.md`. If any of
these three don't match what you're looking at, stop and see
instructions item 11 above before doing anything else.

**Last updated (round 1):** Chicla instalado (`chicla` 0.4.0, devDependency) e inicializado; `CLAUDE.md` com as regras do projeto (secção 5); `chicla.policy.json`; `ROADMAP.md` com marcos, cartões, decisões e gates; o roadmap de 23/11 passa para o repositório. Não foi corrido nada contra o site real.

## Snapshot

- Done: round 1: Chicla instalado e configurado; ROADMAP.md escrito.
- Done (antes do Chicla, 23/11): correção das linhas ambíguas validada no HTML real; seleção por `name="inscrever"` e «Sem vagas»; `verificar` e `otimizar` com o feed real; confirmação pela coluna «Turmas» da lista com limite de 3 gravações sem confirmação; 42 testes.
- Por provar no site real: um «Gravar» real, o que o site devolve a seguir, as mensagens de erro, e se a lista se atualiza logo (C0.1, C0.2, G-1, G-2).
- Prazo: o 1.º semestre fecha a 30-11-2026 às 10:00; as capturas reais têm de estar feitas até lá.

## Next up

**Open decisions:** D1 a D8 do `ROADMAP.md` (a lista com as sugestões vai na resposta). **Task:** C0.2 fatia a, `npm run capturar` (só leitura), depois de o dono responder às decisões.

## Gates

A gate is a step only the owner can do (a review, a release, a run on another machine). The agent never marks one done.

| Gate | What | State |
| --- | --- | --- |
| G-1 | Correr `npm run preflight -- --login` com um config do 1.º semestre e confirmar a leitura da coluna «Turmas» (até 30-11) | open |
| G-2 | Correr a captura de C0.2 nas páginas reais (até 30-11, 10:00) | open |
| G-3 | Mudar a palavra-passe do InforEstudante; não enviar `.env` e `auth.json` em zips | open |
| G-4 | Rever a primeira evidência de uma gravação real (se D1 a permitir) | open |
| G-5 | Go/no-go do dia D | open |
