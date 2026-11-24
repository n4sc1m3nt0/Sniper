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

**Current version:** v2.0.24 (round 24, C3.1: planeador de horário com preferências)

**Fingerprint:** seq=24 · app=version.mjs ·
app_sha256_12=8991f88d13cf (of everything below the app file's own
fingerprint comment; unchanged at this seq — rewritten by `chicla bump-round`) ·
changelog=CHANGELOG.md ·
changelog_sha256_12=44b70663a7d1 (hash of `CHANGELOG.md` below its own
fingerprint line; recomputed by `chicla bump-round` at seq 24) · matches the
`STATUS_FILE_FINGERPRINT` comment on line 2–3 of the app file and the
`CHANGELOG_FINGERPRINT` comment on line 1 of `CHANGELOG.md`. If any of
these three don't match what you're looking at, stop and see
instructions item 11 above before doing anything else.

**Last updated (round 24):** C3.1: o otimizador pontua dias livres, janelas horárias e ordem das opções, explica cada escolha e mantém a minimização de conflitos como prioridade. Configuração apenas proposta em `config.example.json`; não alterei `config.json`. Suite completa passou (153 testes); Chromium local ficou disponível. C2.5 continua em curso, com cobertura inicial em três módulos; o restante `src/` ainda tem erros de tipagem. Não existe `outputs/` no projeto nem nos pacotes. Não acessei o site nem submeti formulários. Nenhuma decisão aberta; gates G-3, G-4, G-5 e G-6 continuam a cargo do dono.

## Snapshot

- Done: round 14: C1.4 (vaga recusada tenta próxima opção; sessão e conflito interrompem; erros ambíguos continuam incertos).
- Done: round 15: C1.5 (go/no-go sequencial T-60/T-10/T-2, preflight + horários + deriva, push semáforo; falhas bloqueiam inscrição).
- Done: round 16: C1.6 (host macOS: corrente, rede, disco, caffeinate, salto de relógio e modelo LaunchAgent watchdog).
- Done: round 17: C1.7 (heartbeat periódico com monitor externo de silêncio; falha reportada e monitor pausado no sucesso).
- Done: round 22: C2.4 (fuzz determinístico nos três parsers; corrigidos inputs inválidos e matching no Playwright).
- In progress: round 23: C2.5 (JSDoc e verificação TypeScript inicial em três módulos; cobertura restante pendente).
- Done: round 24: C3.1 (preferências horárias com pesos, explicação de escolhas e proposta de configuração).
- Done: round 21: C2.3 (comparação estrutural da página com fixtures, em modo só de leitura).
- Done: round 20: C2.2 (`npm run check` para testes, mock e verificações estáticas).
- Done: round 19: C2.1 (replay isolado de fixtures anonimizadas e cenários adicionais do mock).
- Archived «Done» lines (nothing deleted): `docs/archive/status/status-archive-done-1-1.md`, `docs/archive/status/status-archive-done-2-2.md`, `docs/archive/status/status-archive-done-3-3.md`, `docs/archive/status/status-archive-done-4-4.md`, `docs/archive/status/status-archive-done-5-5.md`, `docs/archive/status/status-archive-done-6-6.md`, `docs/archive/status/status-archive-done-7-7.md`, `docs/archive/status/status-archive-done-8-8.md`, `docs/archive/status/status-archive-done-9-9.md`, `docs/archive/status/status-archive-done-10-10.md`, `docs/archive/status/status-archive-done-11-11.md`, `docs/archive/status/status-archive-done-12-12.md`, `docs/archive/status/status-archive-done-13-18.md`

## Next up

**Open decisions:** nenhuma. **Task:** continuar C2.5, tipando os próximos módulos com erros sem esconder avisos. O dono aprovou TypeScript e `@types/node` como dependências de desenvolvimento (D23 e D24); D2 mantém o código da aplicação em JavaScript com JSDoc. Notado fora da tarefa: evidência de gravação real com duas turmas (G-4), configuração Healthchecks.io + ntfy (G-6) e ensaio do LaunchAgent continuam pendentes do dono.

Confirmadas pelo dono na ronda 23:

- **D23** TypeScript aprovado como dependência de desenvolvimento para executar `tsc --checkJs`; o projeto continua em JavaScript com JSDoc.
- **D24** `@types/node` aprovado como dependência de desenvolvimento para dar tipos aos módulos de Node durante a verificação.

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
