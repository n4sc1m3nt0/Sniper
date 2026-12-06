# Changelog archive — rounds 275-275

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 275 — P5b: `npm run prontidao` (v2.0.275)

- **Pedido do dono:** `ok` (sem decisões abertas): a **P5b**, a tarefa de «Next up».
- **Feito:** `src/prontidao-cli.js` e o script `npm run prontidao`: recolhe o que se mede sem a conta (credenciais do `.env`, o computador pelo `inspecionarHost`, o relógio pelo `sincronizarRelogioServidor`), passa-o ao `avaliarProntidao` (P5a) e escreve o veredicto, um sinal por item (`✓ ! ✗ ?`) e o que fazer onde não está verde. Saída: **0** go, **1** no-go, **2** incompleto. Falhar a medir o relógio dá «não sincronizado»; falhar a inspeção do computador deixa-o «por ver» (nunca verde). Sessão, cadeias, alertas e proposta ficam «por ver» com o comando que os mede, por isso hoje o resultado nunca é `go`. Não faz login nem abre a lista; só pede a hora ao servidor (HEAD), como o preflight. O `prontidao` entrou nos excluídos da paleta da CLI (`cli/src/paleta.js`).
- **Testes:** `test/p5b-prontidao-cli.test.js` (11; vistos a falhar antes do módulo); seis mutantes vermelhos (dois só depois de acrescentar casos: a rede do host e o «→» em itens verdes). `cli/test/paleta.test.js` exige a classificação do script novo e passa.
- **Corrido:** raiz 780/780, `cli` 923/923, `tsc` limpo, `npm run check` inteiro, e o comando a sério neste sandbox (sem `.env`, sem rede, Linux: deu NO-GO, como devia). **Não corrido:** no Mac, com o `.env` e a rede reais; o mock end-to-end; o CI no GitHub.
- **Ainda falta (P5c):** guardar os resultados do `preflight`, do `verificar`, do `ler-plataforma` e dos alertas para esta vista os ler (hoje só os mostra «por ver»), e quem calcule se a proposta ainda bate com o retrato. A CLI (ecrã) ainda não mostra esta vista.

