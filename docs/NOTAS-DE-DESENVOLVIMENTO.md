# Plano de Trabalho — Bot de Inscrição em Turmas (InforEstudante)

> **Nota (R161): diário histórico.** Escrito sobretudo em setembro e novembro de 2026, nas primeiras rondas; «Estado atual do projeto» e «Próximo passo imediato» descrevem essa altura, não a de hoje. O estado de hoje está em `SNIPER_PROJECT_STATUS-N.md` e o plano em `ROADMAP.md`. Fica como registo de decisões, incidentes e lições; não se atualiza.

## Objetivo
Garantir que, assim que as inscrições em turmas abrirem no InforEstudante, o teu script se inscreve automaticamente nas turmas que escolheres, sem precisares de estar presente ao computador nesse momento.

## Estado atual do projeto
Já existe uma base de trabalho:
- `test.js` — abre o browser, permite login manual, guarda a sessão em `auth.json`.
- `check-session.js` — reaproveita a lógica de login e já tenta localizar automaticamente os links relacionados com "turmas" / "inscrição" na página principal.
- `auth.json` — ficheiro com o cookie de sessão (`JSESSIONID`) resultante de um login anterior.

⚠️ **Atenção de segurança:** o `auth.json` contém um cookie de sessão válido — é equivalente a uma password temporária da tua conta. Nunca o partilhes, nem o envies para um repositório público (adiciona-o ao `.gitignore`). Sessões deste tipo também costumam **expirar** (minutos a poucas horas de inatividade), por isso não podemos confiar que o `auth.json` atual ainda funcione no dia das inscrições — o plano abaixo já tem isso em conta.

## Riscos e avisos importantes
- **Termos de utilização:** confirma se o regulamento da UC permite automatizar o processo de inscrição em turmas. Isto é para uso pessoal (a tua própria inscrição), não para vender vagas ou agir em nome de terceiros — mas mesmo assim vale a pena confirmares as regras para não correres o risco de a tua conta ser sinalizada.
- **Mudanças na página:** se a UC atualizar o InforEstudante entre agora e o dia das inscrições, os seletores (botões, IDs, formulários) podem mudar e o script parar de funcionar. Por isso vamos incluir sempre um modo de verificação antes do dia D.
- **Falta de garantias:** nenhum script elimina 100% o risco de a vaga esgotar entre o pedido e a confirmação — mas reduz drasticamente a tua desvantagem de não estares presente.
- **Onde vai correr no dia:** como não vais ter acesso ao teu computador, precisamos de decidir onde o script vai efetivamente correr nesse momento (o teu portátil ligado sem vigilância, um servidor/VPS, outro computador, etc.) — isto influencia partes do desenho técnico.

## Fases do trabalho

### Fase 1 — Mapear a página de inscrições
Correr `check-session.js` para confirmar o link exato de "Inscrição em Turmas" e, a partir daí, inspecionar a página seguinte: como são apresentadas as UCs, as turmas, o número de vagas, e qual é o botão/formulário de confirmação de inscrição.

### Fase 2 — Script de "vigia" (somente leitura)
Criar um script que navega até à página de inscrições e apenas **lista** as turmas disponíveis e vagas, sem inscrever em nada. Serve para: validar que a deteção dos elementos está correta e (se quiseres) verificar com antecedência quantas vagas já existem nas turmas que queres.

### Fase 3 — Script de inscrição automática (núcleo do bot)
Com a estrutura da página mapeada, escrever a função que:
1. Recebe a tua lista de UCs/turmas desejadas, por ordem de prioridade;
2. Seleciona a turma pretendida de cada UC;
3. Submete a inscrição;
4. Confirma se teve sucesso (ou se a turma já esgotou) e regista o resultado.

### Fase 4 — Resiliência e re-tentativas
- Deteção de sessão expirada e re-login automático (ou aviso para re-autenticar).
- Lógica de retry: se uma turma estiver momentaneamente indisponível ou o site der erro, tentar novamente em poucos segundos.
- Passar para a próxima opção da tua lista de prioridades se a turma preferida já estiver esgotada.
- Registo (log) de tudo o que o script fez, para revires depois.

