# AGENTS.md — instruções para agentes de código (não só o Claude)

As regras estão todas no `CLAUDE.md`: lê-o primeiro; aplicam-se a qualquer agente. O essencial:

1. **Onde:** na cópia do dono, no Mac, diretamente no `main`; commits pequenos e `git push origin main`. Não há rondas.
2. **Início:** lê o `ESTADO.md` e corre `git status`. O que não for teu não se mexe.
3. **Testes:** só os do que mudaste. As suites completas e o CI são para as releases.
4. **Nunca:** correr o bot com `DRY_RUN=false`; abrir o `.env`, os `.env.*` (exceto o `.env.example`) ou o `auth.json`; pôr segredos no git, num zip ou numa conversa.
