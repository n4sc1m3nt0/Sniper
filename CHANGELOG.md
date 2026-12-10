<!-- CHANGELOG_FINGERPRINT: seq=375 file=SNIPER_PROJECT_STATUS-375.md app_sha256_12=43273a16985f changelog_sha256_12=414c4b8e190f (bump-round.mjs: app hash unchanged, changelog hash recomputed) -->
# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-38-49.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-50-61.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-62-94.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-95-106.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-107-120.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-121-135.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-136-147.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-148-148.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-149-149.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-150-151.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-152-163.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-164-164.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-165-176.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-177-188.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-189-189.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-190-201.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-202-236.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-237-237.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-238-238.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-239-239.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-240-258.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-259-273.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-274-274.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-275-275.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-276-276.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-277-288.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-289-300.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-301-315.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-316-327.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-328-339.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-340-351.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-352-365.md`

## Round 375 — C5.4c-1: os registos do agendador e da execução a 0600 (v2.0.375)

O dono disse `instala npm chicla e avança` (sem decisões abertas; tarefa do «Next up»; nenhum gate marcado). AN-M2, parte 2a, da auditoria da R369.

- **`src/escritaPrivada.js`:** `anexarPrivado(ficheiro, texto)`: continua a ser um `appendFileSync` por linha (a velocidade é objetivo do produto, regra 5), com `mode: 0o600` na criação; um registo que já existia a 644 fecha-se uma vez por ficheiro; um rodado ou apagado a meio nasce outra vez a 0600.
- **`src/agendar.js`:** `criarLog` e o que o filho `inscrever` diz (`encaminharFluxo`) escrevem o `agendador.log` por `anexarPrivado`.
- **`src/inscrever.js`:** `outputs/execucao-*.log` por `anexarPrivado`; `outputs/` fechada a 0700 por `garantirPastaPrivada`.
- **`test/escrita-privada-registos.test.js` (novo, 6):** vistos a falhar antes (6 vermelhos); mutantes vermelhos: sem o `chmod` de um registo antigo (2), `append` sem `mode` (1), `encaminharFluxo` de volta ao `appendFileSync` (2), `inscrever.js` sem a pasta privada (1).
- **Corrido:** `npm run check` inteiro verde; raiz 1044/1044; `tsc` limpo. **Não corrido:** os testes da `cli/` (não mexida), o macOS, uma corrida do `inscrever` com o browser e o modo dos registos no Mac (G-29, do dono), o CI.
- **Notado, não mexido (C5.4c-2):** `debug/latencias/` (`inscrever.js`), `diagnostico-*.zip` (`diagnostico.js`), o `teste-fluxo-*.log` do ensaio na raiz (`testarFluxoSemelhante.js`), e `resultado-*.json` e `pedidos-*.json` (escritos a 644, mas dentro de `outputs/`, que passa a 0700 depois de uma corrida do `inscrever`).

## Round 374 — C5.4b: o HTML de depuração e as capturas de ecrã a 0600, em pastas a 0700 (v2.0.374)

O dono disse `ok` (a tarefa seguinte; CLAUDE.md §1b; nenhum gate marcado). AN-M2, parte 1, da auditoria da R369.

- **`src/escritaPrivada.js`:** `garantirPastaPrivada(pasta)` (cria a 0700 e fecha uma pasta antiga a 755); `escreverPrivado` aceita texto ou bytes.
- **`src/nucleo.js`:** `guardarHtml` e `guardarScreenshot` usam o ajudante; o PNG vem de `page.screenshot({ fullPage: true })` **sem `path`**; uma captura falhada continua a não derrubar a inscrição.
- **`test/escrita-privada-nucleo.test.js` (novo, 6):** vistos a falhar antes; mutantes vermelhos: HTML com `writeFileSync`, `screenshot` com `path`, pasta criada à antiga.
- **Corrido:** `npm run check` inteiro (raiz 1038/1038, mock 36/36, `tsc` limpo). **Não corrido:** os testes da `cli/` (não mexida), o macOS, um login real (G-29, do dono), o CI.
- **Notado, não mexido:** `debug/latencias/` (`inscrever.js:575`) e os restantes registos ficam na C5.4c.

## Round 373 — C5.4a-2: os cinco sítios que faltavam guardam o `auth.json` a 0600 (v2.0.373)

O dono disse `ok` (**D381 aceite**; CLAUDE.md §1b; nenhum gate marcado). Fecha a C5.4a e a AN-M1.

