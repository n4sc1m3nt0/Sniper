<!-- CHANGELOG_FINGERPRINT: seq=21 file=INFORESTUDANTE_BOT_PROJECT_STATUS-21.md app_sha256_12=785af705d851 changelog_sha256_12=9619e89961b5 (bump-round.mjs: app hash CHANGED, changelog hash recomputed) -->
# Changelog

## Round 21 — C2.3: comparação estrutural com fixtures (v2.0.21)

- `npm run deriva` compara o estado e a estrutura das tabelas de turmas com a fixture anonimizada correspondente: cabeçalhos, linhas, células, controlos de inscrição e avisos de vaga.
- A análise da fixture é local e bloqueia pedidos externos; a página atual só é consultada em leitura, sem submeter formulários nem guardar HTML. Divergências são resumidas sem imprimir a página.
- Testes locais em Chromium confirmam tolerância a espaçamento e deteção de coluna acrescentada. Não executei `npm run deriva` contra a conta real.

## Round 20 — C2.2: verificação completa num comando (v2.0.20)

- `npm run check` executa a suite completa (145 testes), os testes end-to-end do mock (33), a consistência da ronda e o manifesto Chicla; depois verifica a sintaxe de todos os ficheiros `.js` e `.mjs` do projeto.
- O runner interrompe na primeira etapa que falhar e indica qual foi. Os testes do próprio runner confirmam a ordem, a interrupção e a exclusão de artefactos da verificação de sintaxe.
- `npm run check` passou; não executei inscrições nem acessei o site real.

## Round 19 — C2.1: replay de fixtures e cenários do mock (v2.0.19)

- Novo `mock/replay.js` serve fixtures HTML/JSON anonimizadas por identificador curto; o modo `MOCK_MODO=replay` só expõe `/replay/<id>` e recusa POSTs, incluindo gravações.
- O mock gerado ganhou cenários para resposta ambígua, atraso de gravação, HTML com espaços, coluna extra, feed vazio, `className` alternativo, pedido duplicado e salto de relógio. `sessao-ao-gravar` já cobria a expiração durante a gravação.
- Novo `test/mock-replay.test.js`: resolução restrita, igualdade com fixtures e integração local que confirma isolamento e bloqueio de gravações. 3 testes passam; não acessei o site real nem executei o bot contra uma conta.

## Round 18 — C1.8: medir latência e limitar o ritmo de pedidos (v2.0.18)

- Novo `src/latencia.js`: regista uma métrica por UC entre a deteção de inscrições abertas e o primeiro POST para `inscrever.do`/`gravar.do`; grava JSON em `debug/latencias/` (fora de entregas).
- Novo `src/limitePedidos.js`: limita todos os pedidos do browser a 2/s por omissão, com valor máximo configurável de 10/s em `INFORESTUDANTE_MAX_PEDIDOS_POR_SEGUNDO`; a rota é instalada antes da primeira navegação.
- `src/inscrever.js`: associa a UC ativa ao pedido, marca a abertura classificada e guarda as métricas no fim. Teste de contrato usa o formulário da fixture real 04.
- `test/latencia.test.js` e `test/sequencial.test.js`: 6 testes novos. A mutação que removeu o intervalo fez o teste de ritmo falhar. `npm test`: 140 testes passam em Node 26 (macOS). Não executei inscrições nem acessei o site real.

## Round 17 — C1.7: heartbeat e alarme de silêncio (v2.0.17)

- Novo `src/heartbeat.js`: envia ping inicial em T-60 e heartbeat a cada 60 segundos para Healthchecks.io; no fim sinaliza sucesso e pausa o check, ou sinaliza falha se a execução terminar sem sucesso. URLs, API key e endpoint nunca são escritos no log.
- `src/agendar.js` e `src/pontosControlo.js`: heartbeat ativo durante verificações e inscrição; os subprocessos de preflight/verificar/deriva passam a assíncronos para manter o timer a correr.
- `.env.example`, `docs/HEARTBEAT.md` e README: campos do `.env` e configuração externa com ntfy. O serviço alerta se o heartbeat deixa de chegar; o setup da conta/canal fica para o dono (G-6).
- `test/heartbeat.test.js` e `test/checkpoints.test.js`: 7 testes novos sobre arranque, periodicidade, falha, pausa e bloqueio. Não enviei pings reais nem configurei conta Healthchecks; não executei `agendar` nem acessei o site.

