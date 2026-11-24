<!-- CHANGELOG_FINGERPRINT: seq=4 file=INFORESTUDANTE_BOT_PROJECT_STATUS-4.md app_sha256_12=2f50794e1e0d changelog_sha256_12=2cede455af15 (bump-round.mjs: app hash CHANGED, changelog hash recomputed) -->
# Changelog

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
