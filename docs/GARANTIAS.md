# Garantias do sniper

O que o sniper promete, e o teste que o prova. Beta F3 (decisão 12 de `docs/AUDIT-CLI-UX-RONDA-440.md`).

**Como se lê.** Cada promessa é um título `## Gn · …`; por baixo, uma ou mais linhas `- Prova:` com o ficheiro de teste e o título exato do teste. O `npm run check` corre `test/beta-f3-garantias.test.js`, que falha quando uma promessa não tem prova, quando uma prova aponta para um ficheiro ou um teste que já não existe (por exemplo, porque mudou de nome), quando o teste está desligado (`skip` ou `todo`) ou quando o ficheiro não é dos que o `check` corre. Para ver o mesmo à mão: `node scripts/garantias.js`.

**O que isto não promete.** Que consegues a vaga: quem decide é o servidor da universidade. As provas correm contra o mock e páginas falsas, nunca contra o site real; o que o site real faz no dia D só se sabe no dia D. Uma promessa nova entra aqui só com o seu teste.

## G1 · Por omissão, nada se grava

Sem `DRY_RUN`, ou com um valor que o bot não conhece, o bot simula: marca a turma mas não clica em «Gravar», e diz no registo e no push em que modo está. Só o valor exato `false` grava.

- Prova: `test/modo-gravacao.test.js` › «qualquer outro valor simula e avisa (nunca grava por engano)»
- Prova: `test/modo-gravacao.test.js` › «o clique em «Gravar»: sem DRY_RUN não clica»
- Prova: `test/modo-gravacao.test.js` › «o arranque diz o modo no registo e no push, e avisa quando o modo é por omissão»
- Prova: `test/c54h3b-inscrever-ramos.test.js` › «C5.4h3b: em simulação nunca clica nem chama os ganchos»

## G2 · Nem o agente de código nem o CI gravam a sério

O agente que trabalha no projeto é travado antes de correr um comando que arme o modo real, e o CI corre sem segredos e sem gravação real.

- Prova: `test/claude-guarda.test.js` › «Bash com DRY_RUN=false é travado, em qualquer forma de o escrever»
- Prova: `test/ci-workflow.test.js` › «sem segredos, sem gravação real, com permissões só de leitura (D5, regra 1)»

## G3 · Incerto não é falhado, e nunca se regrava às cegas

Quando não se consegue confirmar uma gravação, a UC fica «incerta» e o bot confere a lista antes de voltar a gravar; com a lista ilegível não grava outra vez.

- Prova: `test/c54h3b-inscrever-ramos.test.js` › «C5.4h3b: uma UC «gravada» (a ronda anterior parou depois do clique) passa a «incerta», conta +1 e reconcilia com a lista»
- Prova: `test/c54h3b-inscrever-ramos.test.js` › «C5.4h3b: lista ilegível ou com outra turma e o feed a lançar: não confirma e fica «incerta» (nunca regrava)»
- Prova: `test/r546-recupera-com-o-browser.test.js` › «o «Gravar» que gravou mas ficou sem resposta confirma-se na lista, sem gravar outra vez»
- Prova: `test/r546-recupera-com-o-browser.test.js` › «o «Gravar» que o servidor só trata mais tarde: a lista lê-se outra vez antes de concluir que não gravou»

## G4 · Só se grava com exatamente uma turma marcada

- Prova: `test/c54h3b-inscrever-ramos.test.js` › «C5.4h3b: com 0 ou 2 marcadas na tabela aborta e avisa antes de gravar; com exatamente 1 segue (simulado)»

## G5 · Uma conta, uma sessão, um agendador

O bot recusa arrancar quando a sessão da conta já está tomada por outro processo, e um segundo agendador não mexe no lock do primeiro.

- Prova: `test/c54e-lock-vazio-recente.test.js` › «C5.4e: a sessão da conta também recusa um sessao.lock vazio e recente (regra 5)»
- Prova: `test/c54h1-agendador-main-contra-o-mock.test.js` › «C5.4h1: um agendador já em execução (lock de um processo vivo): recusa e não toca no lock do outro»