### Fase 5 — Modo de teste seguro (dry-run)
Antes do dia real, correr o script em modo "simulação": faz tudo até ao passo de clicar em "confirmar", mas para antes de submeter de facto. Isto permite testar sem risco de te inscreveres por engano numa turma errada.

### Fase 6 — Execução no dia das inscrições
Decidir e preparar onde e como o script vai correr exatamente à hora de abertura (ver secção seguinte), incluindo agendamento (correr automaticamente à hora certa) e uma forma de veres o resultado remotamente (ex: notificação, ficheiro de log acessível).

## Informação que precisamos de decidir contigo
1. **Onde o script vai correr no momento da abertura**, já que não terás o teu computador à mão.
2. **Data e hora exatas** (ou janela) em que as inscrições abrem.
3. **Lista de UCs e turmas desejadas, por ordem de prioridade** (incluindo alternativas caso a primeira opção esgote).

## Decisões já tomadas
- **Onde o script corre:** o teu portátil (macOS), sem estares presente.
- Isto implica **login automático** (via `.env`, nunca guardado no código) em vez de login manual, porque não vais estar lá para autenticar nem para garantir que o `auth.json` antigo ainda é válido.
- Confirmámos que o InforEstudante (UC) corre na plataforma "Nónio", a mesma família de sistema académico de outras instituições — existe inclusive um projeto open-source equivalente para o IPC (`RoubaTurmasISEC`) que confirma que esta abordagem (config com UCs/turmas por ordem de prioridade + hora de arranque agendada) é a forma habitual de resolver este problema.

## Estrutura de ficheiros já criada
```
bot/
├── config.json          # as tuas UCs, turmas por ordem de preferência, dia/hora de arranque
├── .env.example          # copiar para .env com o teu utilizador/password (nunca partilhar)
├── .gitignore             # já protege .env e auth.json
├── package.json
└── src/
    ├── login.js           # login automático (seletores por confirmar — ver abaixo)
    ├── nucleo.js           # funções partilhadas: navegação, "voltar" pela app, deteção da UC
    ├── listarTurmas.js    # modo de reconhecimento: só lista, não inscreve em nada
    ├── inscrever.js        # núcleo do bot (esqueleto — falta ligar à página real)
    ├── testarFluxoSemelhante.js  # ensaio seguro do fluxo, usando "Ver Horário" em vez de "Inscrever"
    └── agendar.js          # espera até à hora definida em config.json e arranca inscrever.js
```

## Nova informação importante (08/09): a secção de inscrição ainda não existe
Confirmámos, ao inspecionar a página real de uma UC, que a secção onde aparece a escolha de turma e o botão de confirmar **ainda não existe no HTML** — não é só um botão desativado, a secção inteira só é criada quando as inscrições abrem. Isto significa que **não há forma de confirmar o seletor exato do botão antes do dia**, por mais que tentemos agora.

Adaptámos a estratégia em conformidade:
- `inscrever.js` já não depende de um seletor fixo. Em vez disso:
  1. **Vigia a página** (recarrega periodicamente) à espera que apareça o código de uma das turmas pretendidas ou um botão com texto típico ("inscrever", "confirmar", "submeter", "gravar").
  2. Quando a secção aparece, tenta várias estratégias de seleção da turma (dropdown, rádio, link, texto exato).
  3. Tenta clicar num botão de confirmação usando correspondência de texto flexível, em vez de um ID fixo.
  4. Guarda **screenshots** antes/depois de cada tentativa em `screenshots/`, para conseguires perceber o que aconteceu mesmo sem estares presente.
  5. Em `DRY_RUN=true`, faz tudo menos o clique final de confirmação — útil para testar assim que a inscrição abrir, antes de confiarmos no modo real.

## Estrutura da página de inscrição — confirmada (vídeo de demonstração)
- Tabela de turmas da UC, uma linha por turma.
- Coluna **"Ver Horário"** com checkbox, seguida da coluna **"Inscrever"**, também com checkbox.
- Só se pode selecionar uma checkbox de "Inscrever" por UC — selecionar outra desmarca automaticamente a anterior.
- Se não houver vagas, a checkbox de "Inscrever" fica **cinzenta/desativada** (não é clicável) — é assim que o bot deteta turmas esgotadas.
- A confirmação faz-se com um **botão verde "Gravar"** no fundo da página, à esquerda do botão "Voltar" — só depois deste clique é que a inscrição fica de facto submetida.

