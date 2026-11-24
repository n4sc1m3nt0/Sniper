<!-- CHANGELOG_FINGERPRINT: seq=3 file=INFORESTUDANTE_BOT_PROJECT_STATUS-3.md app_sha256_12=fb44dbd34cca changelog_sha256_12=70f1be0e0239 (bump-round.mjs: app hash CHANGED, changelog hash recomputed) -->
# Changelog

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
