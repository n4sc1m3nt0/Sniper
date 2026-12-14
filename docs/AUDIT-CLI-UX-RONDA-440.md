# Auditoria final à CLI e à experiência do utilizador, e o plano da beta (ronda 440, versão 2.0.440)

Data: 2026-12-13. Pedido do dono: «uma última auditoria à CLI e à experiência do utilizador, para fecharmos o plano de melhorias antes do site; o objetivo é uma versão beta estável antes do site». Só leitura: nenhum código mudou.

## 1. Método

- **Percurso de um aluno novo, executado.** Fiz uma cópia isolada do projeto, sem `.env`, `auth.json` nem `config.json`. Corri a CLI num terminal simulado (tmux, `xterm-256color`, 100×30, 100×32 e 80×24) e percorri, com o teclado, as boas-vindas (4 páginas), as credenciais (fictícias), o estado, o iA, as configurações, as turmas, o ensaio, os detalhes, a ajuda e o `--texto`.
- **iA contra o mock.** Corri o iA apontado ao mock local (`MOCK_BASE_URL`, porta 4555, com as inscrições fechadas), lendo a lista, escolhendo as UCs e pedindo a proposta. Nunca entrei no site real: o ensaio e o iA no site real ficaram de fora.
- **Instalação.** Segui a secção «Instalação» do README numa cópia sem `cli/node_modules`.
- **Código.** `autopiloto.js` e `autopiloto-cli.js`, os ecrãs `ecra-*.js` (já lidos na R437) e `proxima-ajuda.js`, pelo comportamento visto.
- **Testes.** Os da CLI passaram na R437 (1396 de 1396); nesta ronda não mudou código.

**Não foi feito:** Terminal.app, iTerm, macOS e Windows; rato real; leitor de ecrã; o iA, o ensaio e a automação contra o site real. São do dono (G-24, G-31) ou precisam do site aberto.

## 2. Resumo

A CLI é cuidada: as boas-vindas são claras, as credenciais explicam onde ficam e escondem a palavra-passe, cada escrita pede um «sim» escrito, a «SIMULAÇÃO» está sempre à vista, o trilho e o `Esc` são coerentes e o `--texto` funciona sem terminal. As auditorias anteriores (R188, R256, R369) foram aplicadas.

Para uma **beta que qualquer aluno use sozinho**, faltam três coisas:

1. **Arrancar:** seguir o README deixa a CLI a rebentar com um erro técnico em inglês (U1).
2. **O iA decidir por critérios do próprio aluno:** hoje não há onde dizer «quero as sextas livres» sem editar JSON (U2), e quando nada se pode propor o ecrã não diz porquê (U3).
3. **Ser guiado até ao fim:** depois das boas-vindas o ecrã principal não diz o passo seguinte (U4), a hora H só se muda à mão (U5), fora do macOS não há caminho para o dia D (U6), e há dois caminhos para as turmas (U7).

| Severidade | Quantidade |
| --- | --- |
| Alta | 1 |
| Média | 7 |
| Baixa | 6 |

## 3. O que está bem (visto a correr)

| Área | Evidência |
| --- | --- |
| Boas-vindas | 4 páginas, «Página N de 4», `←` volta, `s` salta, nota «Nenhum destes passos grava inscrições». |
| Credenciais | O utilizador vê-se; a palavra-passe não aparece («█»); «Fica no .env, neste computador. Nada sai daqui.»; «✓ Credenciais guardadas». |
| Consentimento | O iA e o ensaio dizem o que fazem no site real e só correm com `sim` escrito; «Nada foi escrito: a configuração não foi alterada e nada foi inscrito». |
| Modo | «● SIMULAÇÃO» no cabeçalho de todos os ecrãs; a ajuda diz que «o iA arma a gravação real». |
| Navegação | Trilho «ESTADO › AUTOPILOTO»; `Esc` volta sempre; o rodapé diz as teclas de cada ecrã. |
| Sem terminal | `--texto` escreve o resumo e sai com 0. |