## Round 16 — C1.6: proteger o host macOS durante a execução (v2.0.16)

- Novo `src/hostGuard.js`: valida macOS, corrente, servidor acessível, pelo menos 250 MB livres e `caffeinate` em qualquer ponto da cadeia de processos; falha fechado se não conseguir medir.
- `src/agendar.js`: confirma o host na inicialização e nos três pontos de controlo; falha fechado se não sincronizar com o relógio HTTP. Enquanto espera, compara relógio de parede com relógio monotónico e interrompe se divergir mais de 5 segundos.
- Novo `docs/pt.inforestudante.bot.agendar.plist`: LaunchAgent com `caffeinate`, `KeepAlive` apenas para saídas com erro e espera de 10 segundos. A documentação explica as verificações e a instalação; não instalei o serviço.
- `test/host.test.js` e `test/agendar.test.js`: 7 testes novos. A mutação que ignorava a condição `caffeinate` fez o teste correspondente falhar. `npm test`: 127 testes passam em Node 26 (macOS); `plutil -lint` passou. Não executei `agendar` nem acessei o site real.

## Round 15 — C1.5: go/no-go automático antes da inscrição (v2.0.15)

- Novo `src/pontosControlo.js`: coordena verificações em série a T-60, T-10 e T-2; corre `preflight --login`, `verificar` e `deriva`, envia push verde/vermelho por ponto e falha fechado se uma verificação ou notificação falhar.
- Novo `src/deriva.js` e `npm run deriva`: compara a classificação visível da UC com a fixture real anonimizada correspondente. A comparação é limitada à classificação de estado e não inspeciona todo o HTML.
- `src/agendar.js`: só inicia `inscrever.js` depois dos três pontos verdes; se T-2 falhar ou acabar depois da hora-alvo, não inicia a inscrição.
- `test/checkpoints.test.js` e `test/deriva.test.js`: 5 testes novos. A mutação que ignorava falhas fez 2 testes falhar. `npm test`: 120 testes passam em Node 26 (macOS). Não corri verificações contra o site real nem gravei.

## Round 14 — C1.4: classificação e resposta a recusas do servidor (v2.0.14)

- `src/inscrever.js`: uma recusa explícita por falta de vaga volta a UC para `pendente` e tenta a próxima opção na mesma ronda. Um redirecionamento para login é classificado como sessão expirada; conflito explícito interrompe a UC. Respostas ambíguas ou 5xx continuam `incerta` e seguem a reconciliação da C1.1.
- `src/maquinaEstados.js`: permite `gravada → pendente` só com sinal explícito de recusa do servidor ou quando a gravação foi parcial; o sinal de autorização não fica guardado.
- `mock/servidor.js`: cenário `sessao-ao-gravar`. `test/perfis.test.js` cobre falta de vaga, sessão expirada e a recusa segura de tentar combinações às cegas em formulários com vários perfis; `test/estados.test.js` cobre a nova transição.
- Os testes novos falharam antes do código; uma mutação que removeu o tratamento de vaga esgotada fez o teste de fallback falhar. `npm test`: 115 testes passam em Node 26 (macOS). Só mock e páginas falsas; não acessei o site real nem gravei. Gate G-4 continua aberto.

## Round 13 — C1.3: evidência antes e depois de cada gravação (v2.0.13)

- Novo `src/evidencia.js`: guarda HTML e screenshot antes/depois de cada envio real de «Gravar», além de um JSON com a fase HTTP, caminho da resposta POST, URL final sem query string e mensagens visíveis. Os ficheiros ficam em `debug/evidencias-gravacao/`, já excluído das entregas.
- `src/inscrever.js`: as rotas de `opcoes` e `perfis` capturam a evidência, com o registo «gravada» persistido antes do primeiro screenshot. A captura só corre fora de DRY_RUN; se a captura anterior falhar, não envia o formulário.
- `test/evidencia.test.js` testa os ficheiros e a ordem antes/clique/depois com página falsa; `test/perfis.test.js` protege as duas integrações. Os testes de evidência falharam antes do código e a remoção temporária da captura posterior fez o teste ficar vermelho.
- `npm test`: 111 testes passam em Node 26 (macOS). Usei somente páginas falsas e o mock; não acessei o site real e nada foi gravado. Gate G-4 continua aberto.