`inscrever.js` já foi atualizado para esta estrutura exata: localiza a linha da turma pretendida, verifica se a checkbox de "Inscrever" está desativada (passa à próxima opção se sim), seleciona-a, e no fim clica em "Gravar" (com scroll automático até ao botão).

### O que isto implica para o dia das inscrições

- É muito provável que a primeira vez que o bot "vir" a estrutura real da página de inscrição seja no próprio dia. Por isso, mesmo com toda a robustez que conseguimos meter no código, há sempre a possibilidade de a heurística falhar à primeira (ex: o botão ter um texto inesperado).
- Recomendação prática: se possível, ter uma forma de veres rapidamente (mesmo que por breves minutos, ex: telemóvel com acesso remoto ao portátil via alguma app de acesso remoto) os screenshots gerados pouco depois da hora de abertura, para confirmares se correu bem ou se é preciso um ajuste rápido.
- Alternativa mais simples: pede a um colega que já tenha feito este processo antes (de anos anteriores) para descrever/mostrar como é a página de escolha de turma — isso já nos dá pistas fortes sobre o texto do botão e o tipo de controlo (dropdown vs. lista), mesmo sem seres tu a testar.

Não tenho acesso à página autenticada do InforEstudante, por isso o `login.js` e o `inscrever.js` têm partes marcadas como **TODO/PENDENTE**: os seletores exatos do formulário de login e da página de inscrição em turmas. O caminho mais fiável para os obteres é:

1. Corre `npx playwright codegen https://inforestudante.uc.pt/nonio/security/login.do`
2. Faz login à mão na janela que abre, e depois navega manualmente até "Balcão Académico > Inscrições em Turmas" e simula (sem confirmar) a seleção de uma turma.
3. O Codegen vai gerando código Playwright real com os seletores certos — copia esse código (ou cola-mo aqui) para eu adaptar `login.js` e `inscrever.js` com os seletores confirmados.

Alternativa mais rápida: corre `node src/listarTurmas.js`, que já tenta abrir a página de inscrições e depois pausa (`page.pause()`) para poderes inspecionar o DOM com o Playwright Inspector.

## Preparar o macOS para ficar sozinho a correr o script
- Impedir suspensão automática durante a janela de execução: correr o agendador com `caffeinate`, por exemplo:
  ```
  caffeinate -i node src/agendar.js
  ```
  (o `-i` impede o sistema de suspender enquanto o processo corre)
- Em Preferências do Sistema > Bateria/Energia, desativa "Colocar o disco em repouso" e suspensão automática durante essa janela, e liga o portátil à corrente.
- Confirma que o Wi-Fi tem "ligar automaticamente" e não vai pedir password outra vez.

## Sessões simultâneas — testado e confirmado (09/09): NÃO são permitidas
Confirmámos experimentalmente que fazer login no telemóvel enquanto a sessão do Mac está ativa **invalida a sessão do Mac**. O InforEstudante não permite duas sessões em simultâneo na mesma conta.

Implicação prática: o telemóvel **não pode ser usado como tentativa em paralelo** ao bot — se o fizeres durante a janela de execução, arriscas invalidar a sessão do bot no pior momento possível (ex: a meio de marcar uma checkbox). O `inscrever.js` já deteta sessão inválida e volta a fazer login automaticamente antes de cada UC, mas isso não resolve o conflito — só significa que cada login (bot vs. telemóvel) vai continuamente derrubar o outro.

**Recomendação: usar o telemóvel só depois, não ao mesmo tempo.**
- Deixa o bot correr sozinho, sem tocares no telemóvel, durante toda a janela crítica.
- Só usa o telemóvel para verificar/corrigir manualmente depois de teres confirmação (ex: acesso remoto ao Mac, ou uma estimativa de que o bot já terminou todas as tentativas) de que a execução automática já acabou.
- Se quiseres mesmo um plano B mais cedo, a única forma seria correr o bot primeiro numa janela mais curta/mais restrita (ex: só as UCs mais críticas) e assumir manualmente as restantes só depois — mas isso tem o mesmo risco de conflito se fizeres isso a meio da execução do bot.