## G6 · O que está confirmado não se repete

- Prova: `test/sequencial.test.js` › «UC já confirmada no estado: não volta a ser tentada (idempotência)»
- Prova: `test/estados.test.js` › «só «confirmada» (e não simulada) conta como concluída»

## G7 · A tua configuração só muda com o teu «sim», e fica uma cópia

- Prova: `test/aplicar-proposta.test.js` › «sem «sim» nunca escreve: nem o config.json nem a cópia»
- Prova: `test/aplicar-proposta.test.js` › «com «sim»: troca só as unidadesCurriculares, guarda o resto e a cópia é o texto exato anterior»
- Prova: `test/aplicar-proposta.test.js` › «a cópia nunca substitui outra: se o nome já existe, recusa e não escreve»

## G8 · O agendador não desiste antes do fim da janela

Uma verificação que falha, um aviso que não chega, o relógio do servidor em baixo, um arranque tardio ou um `inscrever` que cai não cancelam a inscrição (D470, R545): o agendador avisa, repete o que falhou e à hora H tenta na mesma, até a janela acabar. Só param uma abertura um sistema sem guarda do computador, o site a recusar a palavra-passe (para não bloquear a conta; se a corrigires, volta a tentar) e o fim da janela. Tentar nunca passa por cima de G3: na dúvida, confere a lista antes de voltar a gravar.

O próprio `inscrever` recupera sozinho (R546): com um pedido sem resposta, uma página ou um browser que morrem, a sessão que acaba ou o site em baixo no arranque, fecha a página antiga, abre outra e continua, sempre numa só aba. Param-no logo faltarem as credenciais, o site recusar a palavra-passe ou não haver Chromium.

- Prova: `test/r545-agendador-ate-ao-fim.test.js` › «R545: com as verificações verdadeiras, o agendador passa os pontos de controlo e inscreve (em simulação), sem heartbeat e com os avisos desligados»
- Prova: `test/c54h1-agendador-main-contra-o-mock.test.js` › «R545: relógio do servidor indisponível: não desiste; inscreve com a hora do computador e a janela mais larga»
- Prova: `test/c54h1-agendador-main-contra-o-mock.test.js` › «R545: verificações que falham sempre e avisos que não chegam não impedem a inscrição; o aviso sai uma vez, não a cada repetição»
- Prova: `test/c54h1-agendador-main-contra-o-mock.test.js` › «R545: arrancado com a hora H já passada: tenta logo»
- Prova: `test/c54h1-agendador-main-contra-o-mock.test.js` › «R545: o inscrever cai três vezes e à quarta corre bem: não desiste à terceira, e avisa uma vez»
- Prova: `test/c54h1-agendador-main-contra-o-mock.test.js` › «R545: duas recusas do login param a insistência; se a palavra-passe mudar no ficheiro, volta a tentar com a nova»
- Prova: `test/r546-recupera-com-o-browser.test.js` › «um pedido sem resposta não prende o bot: larga a página, abre outra (só uma) e inscreve»
- Prova: `test/r546-recupera-com-o-browser.test.js` › «a página que alguém fecha, ou o browser que morre, abre-se outra vez e a inscrição acaba»
- Prova: `test/r546-main-que-nao-desiste.test.js` › «com o site em baixo e os ficheiros da sessão e do estado estragados, espera, entra e inscreve»
- Prova: `test/r546-main-que-nao-desiste.test.js` › «o que não passa com o tempo não se repete: sem credenciais, ou sem o Chromium, diz-se logo»

## G9 · Os segredos não aparecem nos registos, e os ficheiros privados só tu os lês

- Prova: `test/c54f-ntfy-e-mascara.test.js` › «C5.4f: mascararTexto cobre o tópico do ntfy (em JSON e em URL) e o segredo do hc-ping»
- Prova: `test/c54f-ntfy-e-mascara.test.js` › «C5.4f: mascararTexto cobre as chaves de API e os segredos (…_API_KEY, …_SECRET)»
- Prova: `test/escrita-privada.test.js` › «escreverPrivado cria o ficheiro a 0600 mesmo com a máscara 022 e não deixa temporários»