## Round 12 — C1.2: reconciliação antes da primeira gravação (v2.0.12)

- `src/inscrever.js`: antes da primeira gravação de uma UC, lê a coluna «Turmas» na lista. Se as opções alvo já estiverem inscritas, confirma a UC sem abrir outro formulário nem gravar. Para `perfis`, confirma quando todos os tipos alvo já estão presentes; se só alguns estiverem, conserva-os como parcial para a rota atual tratar os tipos em falta. Se não conseguir ler a lista ou encontrar turmas fora da configuração, não grava por segurança.
- `test/perfis.test.js`: dois cenários novos no mock, opções e `perfis` já inscritos. Ambos foram vistos falhar antes do código e voltaram a falhar quando removi temporariamente a reconciliação.
- `npm test`: 109 testes passam em Node 26 (macOS). Não corri nada no site real; nada foi gravado. Gate G-4 continua aberto.

## Round 11 — arrumação das notas da ronda 10 (v2.0.11)

- Decisões **D20, D21 e D22** (ronda 10) confirmadas pelo dono com `ok` às três sugestões; registadas no ROADMAP. Sem código novo por causa delas: o código da ronda 10 já as implementa.
- Pedido do dono: tratar primeiro do que a ronda 10 notou fora da tarefa (sem a parte do site real, que é a G-4).
- `src/inscrever.js`: a verificação de conflitos de horário das opções de reserva estava repetida em `executarInscricao` e `executarInscricaoPorPerfis`; passou para uma só função, `saltarPorConflito` (exportada, com o fornecedor de eventos injetável para os testes). Comportamento igual; só as mensagens de log do caso «não consegui ler o horário» ficaram com o mesmo texto nas duas rotas.
- `config.example.json`: ganhou uma 2.ª UC com `perfis` (TP e PL), ainda com `PREENCHER`, por isso continua a recusar-se a correr sem ser preenchido.
- Testes novos (16): `test/conflitos-reserva.test.js` (6), `test/config-exemplo.test.js` (3), `test/sequencial.test.js` (7: `processarTodasSequencialmente` com página falsa e navegação substituída; idempotência, UC «incerta» confirmada pela lista sem gravar, desistência após 3 gravações, uma UC a desistir não trava as outras, abortar, abortar com UC «incerta» não a rebaixa para «falhada», tempo esgotado). Os de conflitos e de config foram vistos falhar antes do código. Os 7 de `sequencial` cobrem código que já existia, por isso passaram logo; para provar que protegem estraguei o código de propósito em 5 sítios (sem idempotência, desistir não sai da lista, sucesso não sai da lista, abortar rebaixa «incerta», motivo do sinal perdido) e todos ficaram vermelhos; 2 mutações da função de conflitos (não saltar, não saltar por segurança) também. Primeira versão do teste prendia-se ao tempo limite de 60 s numa mutação; o limite do teste passou a 3 s para falhar depressa.
- `test/regressions.test.js`: o guarda que lia o código de `executarInscricao` à procura de `avaliarOpcaoReserva(` passa a exigir `saltarPorConflito(` antes de `selecionarTurma(` e `avaliarOpcaoReserva(` na função comum (a garantia é a mesma).
- 107 testes (91 + 16) a passar em Node 22 (Linux). Não corri nada no site real; nada gravado; não corri em macOS nem em Node 18/20; não repeti o fumo contra o mock nem o `ensaio-caos` fora do `npm test`.
- Passa das 200 linhas só por causa dos testes: cerca de 30 linhas acrescentadas e 36 retiradas em `src/inscrever.js`, 7 em `config.example.json`, 215 de testes.

## Round 10 — C1.1: máquina de estados por UC, persistida (v2.0.10)

