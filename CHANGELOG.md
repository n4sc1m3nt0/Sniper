<!-- CHANGELOG_FINGERPRINT: seq=9 file=INFORESTUDANTE_BOT_PROJECT_STATUS-9.md app_sha256_12=a02f2d3847da changelog_sha256_12=a02d314e8b4f (bump-round.mjs: app hash CHANGED, changelog hash recomputed) -->
# Changelog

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
