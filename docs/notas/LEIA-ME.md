# As notas de cada versão

Cada versão publicada tem aqui um ficheiro `<versão>.md`. É o que os utilizadores leem: na página Releases do site, nas `NOTAS.md` do
canal e no email. O lançador não publica uma versão sem ele (D477); `--sem-avisos` lança sem enviar o email.

Escreve para quem usa o sniper: o que passa a poder fazer e o que deixou de falhar. Os testes, as decisões e os nomes de ficheiros
ficam no `CHANGELOG.md`, que é o registo de quem o desenvolve. Se saíram rondas sem release desde a última versão, junta aqui o que elas
trouxeram.

O tom é o de um produto:
- fala do sniper e de quem o usa, na segunda pessoa; nunca na primeira («corri», «testei»);
- não diz quem pediu, quem aprovou nem como se trabalha no projeto (o lançador recusa-o: `expressoesInternas`, em `scripts/notas-email.js`);
- diz cadeira, turma e abertura, em vez de UC, ronda ou outros termos do projeto.

O formato, que `scripts/notas-email.js` confere:

```
# O título, que é também o assunto do email

Uma introdução curta, opcional. Cada linha é um parágrafo.

## Novo
- **O que é.** Uma ou duas frases, com `comandos` entre acentos graves.

## Corrigido
- Um ponto por linha.
```