- Novo `src/maquinaEstados.js` (puro, sem I/O): fases `pendente → selecionada → gravada → confirmada | incerta | falhada` e as transições permitidas; qualquer outra é recusada com erro. `incerta → pendente` e `→ confirmada` (e `pendente → confirmada`) só com `reconciliada: true`, a prova de que a lista foi lida. `gravada → pendente` só serve para um parcial (com `turmas` e `faltam`).
- `src/estado.js`: `registarFase` (valida a transição e guarda; `selecionada` fica só em memória, para não custar uma escrita na janela entre marcar e clicar). `carregarEstado` trata uma `gravada` encontrada no arranque como `incerta` (conta como uma gravação sem confirmação) e uma `selecionada` como `pendente`. Registos antigos, sem fase, lêem-se com prudência (`sucesso` → confirmada; `desistir` → incerta; o resto → pendente). `resultadoConcluido` olha para a fase.
- `src/inscrever.js`: a fase `gravada` é escrita ANTES do clique em «Gravar» (gancho passado a `clicarConfirmar`, nas duas rotas). Depois de uma gravação que não se confirma a UC fica `incerta` e a chamada acaba aí (antes passava logo à opção seguinte); `reconciliarIncerta` lê a lista no início da ronda seguinte: todas as turmas lá → `confirmada` (ou parcial) sem gravar; nenhuma → volta a `pendente` e pode gravar; só parte (ou lista ilegível, ou registo antigo sem turmas) → não grava. O parcial (`PARCIAIS`) e o contador das 3 gravações sem confirmação passam a viver em `estado.json` (`parcial`/`turmas`/`faltam`, `gravacoesSemConfirmacao`). Novo `fecharResultado` (o resultado traz `fase`), exportado com `processarTodasSequencialmente` e `clicarConfirmar`; `PARCIAIS` deixou de existir.
- `src/estado-cli.js`: mostra a fase e avisa das UCs `incerta`.
- Testes: `test/estados.test.js` (11, só a máquina e a persistência) e 8 novos em `test/perfis.test.js` (reinício a meio com e sem gravação feita, lista com metade das turmas, parcial que sobrevive a um reinício, não tenta a 2.ª opção sem reconciliar, `gravada` no disco no instante do pedido «Gravar» via `page.route`, o gancho corre antes do clique). Todos vistos falhar antes do código. Mutações apanhadas: `reconciliarIncerta` a não bloquear; `gravada` escrita depois do clique (só depois de acrescentar o teste do pedido); rota de perfis sem o gancho; máquina a deixar `incerta → pendente` sem reconciliar; tentar logo a opção seguinte. O harness de `perfis.test.js` passou a usar um `estado.json` real numa pasta temporária.
- 91 testes (72 + 19) a passar em Node 22 (Linux). Fumo contra o mock com o `inscrever.js` real (2 execuções: grava uma vez, a 2.ª ignora por idempotência) e `npm run ensaio-caos`, ambos bem. Não corri nada no site real; nada gravado; não corri em macOS nem em Node 18/20.

## Round 9 — C1.9 fatia 2: gravação parcial e reconciliação (v2.0.9)

- `src/inscrever.js`: se um tipo (TP, PL) não tiver turma disponível, grava os outros e devolve `parcial` com `faltam` (a UC continua pendente e há um alerta). Na ronda seguinte reconcilia com a coluna «Turmas» da lista: não toca nas turmas já inscritas (nem as troca por uma preferida), só grava o tipo que falta, e antes de gravar confirma que as turmas já inscritas continuam marcadas na página; se não, não grava e desiste com aviso (falha fechado). Sem nenhuma turma disponível não grava nada. O parcial só vive em memória (o C1.1 vai persisti-lo); `inscrever.js` exporta também `PARCIAIS`.
- `mock/servidor.js`: cenário `nao-pre-marca` (turmas já inscritas sem a marca).
- `test/perfis.test.js`: 10 testes (3 novos de parcial/reconciliação, 1 de «nenhum tipo disponível»), vistos falhar antes do código. Mutações apanhadas: não reconciliar, não verificar a turma já inscrita, não guardar o parcial.
- 72 testes no total. Nada corrido no site real; nada gravado.
- Lapso meu a meio: o teste de reconciliação demorava minutos porque o auxiliar esperava 30 s por um link que não existia; corrigido.

## Round 8 — C1.9 fatia 1: UCs com uma turma por tipo (v2.0.8)