- **`src/capturar.js`, `exportarPagina.js`, `listarTurmas.js`, `testarFluxoSemelhante.js`, `verificar.js`:** `guardarSessao(contexto)` em vez de `storageState({ path: 'auth.json' })` (uma linha e um `require` cada, sem mudar mais nada).
- **`test/escrita-privada.test.js` (7):** a lista de ficheiros com `storageState({ path })` passa a ser vazia e cada um dos cinco tem de chamar `guardarSessao`; visto a falhar antes (2 vermelhos) e um mutante vermelho (`verificar.js` de volta ao código antigo).
- **Corrido:** `npm run check` inteiro (raiz 1032/1032, mock 36/36, `tsc` limpo). **Não corrido:** os testes da `cli/` (não mexida), o macOS, um login real (G-29, do dono), o CI.

## Round 372 — C5.4a-1: o `auth.json` passa a 0600 no `inscrever` e nasce o ajudante de escrita privada (v2.0.372)

O dono disse `ok` (a tarefa seguinte, CLAUDE.md §1b; nenhum gate marcado). Primeira fatia da C5.4 (AN-M1 da auditoria da R369).

- **`src/escritaPrivada.js` (novo):** `escreverPrivado(destino, texto)` (temporário `wx` a 0600, `fsync`, `rename`, `fsync` da pasta; um ficheiro que já existia a 644 fica a 0600) e `guardarSessao(contexto, destino)`, que pede `storageState()` **sem `path`** (o Playwright escreve com a máscara do sistema) e grava pelo ajudante.
- **`src/inscrever.js`:** guarda a sessão com `guardarSessao(context)`.
- **`test/escrita-privada.test.js` (novo, 6):** vistos a falhar antes (módulo em falta); mutantes vermelhos: temporário a 644, `guardarSessao` com `path`, `inscrever.js` de volta ao `storageState({ path })`. O último teste fixa a lista dos cinco ficheiros que ainda chamam `storageState({ path })`.
- **Achado fora do relatório:** são seis os sítios com o defeito, não um. Os outros cinco ficam na C5.4a-2 (D381, por aceitar).
- **Corrido:** `npm run check` inteiro (raiz 1031/1031, mock 36/36, `tsc` limpo). **Não corrido:** os testes da `cli/` (não mexida), o macOS, um login real (o modo 0600 viu-se só com ficheiros de teste), a CLI num Terminal.app (G-24), o CI.

## Round 371 — só docs: D373 e D376 respondidas (v2.0.371)

Perguntadas à parte (mudam regras do projeto, CLAUDE.md §1b), o dono disse `ok`: **D373 aceite** (arquivar o ficheiro de estado com `chicla archive --keep N`, fatia C5.4l) e **D376 aceite** (ficheiro «já vi as boas-vindas» em `chicla.policy.json`, fatia C5.5h). Registadas no `ROADMAP.md` e no estado. Só docs: nenhum código mexido; sem decisões abertas.

## Round 370 — só docs: o plano de correção das duas auditorias da R369 (v2.0.370)

O dono entregou as duas auditorias à 2.0.369 (núcleo e CLI/UX; só leitura, contra o mock e as fixtures) e pediu o plano no roadmap; depois disse `ok` às onze decisões. Nenhum código mexido.

- **`ROADMAP.md`:** cartões C5.4 (núcleo, C5.4a a C5.4l), C5.5 (CLI e UX, C5.5a a C5.5m) e C5.6 (auditoria de seguimento); riscos R11 a R13; Fase 9 com a ordem das rondas; gates G-29 a G-32 (do dono, por fazer); entrada R370. Siglas dos achados: AN-M1... e AC-U1... (para não colidirem com as B, N e U antigas).
- **`docs/AUDIT-NUCLEO-RONDA-369.md` e `docs/AUDIT-CLI-UX-RONDA-369.md` (novos):** os dois relatórios, tal como foram entregues.
- **Decisões:** D370 a D372, D374, D375, D377 a D380 aceites com `ok`; **D373 e D376 por perguntar à parte** (mudam regras do projeto). A D374 revoga em parte a D96.
- **Achados com decisão antiga contra:** AC-U1 (D96; parte-se em C5.5c e C5.5d), AC-U4 (D191, D303; reproduzir primeiro), AC-U2 (D316), AN-B3 (a validação do tópico não pode impedir o arranque).
- **Corrido:** `npm run check` inteiro (raiz 1025/1025, mock end-to-end, `tsc`, coerência). **Não corrido:** os testes da `cli/` (não mexida), o macOS, a CLI num Terminal.app (G-24, do dono), o CI.