## 4. Achados

### Alta

**U1. Quem segue o README não consegue abrir a CLI.**
A «Instalação» do README manda `npm install` e `npx playwright install chromium`. A `cli/` é um pacote à parte e `npm install` na raiz não lhe instala as dependências. `npm run cli` rebenta com `Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'react'` e um rasto de pilha em inglês. O `cd cli && npm ci` só aparece no meio da tabela de comandos. É a primeira coisa que um aluno da beta faz.
Correção: a instalação da raiz instala também a `cli/` (um `postinstall` com `npm --prefix cli ci`, sem dependências novas). Além disso, a CLI verifica as suas dependências ao arrancar e, se faltarem, diz em português o comando que resolve.

### Média

**U2. O iA não pergunta as preferências do aluno.**
O otimizador sabe de dias livres, janelas preferidas, buracos, horas por dia, almoço, edifícios, docentes e um calendário `.ics` (`PreferenciasHorario`). A CLI não tem nenhum ecrã para nada disto: só entra se o aluno escrever `preferenciasHorario` no `config.json` à mão. Sem isso, a proposta escolhe só sem sobreposições e, num empate, pela ordem em que o site mostra as turmas (ver a decisão 13). O «organizar da melhor maneira» depende de editar JSON.
Correção: um passo «As tuas preferências» no iA, antes da proposta, com perguntas simples e valores por omissão sensatos, guardado com «sim».

**U3. Uma proposta vazia esconde o motivo.**
Contra o mock, com 5 UCs marcadas, o ecrã diz só «Nenhuma UC com turmas e horário para propor. Nada foi escrito.». O motivo de cada UC existe (`proposta.excluidas`), mas `linhasDaProposta` devolve no caso `vazia` (`autopiloto.js:129`) antes da linha que o mostra (`autopiloto.js:156`). É um beco sem saída: o aluno não sabe se a culpa é do site, da conta ou do Sniper.
Correção: mostrar sempre as UCs de fora com o motivo em português, e o que fazer a seguir.

**U4. Depois das boas-vindas o ecrã principal não diz o passo seguinte.**
Com credenciais e sem turmas, o estado mostra painéis vazios («SEM DADOS», «sem alvos», «sem hora H»). O painel do iA diz «Sem avisos por agora», e o `--texto` diz «Próxima ação: nenhuma por agora». O passo seguinte existe e é óbvio: escolher as turmas com o iA (`i`).
Correção: sem turmas, o painel do iA e o `--texto` dizem «Próximo passo: carrega em i para o iA ler as tuas UCs e propor as turmas».

**U5. A hora H só se muda à mão.**
As Configurações mostram «Hora H · sem dados · só leitura» e «O modo, o dia e a hora mudam-se à mão». O iA lê as datas da lista quando o site já as mostra; antes disso (a lista do 2.º semestre vem sem datas), o aluno tem de editar o `config.json`.
Correção: na CLI, quando a lista não traz a data, o aluno escreve o dia e a hora num campo validado, gravado com «sim»; quando a lista a traz, a lista ganha.

**U6. Fora do macOS não há caminho guiado para o dia D.**
Em Linux as Configurações dizem «Automação · indisponível» e «Não há agente neste sistema» (jargão). Só no fim do iA aparece «corre npm run agendar bem antes da hora H». O aluno não sabe que tem de deixar um terminal aberto com o computador acordado, nem quando começar.
Correção: fora do macOS, um ecrã «Como vai correr no dia D» com o comando, a hora a que o deve correr (antes de T-60), o aviso de corrente e suspensão, e uma verificação de que o agendador está mesmo a correr (o estado já o sabe). A automação para Linux e Windows (`docs/PLANO-VARIOS-SISTEMAS.md`) fica para depois do site.

