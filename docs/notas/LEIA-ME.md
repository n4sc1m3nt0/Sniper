# As notas de cada versão

Cada versão publicada tem aqui um ficheiro `<versão>.md`. É o que os utilizadores leem: na página Releases do site, nas `NOTAS.md` do
canal e no email. O lançador não publica uma versão sem ele (D477); `--sem-avisos` lança sem enviar o email.

Escreve para quem usa o sniper: o que passa a poder fazer e o que deixou de falhar. A última secção, «Detalhes técnicos», é para quem
quer saber como: os prazos, os limites, os formatos, os comandos e os nomes que ajudam a perceber o comportamento. O site mostra-a à
parte, fechada, e o email não a leva. Os testes corridos, as decisões e os seus códigos ficam no `CHANGELOG.md`, que é o registo de quem o
desenvolve. Se saíram rondas sem release desde a última versão, junta aqui o que elas
trouxeram.

O tom é o de um produto:
- fala do sniper e de quem o usa, na segunda pessoa; nunca na primeira («corri», «testei»);
- não diz quem pediu, quem aprovou nem como se trabalha no projeto (o lançador recusa-o: `expressoesInternas`, em `scripts/notas-email.js`);
- diz cadeira, turma e abertura, em vez de UC, ronda ou outros termos do projeto. Os nomes de ficheiros de código só entram nos detalhes
  técnicos.

O formato, que `scripts/notas-email.js` confere:

```
# O título, que é também o assunto do email

Uma introdução curta, opcional. Cada linha é um parágrafo.

## Novo
- **O que é.** Uma ou duas frases, com `comandos` entre acentos graves.

## Corrigido
- Um ponto por linha.

## Detalhes técnicos
- Obrigatória e sempre a última. Um facto por ponto, com os números e os nomes certos.
```
