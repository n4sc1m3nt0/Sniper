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

**Current version:** v2.0.10 (round 10, C1.1: máquina de estados por UC, persistida; reconciliação das UCs «incertas»; testado no mock)

**Fingerprint:** seq=11 · app=version.mjs ·
app_sha256_12=65116ab3a952 (of everything below the app file's own
fingerprint comment; CHANGED at this seq — rewritten by `chicla bump-round`) ·
changelog=CHANGELOG.md ·
changelog_sha256_12=6026d0c6febb (hash of `CHANGELOG.md` below its own
fingerprint line; recomputed by `chicla bump-round` at seq 11) · matches the
`STATUS_FILE_FINGERPRINT` comment on line 2–3 of the app file and the
`CHANGELOG_FINGERPRINT` comment on line 1 of `CHANGELOG.md`. If any of
these three don't match what you're looking at, stop and see
instructions item 11 above before doing anything else.

**Last updated (round 10):** C1.1: cada UC tem uma fase em `estado.json` (pendente, selecionada, gravada, confirmada, incerta, falhada; `src/maquinaEstados.js`); a fase `gravada` é escrita antes do clique em «Gravar» e uma `gravada` encontrada no arranque vira `incerta`; uma UC `incerta` só regrava depois de ler a lista (todas as turmas lá → confirmada sem gravar; nenhuma → pendente; só parte ou lista ilegível → não grava, avisa); o parcial e o contador das 3 gravações sem confirmação passam a viver em `estado.json`; depois de uma gravação sem confirmação a chamada acaba (já não tenta logo a opção seguinte). 91 testes passam em Node 22 (72 + 19), vistos falhar antes do código, com 5 mutações apanhadas; fumo contra o mock e `ensaio-caos` bem. Não corri nada no site real; nada gravado; não corri em macOS nem em Node 18/20. Ronda 9: C1.9 fatia 2: um tipo sem turma disponível já não impede os outros; a UC fica «parcial» e a ronda seguinte reconcilia com a lista, não troca turmas já inscritas e só grava o que falta; se uma turma já inscrita não aparecer marcada, não grava e avisa. Testes: ver o CHANGELOG. Nada corrido no site real; nada gravado. Ronda 8:  C1.9 fatia 1 (D15 a D19, confirmadas pelo dono com `ok`): `perfis` na config; `inscrever` marca uma turma por tipo e grava uma só vez; sucesso só com todas as turmas na lista; se faltar um tipo não grava nada (parcial por fazer). 69 testes passam (62 + 7). Não corri nada no site real nem gravei nada; o comportamento do site a uma gravação com duas turmas continua por provar (G-4). Ronda 7:  só documentação: o dono confirmou que as UCs 06 a 10 são do 2.º semestre; 06, 07 e 08 já têm docentes e horários, 09 e 10 ainda não têm nada (fica por recapturar quando abrirem). Sem código novo; os 62 testes não foram corridos de novo. Ronda 6:  C0.2 fatia c: as 21 fixtures anonimizadas (enviadas pelo dono) estão em `test/fixtures/real/`, com `README.md` e `test/fixtures-reais.test.js` (4 testes; visto falhar com um email plantado). As 5 UCs «desconhecido» foram estudadas: 06 a 08 têm turmas e «Vagas» mas não têm coluna «Inscrever» (semana de fev. de 2027, provavelmente 2.º semestre, por confirmar pelo dono); 09 e 10 não têm tabela de turmas. Sem alterações em `src/`. Não corri nada no site real; não foi gravado nada. O resumo da ronda 5, abaixo, continua válido. segunda ronda só de documentação seguida: D13 e D14 confirmadas pelo dono; princípio 7 («o núcleo não escreve no terminal nem lê argumentos») e cartão C3.8 (interface de terminal interativa, só depois do núcleo) no ROADMAP. Sem código novo. O resumo da ronda 4, abaixo, continua válido. Ronda 4: ronda só de documentação, sem código novo (os 58 testes da ronda 3 não foram corridos de novo: nada de código mudou). O dono correu no site real o `preflight --login` (G-1), o `capturar` e o `anonimizar` (G-2); os dois gates ficam fechados por instrução do dono. Revi 21 fixtures anonimizadas (HTML e feeds): 0 ocorrências do nome, do número, de emails, de números de 10 dígitos, de fotos e de `args`. Ainda NÃO estão no repositório (C0.2 fatia c). Não foi gravado nada no site.

## Snapshot