## G10 · O que é teu não vai para o repositório nem para um zip

- Prova: `test/saidas.test.js` › «outputs/ está no .gitignore»
- Prova: `test/estado-agendador.test.js` › «o ficheiro está no .gitignore (nunca vai num zip nem para o repositório)»
- Prova: `test/gitignore-zips.test.js` › «o .gitignore ignora qualquer zip (entregas, dumps, fixtures reais), não só os diagnostico-*.zip (A5)»

## G11 · Páginas reais só entram anonimizadas

- Prova: `test/anonimizar.test.js` › «anonimizarPasta: escreve HTML e feed, ignora PNG e MANIFESTO, e o que sai não tem resíduos»
- Prova: `test/anonimizar-aluno.test.js` › «anonimizarPasta sem --nome nem --numero: lê-os das páginas e não sobra nada»

## G12 · O iA não inventa e não favorece a ordem da página

- Prova: `test/beta-d1-sem-vies-da-ordem.test.js` › «D1: na proposta o peso da ordem é sempre 0, mesmo que as preferências tragam outro»
- Prova: `test/retrato.test.js` › «um feed que não é uma lista, ou eventos estranhos, não rebentam nem inventam horários»
- Prova: `test/perfis.test.js` › «C1.4: formulário com várias turmas não inventa qual ficou sem vaga»

## G13 · Quando o site muda e o bot não entende a página, avisa-te para fazeres à mão

- Prova: `test/beta-b2-alerta-do-site.test.js` › «B2 no ciclo: uma página que o bot não reconhece dá o alerta «faz à mão» com as turmas, uma só vez»
- Prova: `test/beta-b2-alerta-do-site.test.js` › «B2 no ciclo: «inscrições ainda fechadas» não alerta (o bot entende a página e espera)»

## G14 · A ordem das UCs é a tua, salvo se pedires a da escassez ou aceitares a que o iA te mostra numa configuração nova

- Prova: `test/beta-f2-ordem-por-escassez.test.js` › «F2: por omissão e com "lista" a ordem é a da lista, sem cópias nem mudanças»
- Prova: `test/r556-ordem-na-config-nova.test.js` › «556: uma configuração com cadeiras, ou com a ordem já escolhida, não muda de ordem nem se anuncia nada»

## G15 · As ferramentas de ensaio e medição não tocam no site real nem gravam

- Prova: `test/beta-f1-medir-abertura.test.js` › «F1: o ambiente do bot é mínimo e seguro: simulação, mock em 127.0.0.1, credenciais falsas; nada do teu ambiente passa»
- Prova: `test/capturar.test.js` › «só leitura: o código de capturar.js não tem nenhuma forma de marcar ou gravar»

## G16 · A CLI não esconde um agendador vivo, e avisa quando ele corre uma versão antiga

Sem estado do agendador mas com o lock de um processo vivo, ou com o `agendador.log` escrito há menos de 2 minutos, a CLI diz que há um agendador a correr sem estado e que deve ser arrancado de novo, em vez de «sem corrida em curso» (R472). Com o agendador à espera da hora H e outra versão instalada no disco, diz «VERSÃO ANTIGA» (R475).

- Prova: `test/r478-garantia-agendador-vivo.test.js` › «G16: sem estado, com o lock de um agendador vivo ou o log escrito há pouco, a CLI não diz «sem corrida em curso»»
- Prova: `test/r478-garantia-agendador-vivo.test.js` › «G16: com o agendador à espera e outra versão instalada, a CLI avisa «VERSÃO ANTIGA»; com a mesma, não»

## G17 · Uma atualização só instala a release oficial, não perde a tua configuração e não apaga a versão anterior