## Round 369 — só docs: D369 respondida (v2.0.369)

O dono disse `ok` (CLAUDE.md §1b; nenhum gate marcado). **D369 aceite (não por agora):** o bloco «gravar, ler a resposta, decidir» fica repetido nas duas rotas; só se junta mais tarde, com um teste que compare as duas, e só se o dono o pedir. Registada no `ROADMAP.md` e no estado. Só docs: nenhum código mexido; a suite da raiz (1025) e o `npm run check` correm no fecho.

## Round 368 — a rota das `opcoes` sai de `executarInscricao` para `src/inscricaoPorOpcoes.js` (v2.0.368)

O dono disse `ordena a lista de melhorias e avança` (sem decisões abertas; nenhum gate marcado). Lista ordenada na entrada R368 do `ROADMAP.md`; a tarefa foi a primeira, a rota das `opcoes`, a que fecha a divisão de `inscrever.js`. Sessão seguida à R367 (`chicla bump-round --verify` e `check-manifest` já limpos).

- **`src/inscricaoPorOpcoes.js` (novo):** `executarInscricaoPorOpcoes` movida sem mudar a lógica (o corpo é o mesmo; só ganhou `deps` como primeiro argumento e a desestruturação no início). `criarRotaPorOpcoes({...})` recebe de `inscrever.js` o que só ele sabe fazer, como `criarRotaPorPerfis` (R367), sem dependência circular.
- **`src/inscrever.js`:** 674 → 601 linhas. `executarInscricao` fica só com as duas reconciliações e a escolha da rota (`perfis` ou `opcoes`). Saíram três imports que deixaram de ser usados (`criarEvidenciaGravacao`, `decidirRespostaDoGravar`, `linhaDaRespostaDoServidor`).
- **Testes:** `test/inscricao-por-opcoes.test.js` (12: simulação, gravação real, gravou sem confirmar fica «incerta» e não tenta a opção seguinte, máximo já atingido, turma indisponível, vaga esgotada tenta a seguinte e reentra, vaga esgotada em todas, UC que não reabre, conflito do servidor, conflito de reserva, sem dependência circular, `dryRun` ligado a `DRY_RUN`), vistos a falhar antes (módulo em falta). Os testes que liam o texto de `executarInscricao` leem agora o módulo novo (`perfis`, `resposta-do-gravar`, `conflitos-reserva`, `regressions`, `sem-limite-de-pedidos`, `saidas`). Mutantes vermelhos: ignorar a simulação, o máximo, a recusa do servidor, `dryRun: false` em `inscrever.js` e tentar a opção seguinte depois de «incerta»; ficheiros restaurados.
- **Corrido:** ver o estado da ronda. **Não corrido:** a `cli/` (não mexida), o macOS, a CLI num Terminal.app (G-24, do dono), o CI. Nada gravado a sério (regra 1).
- **Notado, não mexido:** as duas rotas ainda repetem o bloco «gravar, ler a resposta, decidir» (cerca de 25 linhas cada); juntá-lo mexia no caminho que grava a sério, por isso fica como proposta (D369, abaixo no estado), não feita.

## Round 367 — a rota dos `perfis` sai de `inscrever.js` para `src/inscricaoPorPerfis.js` (v2.0.367)

O dono disse `instala npm chicla e avança` e, às duas decisões abertas, `ok` (**D367 = A** e **D368** aceites; CLAUDE.md §1b; nenhum gate marcado). `npm ci` sem vulnerabilidades (`chicla` 0.4.0); `bump-round --verify` e `check-manifest` limpos à chegada (677/677); a suite da raiz passou 1006/1006 duas vezes antes de mexer.