## Reforços de fiabilidade (09/09) — porque não há plano B em tempo real
Como confirmámos que não podes usar o telemóvel em paralelo, o bot tem de aguentar sozinho. Reforços feitos:

1. **Uma UC a falhar não trava as restantes.** Cada UC corre dentro de um `try/catch` — se uma rebentar por qualquer razão inesperada, o bot regista o erro, tira um screenshot, e passa para a UC seguinte. Antes disto, um erro numa UC parava logo todo o processo.
2. **Pop-ups nativos são aceites automaticamente.** Se o "Gravar" disparar uma janela de confirmação (`window.confirm`), o bot aceita-a sozinha — sem isto, o script ficaria preso à espera para sempre.
3. **Navegação com re-tentativas.** No momento de abertura, o servidor pode estar sobrecarregado com muitos alunos ao mesmo tempo — uma falha de rede momentânea já não interrompe a execução, tenta até 3 vezes antes de desistir.
4. **Notificação por push (ntfy.sh) no fim.** Sem precisares de tocar na tua conta do InforEstudante, o bot envia-te um resumo do resultado para o telemóvel via [ntfy.sh](https://ntfy.sh) (grátis, sem conta necessária). Isto é enviado mesmo que a execução termine com um erro fatal.

### Para ativares a notificação
1. Instala a app gratuita **ntfy** no telemóvel (iOS ou Android).
2. Escolhe um nome de tópico único e difícil de adivinhar (qualquer pessoa que o souber vê as tuas notificações) e subscreve-o na app.
3. Mete esse mesmo nome em `config.json` → `notificacao.ntfyTopic`, com `"ativa": true`.

### Mais reforços de código (09/09, 2ª ronda)
5. **O script agora termina sozinho.** Havia um `page.pause()` no fim que faria o processo ficar preso para sempre à espera de interação manual — corrigido para só pausar se pedires explicitamente (`PAUSAR_NO_FIM=true`), nunca na execução real.
6. **Log persistente em ficheiro** (`outputs/execucao-*.log` e `agendador.log`), para conseguires investigar depois mesmo que o Terminal feche ou o Mac reinicie.
7. **Notificação "heartbeat" ao arrancar** — recebes um push logo quando a execução começa, para saberes que o agendador disparou corretamente (mesmo antes de saberes o resultado final).
8. **`agendar.js` reinicia o `inscrever.js` automaticamente** se ele rebentar por completo (não uma UC isolada — um crash geral do processo): eram até 3 vezes; desde a R545, até ao fim da janela.
9. ~~Verificação em PARALELO real (09/09, 3ª ronda). Confirmámos que várias abas na mesma sessão coexistem sem conflito...~~ **CORRIGIDO — ver secção seguinte, isto estava errado.**

## ❌ Multi-aba NÃO funciona — confirmado pela própria aplicação (09/09, 4ª ronda)
O ponto 9 acima estava errado: tentámos mesmo abrir uma aba por UC (5 abas, mesma sessão) e o InforEstudante **bloqueia isto explicitamente**, mostrando em cada aba:

> "Ainda não é possível navegar pela aplicação utilizando múltiplos separadores. Caso esteja a utilizar a aplicação nesse ambiente, por favor tente realizar a operação novamente utilizando apenas um separador e evitando os botões de retroceder e avançar do browser."

Isto explica também os erros aleatórios "UC não encontrada" vistos num teste anterior (09/09, 09:42) — não era falta de tempo nem nome errado, era a app a reagir mal a pedidos concorrentes na mesma sessão.

**Correção feita:** `inscrever.js` foi reescrito para usar **uma única aba** durante toda a execução, com round-robin **sequencial**: verifica UC1, depois UC2, ..., até UC5, e repete a ronda até alguma abrir ou o tempo global esgotar. Entre a verificação de uma UC e a seguinte, o bot volta à lista de inscrições usando o botão/link **"Voltar" da própria aplicação** (nunca os botões de recuar/avançar do browser, como o aviso pede explicitamente); se esse botão não existir ou falhar, refaz o caminho todo por navegação nova (Página inicial → "Inscrições em Turmas" → "Selecionar"), o que também não conta como "histórico do browser".

**Implicação prática:** perde-se a velocidade teórica do paralelismo, mas ganha-se fiabilidade (que é o que importa no dia real). Com só 5 UCs e cada verificação a demorar poucos segundos, uma ronda completa continua a ser rápida.

Testado com `DRY_RUN=true HEADLESS=false` e o utilizador confirmou que já funciona sem o aviso de múltiplos separadores aparecer.

### Outra vez as várias abas (R555): o que se investigou
O dono pediu para procurar uma maneira de contornar o limite. Usaram-se as páginas reais guardadas e os registos de pedidos de novembro; nada se experimentou no site.

- **O formulário do «Gravar» não diz de que cadeira é.** O endereço é sempre `inscrever.do?method=submeter` e não há nenhum campo escondido. Tudo indica que o servidor guarda na sessão a última cadeira aberta. Com duas abertas, um «Gravar» pode ir para a errada, e não há forma de o provar seguro sem gravar a sério.
- **Os pedidos da mesma sessão parecem ser atendidos quase em fila:** o «Gravar» demora mais quando outro pedido da sessão ainda decorre (correlação de 0,86 em 10 gravações; o declive é 0,66, por isso não é uma fila perfeita). Várias abas ganhavam menos do que parece.
- **Duas sessões não servem:** entrar uma segunda vez na conta invalida a primeira (confirmado em setembro).
- **Pedir as páginas por trás, sem abas** (`fetch`, ou outra janela), usa a mesma sessão e tem o mesmo problema.
- **Saltar o «Voltar»** entre cadeiras poupava menos de 0,15 s, e só nas que ainda estão fechadas.
- **A cadeira mais importante não ganhava nada:** é a primeira a ser pedida, e as abas só adiantavam as seguintes.

Conclusão: uma aba. O que se ganhou veio de não pedir o calendário (D481).

## Ensaio do fluxo com a coluna "Ver Horário" (09/09, 5ª ronda)
Como a coluna "Inscrever" ainda não existe, não havia forma de testar `entrarNaPaginaDaUC` + `garantirNaListaDeInscricoes` (voltar pela app) em condições reais repetidas, várias UCs seguidas. O utilizador reparou que a coluna **"Ver Horário"** (já visível agora, com checkboxes todas marcadas por predefinição) tem a mesma estrutura de tabela — dá para ensaiar a navegação sem nenhum risco, desde que:
1. **Nunca se clique em "Gravar"** (só existe o botão "Voltar" enquanto as inscrições não abrem).
2. **O estado original das checkboxes seja restaurado** antes de sair da página — rede de segurança extra, para o caso (não confirmado) de a checkbox gravar algo via AJAX ao ser clicada.

**Refactor feito para isto ser um teste válido do código real:** as funções de navegação partilhadas (`navegarComRetries`, `secaoDeInscricaoAberta`, `entrarNaPaginaDaUC`, `garantirNaListaDeInscricoes`, `guardarScreenshot`) foram extraídas de `inscrever.js` para um novo módulo `src/nucleo.js`, importado por ambos. Assim, o script de ensaio usa exatamente o mesmo código que o bot real vai usar no dia — não uma cópia que possa divergir.

**Novo ficheiro:** `src/testarFluxoSemelhante.js` — percorre as UCs do `config.json`, entra em cada uma, desmarca todas as checkboxes "Ver Horário" exceto a da turma preferida (primeira opção), tira screenshot (`teste-fluxo-*.png`), restaura o estado original, e volta à lista usando `garantirNaListaDeInscricoes` — validando assim, em condições reais e repetidas (uma vez por UC), exatamente as partes mais frágeis do bot: encontrar a linha certa da UC e voltar à lista sem usar os botões do browser.

Corre-se com `node src/testarFluxoSemelhante.js` (usa `HEADLESS=false` para acompanhares visualmente). Não depende de `DRY_RUN` porque nunca chega perto de um "Gravar".

### ⚠️ Incidente na 1ª execução do ensaio (09/09) — corrigido
Na primeira vez que o ensaio correu, uma das UCs ("Tecnologias da Informática e Computadores") tinha uma checkbox de "Ver Horário" **desativada** (`disabled`, provavelmente uma turma fixa/sem permissão de alterar). O código tentava desmarcá-la na mesma, e o Playwright ficou preso 30 segundos à espera que ela ficasse clicável (nunca fica, está desativada) até desistir com erro — e como isto aconteceu a meio do "desmarcar todas exceto a alvo", a função rebentou **antes de chegar ao passo de restaurar o estado original**. Ou seja: nessa UC específica, algumas checkboxes ficaram desmarcadas sem serem repostas automaticamente.

O `onclick="javascript: trataTurma(...)"` nas checkboxes reais confirma, já agora, que isto **grava mesmo por AJAX ao clicar** — não é preciso "Gravar" para ter efeito na visibilidade do horário — o que valida a preocupação original de restaurar o estado.

**Correção:** `testarFluxoSemelhante.js` agora (a) nunca mexe em checkboxes desativadas (nem para desmarcar nem para restaurar — ficam tal como estavam, já que não podem ser alteradas de qualquer forma), e (b) o passo de restauração está num `try/finally`, por isso corre sempre, mesmo que a seleção rebente a meio por qualquer motivo imprevisto.

**Nota para o utilizador:** por causa deste incidente, pedimos para confirmares manualmente se a UC "Tecnologias da Informática e Computadores" ficou com o "Ver Horário" tal como estava antes (linhas 0, 1 e 2 podem ter ficado desmarcadas) — corrige à mão se necessário antes de repetires o ensaio com a versão corrigida.

## ⚠️ Checklist do Mac em si — o maior risco que resta
Todo o código pode estar perfeito e mesmo assim falhar por causa do computador. Antes do dia:

- **Desativa atualizações automáticas do macOS** (Preferências > Geral > Atualização de Software > desliga "Atualizar automaticamente") — uma atualização a meio da noite pode reiniciar o Mac sem aviso.
- **Cuidado com a tampa fechada**: em MacBooks, fechar a tampa suspende o Mac mesmo com `caffeinate` a correr, a menos que estejas em "modo clamshell" (tampa fechada + ligado a um monitor externo + rato/teclado). Ou deixa a tampa aberta durante a janela toda.
- **Liga por cabo de rede (Ethernet) se possível**, em vez de Wi-Fi — é mais estável para uma operação crítica de poucos minutos. Se só tiveres Wi-Fi, confirma que a rede tem sido estável.
- **Confirma a data/hora automática** está ativada (Preferências > Geral > Data e Hora), para o relógio do Mac não estar dessincronizado na hora de disparar o `agendar.js`.
- **Fecha outras apps** que possam gerar pop-ups ou pedir reinício (ex: apps com atualizações pendentes).
- Corre um teste completo do `agendar.js` + `inscrever.js` de ponta a ponta pelo menos uma vez antes do dia real, com uma hora próxima no futuro.

## Próximo passo imediato
1. Preencher `config.json` com as tuas UCs/turmas reais e a data/hora de abertura das inscrições.
2. Copiar `.env.example` para `.env` e preencher as credenciais.
3. Correr `npx playwright codegen` (ver acima) para confirmarmos os seletores reais e eu completar `login.js` e `inscrever.js`.


## Ronda 6 (23/11/2026) — Porque falhou nas inscrições do 1.º semestre, e correção
**O que aconteceu a 10/09:** o bot arrancou a horas, detetou a coluna "Inscrever" ao fim de ~1 s da abertura (11:00), mas abortou TODAS as UCs com "encontrei 4 linhas diferentes que parecem corresponder à turma X" e nunca marcou nada.

**Causa:** a página real põe a tabela de turmas dentro de 3 níveis de tabelas de layout. O filtro `tr` + texto apanhava a linha real MAIS as 3 `<tr>` que a envolvem (4 no total); o filtro de ">=2 checkboxes" não as excluía porque as `<tr>` contentoras também contêm as checkboxes da linha interior. O mock só tinha 1 nível de aninhamento (2 correspondências), por isso os ensaios nunca falharam.

**Correção:**
1. `nucleo.js` → `linhasDaTurma()`: só considera `<tr>` "folha" (sem nenhuma `<tr>` lá dentro) cuja primeira célula é exatamente o código da turma. Funciona com qualquer profundidade de aninhamento.
2. Mock com 3 níveis de aninhamento (igual à página real). O código antigo falha neste mock com os mesmos "4 linhas"; o novo inscreve 5/5.
3. Quando uma turma não é encontrada ou é ambígua, grava o HTML completo da página em `debug/` — para perceber depois o que o bot viu.
4. Alertas de "ambígua"/"estado inesperado" limitados a 1 por turma (antes disparavam um push por ronda durante até 45 min).
5. `config.json` com campos "PREENCHER" — o bot recusa arrancar enquanto não forem preenchidos.
6. `.env.example` sem credenciais.

**Antes do dia (2.º semestre):** preencher `config.json`; correr o ensaio com mock; correr `DRY_RUN=true` quando a coluna "Inscrever" abrir (se possível); só depois o real.


### Correções e descobertas de 23/11 (HTML/JSON reais exportados com `npm run exportar`)
- **Correção de nota anterior:** o "Ver Horário" (`trataTurma`) e o "Inscrever" (`checkInscricao`) só mostram/escondem/marcam coisas NO BROWSER. Não gravam nada no servidor — só o "Gravar" grava. (A nota antiga "grava por AJAX ao clicar" estava errada.)
- A checkbox de inscrição tem `name="inscrever"`; turmas SEM vagas não têm checkbox, têm `<span class="remember">Sem vagas</span>`. O botão é `#botaoGravar`. O bot passou a usar isto.
- A página real tem a tabela de turmas dentro de 3 tabelas de layout (page > zone > zonecontent): confirmado no HTML real, o código antigo contava 4 linhas por turma e o novo conta 1.
- O calendário vem de `inscrever.do?method=actualizaDados&start=<ms>&end=<ms>` (JSON com todas as aulas da UC + as turmas já inscritas noutras UCs, `className: classeHorario2`).
- **Novo: `npm run verificar`** — só leitura. Lê os horários de cada turma do config.json e avisa se a 1.ª opção de cada UC se sobrepõe a outra UC do config ou a aulas já inscritas. Correr na manhã do dia, e sempre que alterarem turmas.
- **Novo: `npm run exportar`** — guarda HTML/JSON/screenshot de uma UC em `debug/` (para diagnosticar).

## Ronda 7 (23/11/2026) — Operação, telemetria e ensaio de recuperação

**Melhorias concluídas:**

1. O agendador sincroniza o instante com o cabeçalho `Date`, inicia o browser antes da abertura e mantém a sessão aquecida com keep-alive. O subprocesso transmite logs ao vivo.
2. Novos comandos cobrem preflight, otimização de opções, estado, relatório, diagnóstico, limpeza segura e modo vigia sem submissão. Login e push de teste são ações explícitas do `preflight`; otimização apenas sugere e não reescreve a configuração.
3. A telemetria regista método, caminho sanitizado, status e duração de pedidos do browser. Os ficheiros de execução permitem gerar um resumo pós-execução.
4. O diagnóstico mascara texto conhecido e exclui imagens PNG por omissão. É possível incluir screenshots com `--incluir-screenshots`, mas as imagens não são alteradas e devem ser revistas manualmente antes de partilhar.
5. O modo vigia consulta vagas, impõe intervalo mínimo de 30 segundos e apenas notifica; nunca clica em Gravar.
6. O mock injeta erros HTTP 503 de forma determinística por seed. `npm run ensaio-caos` executa o fluxo completo em browser contra o mock, em `DRY_RUN`, e valida que as quatro UCs são recuperadas sem qualquer inscrição real.
7. `docs/AUTOMACAO-MACOS.md` documenta o despertar com `pmset`, manter o Mac acordado e iniciar/parar um LaunchAgent.

**Validação desta ronda:** `npm test` passa sem TODOs e `npm run ensaio-caos` injeta uma falha 503, recuperada pelo bot, antes de concluir quatro UCs simuladas.

### Checklist final para a véspera

- [ ] Rever data/hora, nomes e códigos em `config.json`; não deixar `PREENCHER`.
- [ ] Rever `.env` e testar `npm run preflight -- --login` quando o acesso às turmas estiver disponível.
- [ ] Executar `npm test`, `npm run ensaio-caos` e `npm run verificar`.
- [ ] Rever manualmente a sugestão de `npm run otimizar` e atualizar opções se necessário.
- [ ] Confirmar notificação ntfy (opcional, `npm run preflight -- --ntfy`), hora automática, alimentação e suspensão do Mac.
- [ ] Iniciar `npm run agendar` com antecedência e não iniciar sessão em paralelo noutro dispositivo.
- [ ] Depois, consultar `npm run estado` e `npm run relatorio`; partilhar diagnóstico só após rever os ficheiros incluídos.


### Correção da confirmação de sucesso (23/11, revisão)
- No feed real, a turma da PRÓPRIA UC em que estás inscrito vem **sem** `className` (só as turmas de OUTRAS UCs vêm com `classeHorario2`; o verde do calendário é aplicado no browser). Por isso `confirmarEventoInscrito` sozinho dava sempre "não confirmado" no site real — e o bot voltava a gravar em loop. O mock não apanhava isto porque o feed dele marcava a turma própria.
- `confirmarSucesso` confirma agora pela coluna "Turmas" da lista (`turmasNaLista`) e usa o feed só como segunda opinião.
- Limite de segurança: depois de `MAX_GRAVACOES_SEM_CONFIRMACAO` (3) gravações sem confirmação, o bot desiste dessa UC, avisa por push e pede verificação manual.
- `npm run preflight -- --login` mostra o que a coluna "Turmas" da lista tem para cada UC (só leitura) — serve para validar o leitor no site real sem gravar nada.

## Ronda 8 (24/11/2026) — G-1 e G-2 no site real

Primeira vez que o bot leu páginas reais do 1.º semestre desde o `capturar`. Só leitura; nada foi gravado.

**G-1 (`npm run preflight -- --login`, 6 UCs):** sem falhas. Login real, UCs e códigos de turma encontrados; relógio do servidor a menos de 1 s (offset de -821 ms). A coluna «Turmas» da lista lê-se assim: uma turma como `TP2`; duas turmas na mesma UC como `PL9 e TP1` (separadas por « e », a PL antes da TP); nenhuma turma como texto vazio. Quem ler isto (C1.9, a confirmação) tem de separar por « e » e não depender da ordem.

**G-2 (`npm run capturar`, 10 UCs, 0 erros):** 77 a 165 eventos por feed. O estado classificado foi `inscricoes_abertas` em 5 UCs (as 5 em que o aluno já estava inscrito) e `desconhecido` nas outras 5 (as que não tinham inscrição). Por esclarecer: o que a página destas 5 mostra e porque o `classificarEstadoPagina` não a reconhece (C0.2 fatia c). Não há captura de uma UC «sem vagas» nem de uma fechada.

**Onde aparecem os docentes** (para o C0.6): no feed, no campo `text` do evento, depois de `<b>Docente(s):</b>`, com dois docentes separados por « e »; no HTML da página da UC, numa célula `<td class="contentLeft">` com os docentes separados por `<br>`; e repetidos nos tooltips (`nonio-tooltip`), em linhas muito compridas.

**Anonimizador em uso real:** a primeira tentativa foi recusada, bem. Houve duas causas: dois docentes colados num só `--docente` (no site estão separados) e um falso positivo do «nome» (o apelido «Alves» do aluno dentro de «Gonçalves»). Com os docentes separados, passou. Foram revistos 21 ficheiros (HTML e feeds) sem resíduos do nome, do número, de emails, de números de 10 dígitos, de fotos e de `args`. O zip feito no macOS traz `.DS_Store` e `__MACOSX/`, que não devem entrar no repositório.

**Achado (C1.9):** o `executarInscricao` percorre `opcoes` como alternativas e pára na primeira que resulta, por isso o bot inscreve numa só turma por UC. UCs com TP + PL (como a da lista com `PL9 e TP1`) precisam de suporte novo antes do dia D.
