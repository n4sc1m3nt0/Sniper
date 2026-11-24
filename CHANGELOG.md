<!-- CHANGELOG_FINGERPRINT: seq=2 file=INFORESTUDANTE_BOT_PROJECT_STATUS-2.md app_sha256_12=114305662259 changelog_sha256_12=40666837c0a8 (bump-round.mjs: app hash CHANGED, changelog hash recomputed) -->
# Changelog

## Round 1 — Chicla instalado no projeto (v2.0.1)

- `chicla` (0.4.0) instalado como devDependency; `chicla init` criou `CLAUDE.md`, `AGENTS.md`, o ficheiro de estado, `CHANGELOG.md`, `version.mjs` e `FILES.manifest`.
- `CLAUDE.md`: secção 5 com as regras deste projeto (nunca gravar a sério sem pedido, segredos, fixtures anonimizadas, «incerto» não é «falhou», ritmo moderado, idioma).
- `chicla.policy.json`: `auth.json`, `estado.json`, `config.json` (tem o tópico privado do ntfy), `screenshots/`, `debug/` e `.idea/` ficam fora de qualquer entrega.
- `ROADMAP.md`: o roadmap de 23/11 passa para o repositório (marcos M0 a M2, cartões C0.1 a C4, decisões D1 a D8, gates G-1 a G-5).
- A base é o zip do projeto de 23/11 mais a correção da confirmação (lê a coluna «Turmas» da lista, limite de 3 gravações sem confirmação, `preflight --login` mostra a coluna); `APP_VERSION` continua a partir do `package.json` 2.0.0.
