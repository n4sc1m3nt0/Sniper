# Changelog archive — rounds 366-366

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 366 — o ciclo de rondas sai de `inscrever.js` para `src/cicloDeInscricao.js` (v2.0.366)

O dono disse `parte o ciclo` (sem decisões abertas; a «Próxima tarefa» da R365 sugeria exatamente isto; nenhum gate marcado). Sessão seguida à R365, sem nova instalação: `chicla bump-round --verify` e `check-manifest` limpos (674/674).

- **`src/cicloDeInscricao.js` (novo):** `processarTodasSequencialmente`, `recuperarSessaoSeNecessario` e `configurarTimeoutDaPagina`, movidos sem mudar a lógica. O que só `inscrever.js` sabe fazer (`executarInscricao`, `fecharResultado`, `fecharSemSucesso`, `alertarUmaVez`) entra por `criarCiclo({...})`, para o módulo novo não importar `inscrever.js` (sem dependência circular).
- **`src/inscrever.js`:** 971 → 809 linhas. `processarTodasSequencialmente` continua exportada com o mesmo nome e a mesma assinatura (R365), criada com `criarCiclo`; `main` usa `recuperarSessaoSeNecessario` do módulo novo. Saíram quatro imports que deixaram de ser usados (`resultadoConcluido`, `timeoutDaUC`, `pausaEntreRondas`, `classificarEstadoPagina`).
- **Testes:** `test/ciclo-de-inscricao.test.js` (3: o ciclo usa as dependências que recebe, a UC que desiste alerta uma vez, a sessão só é refeita no login), vistos a falhar antes (módulo em falta). `test/regressions.test.js` lê agora também o módulo novo (as verificações de texto do ciclo e do re-login). `test/sequencial.test.js` não mudou: passa tal como estava. Mutantes: tirar o `alertarUmaVez` do desistir e tirar o `fecharResultado` deixam um teste vermelho cada; ficheiro restaurado.
- **Corrido:** `npm run check` inteiro (sintaxe, `tsc`, testes da raiz 1006/1006, mock 36/36). **Não corrido:** a `cli/` (não mexida), o macOS, a CLI num Terminal.app (G-24, do dono), o CI. Nada gravado a sério (regra 1).
- **Escolha minha:** injeção por `criarCiclo` em vez de mover `fecharResultado`, `fecharSemSucesso` e `alertarUmaVez` também (são usados por `executarInscricao`; moveria muito mais do que o pedido).
- **Notado, não mexido:** `inscrever.js` ainda tem 809 linhas (a próxima divisão natural são as duas rotas de `executarInscricao` e `executarInscricaoPorPerfis`), testes lentos, CI sem Chromium (D201).

