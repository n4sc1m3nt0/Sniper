# Changelog archive — rounds 274-274

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 274 — P5a: o núcleo da prontidão do dia D (v2.0.274)

- **Pedido do dono:** `ok` (sem decisões abertas; aceitou a sugestão da R273: a **P5**). A P5 parte-se em **P5a** (o núcleo, esta) e **P5b** (recolher os dados e mostrá-los).
- **Feito:** `src/prontidao.js` (`avaliarProntidao`), pura: sete itens (credenciais, computador, relógio, sessão, cadeias de recurso, alertas, proposta confirmada), cada um `verde`, `amarelo`, `vermelho` ou `por-ver`, com o detalhe e **o que fazer**; veredicto `no-go` (qualquer vermelho), `incompleto` (qualquer por-ver; nunca vira `go`) ou `go` (com a contagem de `avisos`). O relógio é verde abaixo de 1 s de desvio, amarelo até 5 s (ou sem comparação) e vermelho a partir de 5 s. Os detalhes não levam valores de credenciais.
- **Testes:** `test/p5-prontidao.test.js` (12, vistos a falhar antes do módulo); cinco mutantes vermelhos (por-ver tratado como verde, amarelo a impedir, desvio com sinal, alertas exigindo todos, host a listar tudo).
- **Corrido:** raiz 769/769, `tsc` limpo, `npm run check` inteiro. **Não corrido:** a `cli/` (não mexida), o mock end-to-end, o macOS, o CI no GitHub.
- **Ainda não é a P5 inteira (P5b):** nada recolhe os dados nem os mostra; não há comando nem ecrã. A comparação «a proposta bate com o retrato» (`proposta.bate`) ainda não tem quem a calcule. O desvio do relógio vem do `sincronizarRelogioServidor` (já existe); a sessão, os alertas e o ambiente vêm do `preflight`.

