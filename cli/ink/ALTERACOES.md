# A Ink do Sniper

Esta pasta é a [Ink](https://github.com/vadimdemedes/ink) 8.0.0 (licença MIT, em `license`), adaptada ao Sniper (R582, D517). A CLI usa-a pela dependência `"ink": "file:./ink"`, por isso uma versão nova da Ink no npm não muda nada aqui. As dependências dela têm versões exatas.

## O que mudou

Cada alteração está marcada com `SNIPER (R582)` ou `SNIPER (R591)` no código.

- **`build/output.js`:** a Ink original volta a compor o ecrã inteiro a cada imagem. Aqui, cada linha já composta guarda-se, e só se compõem as linhas que mudaram. O que se guarda tem limite.
- **`build/output.js` (R591):** uma linha que ocupa a largura toda e já vem com as cores escritas (as luzes do screensaver) segue como está, sem se desmontar.
- **`build/sanitize-ansi.js`:** o resultado da limpeza de cada texto guarda-se, com limite.
- **Ficheiros que saíram:** os `.map`, o `readme.md` e os comentários `sourceMappingURL`.

A `output.js` original está em `../test/ajudas/ink-original/`, para os testes (`../test/r582-ink-adaptada.test.js`) compararem os dois desenhos.

## Trazer uma versão nova da Ink

Só se faz quando houver uma razão. Numa pasta à parte, compara a 8.0.0 com a versão nova, junta aqui o que interessar, atualiza a `output.js` original dos testes e a versão em `package.json`, e corre os testes da CLI. A lista do que reverificar com o rato está em `../test/c55l-ink-fixado-e-verificado.test.js`.
