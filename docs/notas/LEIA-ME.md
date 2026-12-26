# As notas que vão por email

Uma versão com um ficheiro `<versão>.md` nesta pasta leva as notas por email a quem as quer receber. O lançador envia-as no fim,
depois de a release estar no ar. Sem ficheiro, a versão sai na mesma e ninguém recebe email: não é preciso um por cada versão.

Escreve para quem usa o sniper: o que passa a poder fazer e o que deixou de falhar. Os testes, as decisões e os nomes de ficheiros
ficam no `CHANGELOG.md`. Se saíram versões sem notas desde o último email, junta aqui o que elas trouxeram.

Estas notas e as completas (o `CHANGELOG.md`, que a página Releases mostra) são públicas: não dizem quem pediu, quem aprovou nem como
se trabalha no projeto. O lançador recusa as que o digam (`expressoesInternas`, em `scripts/notas-email.js`; D476).

O formato, que `scripts/notas-email.js` confere:

```
# O título, que é também o assunto do email

Uma introdução curta, opcional. Cada linha é um parágrafo.

## Novo
- **O que é.** Uma ou duas frases, com `comandos` entre acentos graves.

## Corrigido
- Um ponto por linha.
```
