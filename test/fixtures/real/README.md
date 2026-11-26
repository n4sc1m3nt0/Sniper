# Fixtures reais (anonimizadas)

Capturadas no site real a 2026-11-26 (substituem as de 2026-11-24) com `npm run capturar` (só leitura) e anonimizadas com `npm run anonimizar` (nome, número de aluno, docentes, imagens e `args`). Os ids numéricos das turmas e das UCs ficam como estão (D12). `test/fixtures-reais.test.js` guarda que nada pessoal volta a entrar aqui.

Não editar à mão. Uma fixture nova entra pelo `anonimizar`, nunca copiada de `capturas/`.

## Ficheiros (21)

| Ficheiro | O que é | `classificarEstadoPagina` |
| --- | --- | --- |
| `lista.html` | lista «Inscrições em Turmas» (coluna «Turmas» com as turmas já gravadas) | `desconhecido` (esperado: não é página de UC) |
| `01` a `05` `.html` | página de UC com a coluna «Inscrever» | `inscricoes_abertas` |
| `06`, `07`, `08` `.html` | página de UC com tabela de turmas e «Vagas», **sem** coluna «Inscrever» | `desconhecido` |
| `09`, `10` `.html` | página de UC **sem** tabela de turmas | `desconhecido` |
| `NN-…-feed.json` (10) | feed bruto de eventos da UC correspondente | n/a |

UCs: 01 Análise Matemática I, 02 Estruturas Discretas, 03 Introdução à Programação e Resolução de Problemas, 04 Tecnologias da Informática e Computadores, 05 Álgebra Linear e Geometria Analítica, 06 Análise Matemática II, 07 Arquitetura de Computadores, 08 Estatística, 09 Princípios de Programação Procedimental, 10 Tópicos de Física Moderna.

## As 5 UCs «desconhecido» (06 a 10)

Confirmado pelo dono a 2026-11-24, e outra vez a 2026-11-26 (as inscrições do 2.º semestre ainda não abriram): as cinco são do 2.º semestre.

- O classificador devolve `desconhecido` de propósito quando não vê a coluna «Inscrever» nem uma frase de inscrições fechadas (ver `src/nucleo.js`). Aqui é o resultado certo: a coluna só aparece quando as inscrições abrem.
- 06, 07 e 08 já têm docentes e horários publicados (semana de 8 a 14 de fev. de 2027), mas sem coluna «Inscrever».
  - 06: TP1 a TP5. 07: TP1 e PL1 a PL8. 08: TP1.
  - A página 06 traz o aviso «A intenção de inscrição não resultará numa inscrição automática em turma assim que existirem vagas disponíveis nem confere prioridade na inscrição.» Não foi investigado o que é a «intenção de inscrição».
- 09 e 10 ainda não têm nada disponível (sem tabela de turmas, docentes nem horários). Serão páginas a recapturar quando o 2.º semestre abrir.
- 03 e 04 têm 4 checkboxes «inscrever» cada; 04 tem duas tabelas de turmas. Podem ser úteis para o C1.9 (UCs com mais de uma turma), mas não verifiquei se é esse o caso.

## A lista e os `<sup>`

Na captura de 2026-11-26 (igual à de 24-11 neste ponto) a coluna «Turmas» da lista não tem nenhum `<sup>`: só etiquetas como `TP1`. Os cinco `<sup>*</sup>` estão nos nomes das UCs do 2.º semestre (as mesmas cinco «desconhecido»), a vermelho. O HTML não traz legenda do `*`. O `*` não impede o nome de casar (`regexTextoIsolado`). Guardado em `test/contrato-fixtures.test.js`.

## Por cobrir

Uma UC «sem vagas», uma UC com inscrições fechadas por texto, uma UC onde o aluno já está inscrito, e as mensagens de erro do «Gravar» (só numa gravação real, C1.3).