- Novo `perfis` na config (`src/config.js`): `{"TP": ["TP1", "TP2"], "PL": ["PL9"]}`, uma turma por tipo com alternativas por ordem. Validado (tipo em maiúsculas, turma do mesmo tipo, sem repetidas, sem `PREENCHER`, nunca com `opcoes` diferentes) e idempotente; preenche `opcoes` com todas as turmas para `preflight`, `verificar`, `otimizar` e `vigia`. Novo `perfisDaUC`.
- `src/inscrever.js`: `executarInscricaoPorPerfis`: escolhe uma turma por tipo (com a mesma verificação de conflitos das opções de reserva), grava UMA vez e só dá sucesso se a lista mostrar TODAS. Se um tipo não tiver turma disponível, não grava nada. `inscrever.js` já não arranca ao ser importado (`require.main`) e exporta `executarInscricao`, para ser testado.
- `mock/servidor.js`: um «Gravar» guarda várias turmas (uma por tipo); novo cenário `grava-so-uma`.
- `test/perfis.test.js` (7 testes, vistos falhar antes do código). Mutações apanhadas: gravar com um tipo em falta; dar sucesso com só uma turma confirmada (esta só depois de acrescentar o teste `grava-so-uma`).
- Mudei só a config e o mock; as ferramentas antigas e as UCs com `opcoes` não mudaram. 69 testes (62 + 7). Nada corrido no site real; nada gravado.
- Passa um pouco das 200 linhas: cerca de 140 de código e 130 de testes.

## Round 7 — só documentação: as 5 UCs «desconhecido» confirmadas (v2.0.7)

- Sem código novo. `APP_VERSION` 2.0.7. Os 62 testes da ronda 6 não foram corridos de novo: só mudou documentação.
- O dono confirmou que as UCs 06 a 10 são do 2.º semestre; 06, 07 e 08 já têm docentes e horários, 09 e 10 ainda não têm nada. `test/fixtures/real/README.md` e o estado atualizados.

## Round 6 — C0.2 fatia c: fixtures reais no repositório (v2.0.6)

- 21 fixtures anonimizadas (11 HTML e 10 feeds) guardadas em `test/fixtures/real/`, sem `.DS_Store` nem `__MACOSX/`, com `README.md` a dizer o que é cada uma.
- Novo `test/fixtures-reais.test.js` (4 testes): 21 ficheiros e sem lixo de sistema; sem emails, sessão, `args` reais, números de 10 dígitos nem imagens reais; feeds com JSON válido; o detetor apanha cada tipo de fuga. Visto falhar ao plantar um email numa fixture.
- As 5 UCs «desconhecido» (06 a 10) estudadas com o classificador do projeto: 06 a 08 têm turmas e «Vagas» mas não têm coluna «Inscrever» (semana de fev. de 2027, provavelmente 2.º semestre, por confirmar); 09 e 10 não têm tabela de turmas. Ver `test/fixtures/real/README.md`.
- Sem alterações em `src/`. Não corri nada contra o site real nem gravei nada.

## Round 5 — só documentação: D13, D14, princípio 7 e C3.8 (v2.0.5)

- Sem código novo. `APP_VERSION` 2.0.5.
- ROADMAP: D13 (tarefa seguinte: C0.2 fatia c, depois C1.9) e D14 (interface interativa só depois do núcleo) confirmadas pelo dono; princípio 7 (o núcleo não escreve no terminal nem lê argumentos; no dia D o bot corre sem interface); cartão C3.8 (interface de terminal interativa, com React Ink ou uma biblioteca de perguntas mais leve; absorve C3.2 e a parte interativa de C0.6 e C3.5).
- Estado: sem decisões em aberto; próxima tarefa C0.2 fatia c.

## Round 4 — só documentação: G-1 e G-2 fechados, C0.6 e C1.9 (v2.0.4)