**U7. Dois caminhos para as turmas.**
Configurações › Turmas diz «corre npm run configurar» e abre o configurar antigo, que propõe `PREENCHER` para o aluno completar. O iA (`i`) é o caminho principal e propõe as turmas já escolhidas. Para um aluno novo, são dois botões para a mesma coisa, com resultados diferentes.
Correção: Turmas abre o iA; o `configurar` fica como comando avançado, fora da CLI.

**U8. O guia para outro aluno está desatualizado.**
`docs/OUTRO-ALUNO.md` pede o Node 18 (o projeto exige 22), ensina a configurar à mão com `PREENCHER` e não menciona a CLI nem o iA. É o documento que um aluno da beta vai ler.
Correção: reescrever o guia à volta de `npm install` → `npm run cli` → iA, e alargar o teste da S2 (`test/s2-readme-node.test.js`) a este ficheiro. Cobre a decisão 18.

### Baixa

**U9.** «Escolher UCs» começa com 0 de 5 marcadas. A lista é a do próprio aluno; o natural é começarem todas marcadas.

**U10.** O rodapé diz «q sair (o bot continua)» mesmo quando não há bot a correr.

**U11.** A 80×24, a medida mais comum, a ajuda corta frases a meio («quando o bot verifica o que precis…») e o rodapé do estado perde «c configurações».

**U12.** Boas-vindas: a página 2 diz «Escolhes as turmas, por ordem de preferência», mas o iA propõe-nas por ti. A página 3 («O que vais precisar») só fala das credenciais e falta o essencial do dia D: o computador ligado e acordado à hora H, e o telemóvel com o ntfy para os avisos.

**U13.** O ensaio usa texto técnico («lê o config.json (que esta CLI não lê)», «teste-fluxo-….log»). Também aparece disponível antes de haver turmas, e nesse caso falharia.

**U14 (desenvolvimento).** O mock gerado não tem feed de horários, por isso o iA não se ensaia de ponta a ponta na CLI. Os testes do iA usam o modo replay só em teste de unidade. Uma beta precisa de um ensaio do iA na CLI contra o mock com as páginas reais anonimizadas.

## 5. O plano da beta (todas as decisões em aberto, por fases)

As decisões **1 a 18** foram levantadas na conversa desta ronda (velocidade, resistência e iA para qualquer pessoa) e estão resumidas aqui. As **19 a 26** saem desta auditoria. Cada uma tem sugestão; nenhuma foi aceite ainda.

**Fase A, instalar e abrir:** 19 (U1), 18 (U8).
**Fase B, o dia D rápido e seguro:** 1 (aquecimento por omissão), 7 (alerta rápido «o site mudou»), 2 (ritmo na abertura), 3 (relógio ao milissegundo).
**Fase C, resistir a mudanças do site:** 8 (ensaio de mudanças), 9 (cada peça por mais de um caminho), 10 (vigia diária desde D-14), 11 (plano manual no push).
**Fase D, o iA para qualquer aluno:** 13 (sem viés da ordem da página), 20 (preferências no iA), 24 (U3 e U9), 21 (hora H na CLI), 15 (universo sintético no mock e U14), 17 (mais formatos de código), 14 (propor com sobreposição inevitável), 16 (relatório de compatibilidade).
**Fase E, guiar até ao fim:** 24 (U4, U10 a U13), 22 (dia D fora do macOS), 23 (um só caminho para as turmas).
**Fase F, fechar a beta:** 5 (medir a abertura), 4 (ordem por escassez, opcional), 12 (`docs/GARANTIAS.md`), 25 (o critério de «beta estável»).

