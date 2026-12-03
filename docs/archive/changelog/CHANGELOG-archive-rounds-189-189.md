# Changelog archive — rounds 189-189

Moved out of `CHANGELOG.md` verbatim by `chicla archive`. Nothing was edited or deleted;
this file has no fingerprint and is not part of the fingerprint triple. Find an entry with
`grep -n "^## Round 12" docs/archive/changelog/CHANGELOG-archive-*.md`.

## Round 189 — decisões aceites, cor em todos os ecrãs e título da janela, só docs (v2.0.189)

- **Pedido do dono:** `ok` (D190 a D195 aceites); «todos os ecrãs parecem crus, falta cor em todos»; quer o nome da janela do terminal mais bonito e igual ao ecrã em que está («Sniper - Turmas»); `aponta isso noutra ronda de docs`.
- **Docs:** D196 (título da janela) no ROADMAP, por aceitar; D194 e a ronda U6 alargadas a todos os ecrãs; ronda U2b no plano; F21 e a secção «Resposta do dono» em `docs/AUDIT-UX-CLI-RONDA-188.md`; secção «Título da janela» em `docs/DESIGN-CLI.md`; G-12 no status.
- **Achado:** a CLI não escreve nenhum título de janela (nenhuma sequência `OSC 0` ou `OSC 2` no código; só o `ensaio.js` as filtra do texto do site).
- **Sem código nem testes novos.** Não visto num Terminal.app: a reposição do título à saída é hipótese até ao G-12.