- **`src/inscricaoPorPerfis.js` (novo):** `executarInscricaoPorPerfis` movida sem mudar a lógica (o corpo é o mesmo; só ganhou `deps` como primeiro argumento e a desestruturação no início). `criarRotaPorPerfis({...})` recebe de `inscrever.js` o que só ele sabe fazer (`dryRun`, `registar`, `selecionarTurma`, `clicarConfirmar`, `confirmarSucesso`, `saltarPorConflito`, `reentrarNaUC`, `categoriaDaResposta`, `registarRecusaDoServidor`, `alertarUmaVez`, `herdar`, `gravacoesSemConfirmacao` e o máximo e o motivo das gravações sem confirmar), para o módulo novo não importar `inscrever.js`. Deixa de haver o valor por omissão `ciclo = cicloEmMemoria()` nesta rota: `executarInscricao` passa sempre o ciclo.
- **`src/inscrever.js`:** 806 → 674 linhas; cria `executarInscricaoPorPerfis` com `criarRotaPorPerfis`, com `dryRun: DRY_RUN`. Saiu o import `codigoDoPerfilNaLista`, que deixou de ser usado ali.
- **Testes:** `test/inscricao-por-perfis.test.js` (7: simulação não confirma, gravação real confirma, gravou sem confirmar fica «incerta» e desiste no máximo, máximo já atingido não mexe na página, recusa do servidor por conflito de horário, sem dependência circular, `dryRun` ligado a `DRY_RUN`), vistos a falhar antes (módulo em falta). Os testes que liam o texto de `inscrever.js` passam a ler também o módulo novo (`perfis`, `resposta-do-gravar`, `conflitos-reserva`, `regressions`, `turma-na-lista`, `sem-limite-de-pedidos`, `saidas`), para os «nunca» não passarem em vazio. Mutantes vermelhos: ignorar a simulação, ignorar o máximo, ignorar a recusa do servidor e ligar `dryRun: false` em `inscrever.js` (este só ficou vermelho depois de acrescentar o último teste); ficheiros restaurados.
- **Corrido:** ver o estado da ronda. **Não corrido:** a `cli/` (não mexida), o macOS, a CLI num Terminal.app (G-24, do dono), o CI. Nada gravado a sério (regra 1).
- **Notado, não mexido:** a «RegExp com `perfil` sem escape» da lista da R361 não é problema (o tipo já passa por `/^[A-Z]+$/` em `config.js`); o teste intermitente da R360 não reapareceu em duas corridas (uma fixada a um só CPU); `inscrever.js` tem 674 linhas; testes lentos (cerca de 2 minutos); CI sem Chromium (D201).

## Round 366 — o ciclo de rondas sai de `inscrever.js` para `src/cicloDeInscricao.js` (v2.0.366)

O dono disse `parte o ciclo` (sem decisões abertas; a «Próxima tarefa» da R365 sugeria exatamente isto; nenhum gate marcado). Sessão seguida à R365, sem nova instalação: `chicla bump-round --verify` e `check-manifest` limpos (674/674).

- **`src/cicloDeInscricao.js` (novo):** `processarTodasSequencialmente`, `recuperarSessaoSeNecessario` e `configurarTimeoutDaPagina`, movidos sem mudar a lógica. O que só `inscrever.js` sabe fazer (`executarInscricao`, `fecharResultado`, `fecharSemSucesso`, `alertarUmaVez`) entra por `criarCiclo({...})`, para o módulo novo não importar `inscrever.js` (sem dependência circular).
- **`src/inscrever.js`:** 971 → 809 linhas. `processarTodasSequencialmente` continua exportada com o mesmo nome e a mesma assinatura (R365), criada com `criarCiclo`; `main` usa `recuperarSessaoSeNecessario` do módulo novo. Saíram quatro imports que deixaram de ser usados (`resultadoConcluido`, `timeoutDaUC`, `pausaEntreRondas`, `classificarEstadoPagina`).
- **Testes:** `test/ciclo-de-inscricao.test.js` (3: o ciclo usa as dependências que recebe, a UC que desiste alerta uma vez, a sessão só é refeita no login), vistos a falhar antes (módulo em falta). `test/regressions.test.js` lê agora também o módulo novo (as verificações de texto do ciclo e do re-login). `test/sequencial.test.js` não mudou: passa tal como estava. Mutantes: tirar o `alertarUmaVez` do desistir e tirar o `fecharResultado` deixam um teste vermelho cada; ficheiro restaurado.
- **Corrido:** `npm run check` inteiro (sintaxe, `tsc`, testes da raiz 1006/1006, mock 36/36). **Não corrido:** a `cli/` (não mexida), o macOS, a CLI num Terminal.app (G-24, do dono), o CI. Nada gravado a sério (regra 1).
- **Escolha minha:** injeção por `criarCiclo` em vez de mover `fecharResultado`, `fecharSemSucesso` e `alertarUmaVez` também (são usados por `executarInscricao`; moveria muito mais do que o pedido).
- **Notado, não mexido:** `inscrever.js` ainda tem 809 linhas (a próxima divisão natural são as duas rotas de `executarInscricao` e `executarInscricaoPorPerfis`), testes lentos, CI sem Chromium (D201).