| N.º | Decisão | Sugestão | Razão |
| --- | --- | --- | --- |
| 1 | Aquecimento a 5 min por omissão (hoje 0, contra o README) | sim | o login acontece depois de H num config sem `warmupMinutos` |
| 2 | Ritmo na abertura: sem pausa depois de achar algo aberto, 200 ms no 1.º minuto, vigiar desde H-3 s | sim | até 1,5–2 s perdidos por UC, medido no mock |
| 3 | Relógio ao milissegundo (mudança de segundo do `Date`) | sim | hoje o arranque pode atrasar até 1 s |
| 4 | Ordem por escassez, como opção | sim, opcional | a ordem atual pode ser a prioridade do aluno |
| 5 | `npm run medir-abertura` (só mock) | sim | o ganho em números, antes e depois |
| 6 | Tudo isto antes do site | sim | a abertura do 2.º semestre está a cerca de dois meses |
| 7 | Alerta rápido no dia D (30 s sem avanço por causa do site) | sim | hoje o aviso só chega no fim do tempo limite (20 min) |
| 8 | Ensaio de mudanças do site (≈20 mutações das páginas reais) | sim | a resistência em números: aguenta, para com segurança, nunca erra |
| 9 | Cada peça por mais de um caminho, só age se concordarem | sim, depois da 8 | reforça só o que a 8 mostrar que parte |
| 10 | Vigia diária do site desde D-14 (só leitura) | sim | dias para adaptar, em vez de 60 min |
| 11 | Plano manual no push de T-2 e no alerta | sim | a rede debaixo da rede |
| 12 | `docs/GARANTIAS.md`: cada promessa com o seu teste, verificado no `check` | sim | a garantia que se pode mostrar |
| 13 | No iA, a ordem da página deixa de pesar | sim | é um viés sem razão (TP1 ganha ao TP7) |
| 14 | Propor com sobreposição inevitável, com «sim» próprio | sim, decides tu | comum com UCs de dois anos; pode ir contra regras da faculdade |
| 15 | Universo sintético de cursos no mock, com testes de propriedades | sim | provar «qualquer aluno» sem dados de outros alunos |
| 16 | Relatório de compatibilidade anonimizado | sim | aprender formas novas sem quebrar a regra 3 |
| 17 | Mais formatos de código de turma | sim, depois da 15 | só o que a 15 mostrar |
| 18 | `OUTRO-ALUNO.md` (faz parte da U8) | sim | o guia da beta |
| 19 | U1: a instalação da raiz instala a `cli/`; erro amigável se faltar | sim | sem isto a beta não abre |
| 20 | U2: passo «As tuas preferências» no iA | sim | o iA só organiza bem com os critérios do aluno |
| 21 | U5: hora H na CLI quando a lista não a traz | sim | tira o último JSON à mão do percurso |
| 22 | U6: ecrã «Como vai correr no dia D» fora do macOS; a automação para Linux e Windows fica para depois do site | sim | a beta é para qualquer aluno, não só em Mac |
| 23 | U7: Turmas abre o iA; o `configurar` fica avançado | sim | um só caminho |
| 24 | Polimento U3, U4, U9 a U13, em duas ou três rondas | sim | pequenos, mas é o que um aluno novo vê primeiro |
| 25 | Critério de «beta estável» (secção 6) | sim | sabermos quando parar e passar ao site |
| 26 | Ordem: fases A → F, e só depois o site | sim | primeiro abrir, depois o dia D, depois o resto |

## 6. Proposta de critério de «beta estável»

A beta está pronta quando tudo isto se cumpre:

1. As decisões aceites estão feitas.
2. `npm run check` e os testes da `cli/` passam.
3. `ensaio-caos`, o ensaio de mudanças (8) e o universo sintético (15) passam.
4. `medir-abertura` está registado antes e depois.
5. `docs/GARANTIAS.md` não tem promessas sem teste.
6. O percurso de um aluno novo, numa pasta vazia (instalar → CLI → credenciais → iA contra o mock → proposta → hora H → dia D), corre sem editar nenhum ficheiro à mão, e é um teste automático.

Do dono, fora do alcance do agente: os gates G-24 (CLI no Terminal.app) e G-29 (modos dos ficheiros no Mac), e o nome da versão da beta (hoje `2.0.N`; por exemplo `2.1.0-beta`).