- Sem código novo. `APP_VERSION` 2.0.4.
- G-1 e G-2 fechados pelo dono a 2026-11-24, depois de correr no site real o `preflight --login`, o `capturar` (10 UCs, 0 erros) e o `anonimizar`. A evidência fica em `docs/NOTAS-DE-DESENVOLVIMENTO.md` (ronda 8). G-3, G-4 e G-5 continuam abertos.
- ROADMAP: C0.6 (anonimizador automático: docentes descobertos nas páginas, nome e número fora da linha de comandos, verificação por palavras inteiras) e C1.9 (UCs com mais de uma turma: hoje o bot só inscreve numa turma por UC).
- README: `npm run anonimizar` na tabela de comandos.
- 21 fixtures anonimizadas revistas (0 resíduos); ainda não estão no repositório (C0.2 fatia c).

## Round 3 — anonimizador e decisões D9 a D12 (v2.0.3)

- Novo `src/anonimizar.js` (`npm run anonimizar -- <pasta de capturas> --nome ... --numero ... [--docente ...]`): lê o HTML e os feeds JSON de uma pasta de `capturas/` e escreve versões anonimizadas em `test/fixtures/real/` (ou em `--saida`). Troca nome e número do aluno, nomes de docentes («Docente N»), `src` de `<img>` e `data:` base64, e o valor de `args=` nos URLs; os ids ficam como estão (D12). Não copia PNG nem `MANIFESTO.json`.
- Falha fechado (D11): se depois de anonimizar restar nome, número, algo com forma de email ou um número de 10 dígitos (ou um feed ficar com JSON inválido), não escreve nada e diz ficheiro, tipo e linha, sem imprimir o valor. A pasta de saída não pode ficar dentro da de origem.
- `test/anonimizar.test.js` (9 testes, vistos falhar antes do código). Quatro mutações apanhadas: tirar a recusa, o `args`, a troca do número, a procura de emails.
- Limite conhecido: os docentes têm de ser dados com `--docente` (ainda não há HTML real para ver onde aparecem); a deteção automática fica para depois da captura real, com teste contra fixture real.
- ROADMAP: D9 a D12 confirmadas; C0.2 fatia b feita.

## Round 2 — `npm run capturar` e decisões D1 a D8 (v2.0.2)

- Novo `src/capturar.js` (`npm run capturar`, só leitura): por cada UC da lista guarda o HTML, um screenshot e o feed de horários tal como o servidor o devolve, em `capturas/AAAA-MM-DD_HHMMSS/`, com `MANIFESTO.json` (estado de cada página) e `LEIA-ME.txt`. Não precisa do `config.json`; `--uc`, `--semanas` e `--pausa` (mínimo 500 ms).
- `src/horarios.js`: `obterFeedBruto` extraído de `obterEventos` (comportamento igual).
- `test/capturar.test.js` (7 testes): auxiliares, leitura dos nomes na estrutura real da lista, ensaio contra o mock (não grava nada) e um teste que garante, no código, que o `capturar` não tem nenhuma forma de marcar ou gravar (testado com uma mutação: acrescentar `.check()` fá-lo falhar).
- `capturas/` fica fora do git e de qualquer entrega (`.gitignore`, `chicla.policy.json`, `CLAUDE.md` regra 2).
- ROADMAP: D1 a D8 confirmadas; C0.2 fatia a feita.

## Round 1 — Chicla instalado no projeto (v2.0.1)

- `chicla` (0.4.0) instalado como devDependency; `chicla init` criou `CLAUDE.md`, `AGENTS.md`, o ficheiro de estado, `CHANGELOG.md`, `version.mjs` e `FILES.manifest`.
- `CLAUDE.md`: secção 5 com as regras deste projeto (nunca gravar a sério sem pedido, segredos, fixtures anonimizadas, «incerto» não é «falhou», ritmo moderado, idioma).
- `chicla.policy.json`: `auth.json`, `estado.json`, `config.json` (tem o tópico privado do ntfy), `screenshots/`, `debug/` e `.idea/` ficam fora de qualquer entrega.
- `ROADMAP.md`: o roadmap de 23/11 passa para o repositório (marcos M0 a M2, cartões C0.1 a C4, decisões D1 a D8, gates G-1 a G-5).
- A base é o zip do projeto de 23/11 mais a correção da confirmação (lê a coluna «Turmas» da lista, limite de 3 gravações sem confirmação, `preflight --login` mostra a coluna); `APP_VERSION` continua a partir do `package.json` 2.0.0.