- Done: round 10: C1.1 (máquina de estados por UC, persistida; `maquinaEstados.js`, `registarFase`, `reconciliarIncerta`; `test/estados.test.js` e 8 testes novos em `perfis.test.js`).
- Done: round 9: C1.9 fatia 2 (parcial e reconciliação; cenário `nao-pre-marca` no mock).
- Done: round 8: C1.9 fatia 1 (`perfis`, uma gravação por UC, confirmação de todas as turmas, mock com `grava-so-uma`; `test/perfis.test.js`).
- Done: round 7 (docs): as 5 UCs «desconhecido» confirmadas pelo dono como 2.º semestre; README das fixtures atualizado.
- Done: round 6: C0.2 fatia c (21 fixtures reais em `test/fixtures/real/`, README, teste-guarda); as 5 UCs «desconhecido» explicadas no README das fixtures.
- Done: round 5 (docs): D13 e D14 registadas; princípio 7 e C3.8 (interface interativa, depois do núcleo) no ROADMAP.
- Done: round 4 (docs): G-1 e G-2 registados como fechados pelo dono, com a evidência em `docs/NOTAS-DE-DESENVOLVIMENTO.md` (ronda 8); ROADMAP com C0.6 (anonimizador automático) e C1.9 (UCs com mais de uma turma, TP + PL: o bot só inscreve numa turma por UC); README com `npm run anonimizar`.
- Done: round 3: `src/anonimizar.js` (`npm run anonimizar`): troca nome, número, docentes (`--docente`), imagens e `args`; falha fechado sem imprimir valores; não copia PNG nem MANIFESTO; 9 testes novos.
- Done: round 2: `src/capturar.js` (`npm run capturar`): HTML, screenshot e feed bruto de cada UC da lista, em `capturas/` (fora do git e das entregas); 7 testes novos, incluindo um que garante no código que não há forma de marcar ou gravar.
- Done: round 1: Chicla instalado e configurado; ROADMAP.md escrito.
- Done (antes do Chicla, 23/11): correção das linhas ambíguas validada no HTML real; seleção por `name="inscrever"` e «Sem vagas»; `verificar` e `otimizar` com o feed real; confirmação pela coluna «Turmas» da lista com limite de 3 gravações sem confirmação; 42 testes.
- Provado no site real (24/11): a leitura da coluna «Turmas» da lista (uma turma, duas como «PL9 e TP1», nenhuma como vazio), o login e o `capturar` nas 10 UCs da lista. Por provar: um «Gravar» real, o que o site devolve a seguir, as mensagens de erro, e se a lista se atualiza logo; como a página deixa escolher duas turmas da mesma UC (C1.9); o que significa o estado «desconhecido» das 5 UCs que o `capturar` não soube classificar; e capturas de uma UC «sem vagas» e de uma fechada (as 5 classificadas estavam todas «inscricoes_abertas»).
- Prazo: o 1.º semestre fecha a 30-11-2026 às 10:00; a captura real (G-2) tem de estar feita até lá.

## Next up

**Open decisions** (propostas da ronda 10, no ROADMAP): **D20** depois de uma gravação sem confirmação a UC fica «incerta» e a opção seguinte só se tenta na ronda seguinte, depois de reconciliar com a lista (sugestão: sim; mais seguro se a lista demorar a atualizar); **D21** se a lista provar que nada foi gravado, recomeça pela 1.ª opção, com o limite de 3 por UC a sobreviver a reinícios e um reinício depois do clique a contar como uma (sugestão: sim); **D22** um registo antigo com `desistir` passa a «incerta» e só se regrava depois de o dono verificar à mão e apagar o registo (sugestão: sim). **Task** (depois das decisões): C1.2, a parte que falta: ler a lista antes da PRIMEIRA gravação de cada UC e, se já está na turma alvo, dar a UC por concluída. Notado fora da tarefa: (1) a lógica de conflitos de horário continua repetida em `executarInscricao` e `executarInscricaoPorPerfis`; (2) `config.example.json` ainda não mostra `perfis`; (3) por provar no site real: duas turmas numa só gravação, se as turmas já inscritas aparecem pré-marcadas e se a lista se atualiza logo (G-4); (4) `processarTodasSequencialmente` só está coberta pelo fumo contra o mock, não por um teste automático; (5) o ponto «depois de uma gravação sem sucesso o ciclo ainda podia gravar até 3 vezes» da ronda 9 fica resolvido pela reconciliação.

## Gates

A gate is a step only the owner can do (a review, a release, a run on another machine). The agent never marks one done.

| Gate | What | State |
| --- | --- | --- |
| G-1 | Correr `npm run preflight -- --login` com um config do 1.º semestre e confirmar a leitura da coluna «Turmas» (até 30-11) | closed by the owner, 2026-11-24 (his instruction; evidence in the notes, round 8) |
| G-2 | Correr `npm run capturar` nas páginas reais, com a coluna «Inscrever» aberta (até 30-11, 10:00); guardar `capturas/` em segurança | closed by the owner, 2026-11-24 (his instruction; 10 UCs captured, 0 errors; where `capturas/` is kept is the owner's to confirm) |
| G-3 | Mudar a palavra-passe do InforEstudante; não enviar `.env` e `auth.json` em zips | open |
| G-4 | Rever a primeira evidência de uma gravação real (se D1 a permitir) | open |
| G-5 | Go/no-go do dia D | open |