O `sniper atualizar` (R497) confere o sha256 e a assinatura antes de extrair, instala a versão nova numa pasta ao lado, copia para ela os teus ficheiros com as mesmas permissões, e deixa a anterior como estava. Se alguma coisa falhar a meio, não fica nada instalado nem muda o comando `sniper`. Perto da hora H, ou com o agendador a correr fora da automação, recusa.

- Prova: `test/r497-atualizar.test.js` › «R497: sha256 errado: não instala nada»
- Prova: `test/r497-atualizar.test.js` › «R497: assinada por outra chave: não instala nada»
- Prova: `test/r497-atualizar.test.js` › «R497: atualiza para uma pasta nova ao lado, copia os ficheiros do dono com as permissões, e deixa a antiga intacta»
- Prova: `test/r497-atualizar.test.js` › «R497: se as dependências falham, não fica nada a meio e o comando sniper não muda»
- Prova: `test/r497-atualizar.test.js` › «R497: perto da hora H recusa (de 3 h antes a 2 h depois de uma abertura)»
- Prova: `test/r497-atualizar.test.js` › «R497: com o agendador a correr à mão recusa; os ficheiros dele ficam como estão»

## G18 · A caça às vagas só te inscreve onde não tens turma, e nunca troca uma que já tens

A caça (`npm run caca`, R541) só grava com o teu «sim», só numa UC em que a lista não mostra turma nenhuma (ou que o próprio sniper deixou a meio) e só nas turmas que escolheste. Onde já tens turma, só avisa. Ao fim de três recusas seguidas espera que a vaga feche e volte a abrir, e com uma abertura por vir não corre, para a conta ficar livre para o agendador.

A que o agendador liga sozinho depois da hora H (R547) segue as mesmas regras: por omissão só avisa, e só se inscreve se o tiveres escrito no `config.json` e o modo real estiver armado.

- Prova: `test/r541-caca-as-vagas.test.js` › «só se inscreve numa UC em que a lista não mostra turma nenhuma»
- Prova: `test/r541-caca-as-vagas.test.js` › «com turma na UC nunca grava, mesmo com o «sim»: avisa só de uma turma melhor»
- Prova: `test/r541-caca-as-vagas.test.js` › «nunca em ciclo no «Gravar»: ao fim das recusas seguidas espera que a turma feche e reabra»
- Prova: `test/r541-caca-as-vagas.test.js` › «contra o mock, armada: inscreve na UC sem turma e não toca na que já tem»
- Prova: `test/r541-caca-as-vagas.test.js` › «com uma abertura por vir recusa arrancar, sem abrir o site»
- Prova: `test/r547-depois-da-hora-h.test.js` › «por omissão só avisa: não leva o «--inscrever»; com o «sim» do config leva»
- Prova: `test/r547-depois-da-hora-h.test.js` › «não corre em simulação, com «nada», sem UCs por apanhar, ou sem tempo»
- Prova: `test/r547-caca-do-agendador-mock.test.js` › «a caça do agendador passa com a sessão dele, vê só as UCs que faltam, e por omissão não grava»

## G19 · Um plano B nunca choca com uma turma que o sniper já te conseguiu

Com uma configuração feita com o iA (R557), as turmas que chocam com as que já são tuas saltam-se na abertura e na caça às vagas, sem pedir nada ao site. Duas turmas que aceitaste sobrepor de propósito, na proposta, continuam a valer. Uma configuração sem `choques` não tem esta garantia: vale o `conflitosReserva`.

- Prova: `test/r557-planos-b-vivos.test.js` › «557: a ordem viva salta o que choca com o que já tens e deixa para o fim o que tirava a última hipótese a outra UC»
- Prova: `test/r557-choques-contra-o-mock.test.js` › «557: à hora, o plano B que choca com a turma que já ficou é saltado e fica o seguinte; sem choques conhecidos, tudo como antes»
- Prova: `test/r541-caca-as-vagas.test.js` › «557: uma vaga que choca com uma turma que já tens não se tenta nem se avisa; as outras seguem»
