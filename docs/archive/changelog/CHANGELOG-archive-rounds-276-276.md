# Changelog archive — rounds 276-276

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 276 — P5c-1: a vista da prontidão lê as medidas guardadas (v2.0.276)

- **Pedido do dono:** `instala npm chicla e avança`: `npm ci` na raiz (chicla 0.4.0), `bump-round --verify` e `check-manifest` limpos à chegada, e `avança` aceita a **D270** (a P5c); a parte «fora das entregas» da D270 é mudança de regra e ficou à parte (D271). A P5c parte-se (D272): esta é a **P5c-1**.
- **Feito:** `src/prontidaoEstado.js`: `prontidao.estado.json` na raiz com a última medida de cada uma de quatro chaves (`sessao`, `cadeias`, `alertas`, `proposta`), cada uma com `medidoEm`. Só entram os campos de uma lista fixa (estados e contagens; um utilizador, um tópico do ntfy ou uma turma nunca chegam ao disco). `guardarMedida` valida antes de escrever (chave desconhecida ou campos errados lançam sem escrever), mantém as outras medidas e escreve com `fsync` do ficheiro antes do `rename` e da pasta depois, com permissões `0600`. `lerMedidas` não inventa: sem ficheiro não há medidas, um valor que não é do tipo certo (por exemplo `"false"` em texto) ou uma data inválida deixa a medida de fora, e um ficheiro ilegível lança. `src/prontidao-cli.js` (`reunirEntradas`) junta as medidas guardadas às que mede na hora; estas nunca são trocadas por uma guardada, e um ficheiro ilegível deixa essas medidas «por ver». Com as quatro medidas verdes a vista chega a `go` (código 0), o que antes era impossível.
- **Testes:** `test/p5c1-prontidao-estado.test.js` (17; vistos a falhar antes do módulo); doze mutantes vermelhos (valor «verdadeiro» aceite, sem lista fixa de campos, sem `fsync` do ficheiro, sem `fsync` da pasta, data não validada, guardar apaga as outras, permissões abertas, entradas que deixam passar tudo, contagens sem tamanho, ficheiro ilegível lido como vazio, vista sem as medidas, vista sem a raiz).
- **Corrido:** raiz 797/797, `tsc` limpo, `npm run check` inteiro. **Não corrido:** a `cli/` (não mexida; sem `npm ci` nela nesta sessão), o mock end-to-end, o macOS, o CI no GitHub.
- **Ainda falta:** ninguém escreve `prontidao.estado.json` (P5c-2: `preflight` e `verificar`; P5c-3: a proposta contra o retrato), por isso a vista continua a dar «incompleto» num computador real. Sem limite de idade das medidas (D273). O ficheiro ainda não está no `.gitignore` nem no `chicla.policy.json` (D271, mudança de regra, por responder).
- **Notado fora da tarefa (não corrigido, D274):** a secção «Next up» e as linhas «Done» do «Snapshot» do ficheiro de estado estão paradas na R267; o estado verdadeiro está nos parágrafos «Last updated».

