# AGENTS.md — instruções para agentes de código (não só o Claude)

As regras estão todas no `CLAUDE.md`: lê-o primeiro; aplicam-se a qualquer agente. O essencial:

1. **Onde:** na cópia do dono, no Mac, diretamente no `main`; cada ronda acaba com commit e `git push origin main`.
2. **Início:** lê no `ESTADO.md` a «Current version», a entrada «Last updated» mais recente e as «Open decisions»; corre `git status`. Lista as decisões em aberto, numeradas e com sugestão, e espera pelo dono.
3. **Trabalho:** testes primeiro e vê-los falhar; mutantes para cada garantia nova; diz o que não correste.
4. **Nunca:** correr o bot com `DRY_RUN=false`; abrir o `.env`, os `.env.*` (exceto o `.env.example`) ou o `auth.json`; pôr segredos no git, num zip ou numa conversa.
5. **Fecho:** `DRY_RUN=true npm run check` (e `npm --prefix cli test` se a `cli/` mudou), CHANGELOG, ESTADO.md, `APP_VERSION` (`2.1.0-beta.N`), commit `round N: <tarefa> (v2.1.0-beta.N)`, push.
