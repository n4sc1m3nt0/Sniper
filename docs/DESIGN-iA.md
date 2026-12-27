# Design do iA (Intelligent Autopilot) — o que o autopiloto pode ser (R193, só docs)

Pedido do dono na ronda 193: «Quero que o autopiloto iA seja verdadeiramente poderoso. É isto que vai elevar o Sniper de projeto de hobby a produto de ponta. Dá-lhe tudo.»

Este documento alarga a definição fechada na R192 (D204, em `docs/PLANO-iA-E-LANCAMENTO.md`, secção 1). Tudo aqui é **por aceitar** (D208 a D214 no ROADMAP), exceto o que o dono já decidiu (D209, D213 e D215, na R194). **Nada foi feito em código nem em testes**, e nada daqui foi corrido: onde digo «hoje» é o que se leu no código e nas fixtures reais desta ronda.

**iA = *Intelligent Autopilot*:** regras, pesquisa e estatística local. Não é inteligência artificial e não usa modelo de linguagem (D198).

## 1. A promessa

Duas frases que o produto tem de cumprir, e que servem de medida:

1. **O utilizador não escreve nada.** Da instalação à configuração confirmada, tudo o que a plataforma já sabe (UCs, turmas, horários, salas, vagas, datas) vem de lá; o utilizador só diz o que quer.
2. **O utilizador sabe sempre o que vai acontecer e porquê.** Cada escolha tem uma razão; cada plano de recurso está verificado; cada mudança da plataforma é notada; e no dia D há uma só vista que diz «pronto» ou «falta isto».

**O iA é o caminho principal** (D315, R333; escrito na R348). O Enter do Estado e o fim das boas-vindas abrem-no, e ele começa pelo que falta. Turmas, Configurações e Automação são o controlo manual avançado: fazem o mesmo de sempre e o iA nunca é a única via para algo que já se fazia à mão. Esta secção descreve a promessa; a secção 10 descreve o caminho.

## 2. Os limites (só os do dono) e o que ficou permitido

**Reescrito na R194, por instrução do dono.** Na R193 escrevi aqui uma lista de «bloqueios» tirada das regras do projeto. O dono disse que não escreveu essas regras, que **os únicos limites que impôs são três**, e que de resto se pode permitir tudo (D215). Fica assim:

**Os limites do dono**

1. **Várias abas:** não. O Nónio não as suporta (e não admite duas sessões na mesma conta, confirmado em `docs/NOTAS-DE-DESENVOLVIMENTO.md`).
2. **Servidor:** não. O Sniper é local; as credenciais ficam na máquina do dono.
3. **Modelo de linguagem:** não (D198).

E um limite **técnico**, que não é vontade de ninguém: **não gravar sem haver forma de confirmar o resultado** (regra 4: «incerto» não é «falhou»), porque sem isso nem o bot sabe o que aconteceu.

**O que o iA pode fazer (levantado na R194)**

| Antes (R193) | Agora |
| --- | --- |
| Armar a gravação real ficava fora do iA | **O iA arma** (`DRY_RUN=false`) dentro do seu fluxo. Quem grava é o bot (`agendar`, `inscrever`), que o iA arma e agenda (D209) |
| «Não contorna limites» | **Sem limite de pedidos** (D216, R195): o teto de 10 por segundo foi removido do código (`src/limitePedidos.js` já não existe); a velocidade é um objetivo do produto. Desde a R551 (D479) o ritmo adapta-se ao servidor e cumpre a pausa que ele pedir |
| «Uma conta, sem paralelo» | **Continua assim, por decisão do dono (R195):** o Sniper serve para a pessoa se inscrever a si própria; **várias contas não são permitidas**. Os perfis do C3.6 são cenários da mesma pessoa |
| A troca de turma só com evidência e «sim» | **O iA pode fazer a troca** (D213). Falta saber o que o site faz ao substituir (G-4): é dependência técnica |
| «Contornar proteções do site» proibido | Deixou de estar proibido nas regras. Hoje não há nenhum captcha no fluxo; se aparecer um, o bot pára e avisa, e **não está planeado nenhum mecanismo para o derrotar** |
| «Adaptar-se sozinho se o site mudar» não | **Deteta e recusa** (P7): mudar um seletor só com um teste contra uma fixture real (regra 3). Isto não é uma proibição, é a forma de não gravar na turma errada |

**Autonomia (D214, por aceitar).** Com as proibições fora, cada ação com efeito real (armar, trocar, escrever a config, ligar a automação) tem dois modos, que o dono escolhe por ação: **com confirmação** ou **autónomo**. Proponho arrancar tudo com confirmação, só como ponto de partida; o dono liga o autónomo, ação a ação.

## 3. Capacidades

Três níveis. O nível 1 é o que a R192 fechou (D204); os níveis 2 e 3 são o pedido desta ronda.

### Nível 1 — Essencial (D204; fatias I1 a I6)

Ler, propor, agendar, vigiar. Ver `docs/PLANO-iA-E-LANCAMENTO.md`.

### Nível 2 — Poderoso (fatias P1 a P10)

**P1 · O retrato da plataforma.** Um modelo de dados único, em JSON puro, com tudo o que o iA leu: UCs, turmas por tipo, horários, salas, vagas, datas de abertura e fecho, docentes. Cada leitura gera um **retrato** com data e hora; guarda-se o histórico e compara-se um com outro (o que apareceu, o que desapareceu, o que mudou). **É a base de tudo o resto e fica no núcleo** (princípio 7). A I2 (a leitura única) é o primeiro retrato; a P1 acrescenta a versão, o histórico e a comparação.
- O que a plataforma dá hoje (visto nas fixtures reais): a lista tem «Código, Nome, Regime, Turmas, Data Início Inscrições, Data Fim Inscrições»; a página da UC tem «Turma, Docente(s), Número Aulas, Vagas»; o feed tem, por aula, início, fim e o título com a **sala e o edifício** (por exemplo «DEI - C5.4»).
- Os retratos têm dados pessoais (horário, turmas, docentes): ver D210.

**P2 · O planeador completo.** Hoje o `src/otimizador.js` pesa dias livres, janelas horárias e a ordem das opções, e trata as sobreposições como prioridade superior. O iA acrescenta, por camadas:
- **Restrições duras:** sem sobreposições; turmas já inscritas fixas; **horas indisponíveis** (por exemplo um emprego), que o utilizador pode **importar de um `.ics` seu**, lido só na máquina. **Feito na R287 (P2c-1):** as horas indisponíveis escritas à mão em `preferenciasHorario.indisponiveis` (blocos semanais `{ dia, inicio, fim, nome? }`), tratadas como aulas fixas em cada data em que há aulas; uma turma que as toque conta como sobreposição. **Feito na R288 (P2c-2a, D282):** o leitor de iCalendar (`src/leitorIcs.js`, puro): eventos com hora em UTC, com `TZID` ou flutuantes, convertidos para a hora de Lisboa; repetição semanal (`BYDAY`, `INTERVAL`, `WKST`, `UNTIL`, `COUNT`), `EXDATE` e ocorrências alteradas (`RECURRENCE-ID`); os eventos de dia inteiro e os marcados como livres ficam de fora, com um aviso; o que não sabe expandir (outras frequências, `RDATE`, `EXRULE`, `BYDAY` com posição, fusos que o `Intl` não conhece como «Customized Time Zone») é **recusado com a razão**, nunca adivinhado. **Por fazer (P2c-2b, D283):** ligar à proposta (o caminho do `.ics` no `config.json`, a janela, e a proposta que se recusa se houver eventos recusados).
- **Preferências ponderadas:** dias livres, janelas, **buracos entre aulas**, máximo de horas por dia, hora de almoço livre, **mudanças de edifício** entre aulas seguidas (o edifício vem no título do evento; **feito na R301, P2e-1:** `mudancaEdificioMax` e `pesos.edificio`), docentes preferidos ou a evitar. **Feito na R298 (P2d-1, D292, D293):** os buracos (`buracoMaximo`), o máximo de horas por dia (`maxHorasPorDia`) e o almoço livre (`almocoLivre`) em `src/custosDoDia.js`; não se somam por turma nem por par, dependem do horário inteiro de um dia, por isso a pesquisa com poda só os conta nas folhas (o limite inferior deles é 0) e dá a mesma saída que a exaustiva. **Por fazer (P2d-2, D292):** mostrar `motivosDoHorario` na proposta, no autopiloto e na CLI.
- **Resultado:** não uma só combinação, mas as **melhores N**, com **Plano A, B e C**, a razão de cada escolha, os **trade-offs** («para teres a sexta livre perdes a manhã de quarta») e a simulação **«e se»** («se esta turma esgotar, o que acontece ao resto?»).
- **R302 (P2e-2a):** o retrato leva os docentes de cada turma (do feed), só localmente; o custo dos docentes preferidos ou a evitar é a P2e-2b.
- Os docentes só entram no planeador **localmente**: as fixtures do repositório têm-nos anonimizados (D10), por isso os testes usam «Docente N».
- **Medido na R282 (P2a, `npm run medir-espaco`, cenário inventado, 2 núcleos, Node 22):** o tamanho do espaço de procura (dezenas de UCs com várias turmas cada) pode ser grande; a pesquisa tem de ter poda e um teste de desempenho. Não sei ainda se chega a pesquisa exata; mede-se antes de prometer.
- **Medido na R283 (P2b, pesquisa com poda em `src/otimizador.js`, cenário inventado, mesma máquina):** a poda corta um ramo quando o custo já somado mais o mínimo que cada grupo que falta ainda tem de custar não bate a melhor solução (conflitos, depois pontuação); a ordem de exploração é a da exaustiva, por isso a saída é a mesma, desempate incluído (`otimizarOpcoesExaustivo` fica como oráculo; 400 pedidos aleatórios iguais nos testes). Os conflitos entre duas turmas calculam-se uma vez por par e **não são simétricos** (a chave usa o título do segundo conjunto), por isso a ordem dos argumentos é a da exaustiva. **Quando há solução sem conflitos** a poda resolve em milissegundos mesmo com 10¹⁰ combinações (10×10: 401 nós, 3 ms; a exaustiva a 8×8 levou 185 s e a poda 3 ms). **Quando a solução sem conflitos existe mas é difícil de achar** o limite era fraco, porque só conhecia os conflitos com as aulas já inscritas e não os que as escolhas futuras vão causar com as já feitas: 20×3 levou 118 ms (52 726 nós) e 30×3, 40×3 e 30×4 não acabaram em 60 s (a R283 chamou-lhes «conflito inevitável», o que estava errado para 20×3, 24×3 e 30×4: o ótimo tem 0 conflitos). Isso é a P2b2 (D279). O limite de 50 mil combinações da proposta **não** subiu nesta ronda.
- **Medido na R284 (P2b2, D279, mesma máquina e cenários inventados):** a procura passa a escolher o grupo mais apertado primeiro (mais conflitos mínimos, menos turmas nesse mínimo), com as melhores turmas primeiro, e o limite inferior conta, por grupo futuro, o mínimo de conflitos com as aulas inscritas e com as escolhas já feitas. Como a ordem deixa de ser a original, o desempate da exaustiva («a primeira achada») passa a ser a menor escolha em ordem lexicográfica pela ordem original: compara-se nas folhas, e com custo igual só se corta quando o prefixo decidido já é maior. A pontuação final recalcula-se pela ordem e pela aritmética da exaustiva; com pesos **fracionários** duas somas iguais podem diferir no último bit e a exaustiva desempata por isso, por isso aí só se corta com folga e nunca pelo prefixo (um erro real que o teste dos pesos fracionários apanhou). **Resultado (nós visitados / tempo):** 20×3 3 292 / 51 ms (antes 52 726 / 118 ms); 24×3 16 330 / 146 ms (antes 647 353); 30×4 651 565 / 9,4 s (antes não acabava em 60 s); 30×3, que tem mesmo 3 conflitos inevitáveis, 4,4 milhões / 40 s; 40×3 e 50×4 ainda passam de 60 s. O custo e o tempo dependem do aperto do cenário e não do número de combinações (30×3 tem 2×10¹⁴ combinações e acabou em 40 s; 30×4 acabou em 9 s). Por isso o limite de 50 mil combinações da proposta, que mede a coisa errada, **não** subiu: é a D280.
- **Feito na R285 (P2b3, D280):** `src/proposta.js` deixa de recusar pelo número de combinações (o `demasiado-grande` e o limite de 50 mil saem) e passa a ter um **orçamento de nós** (`ORCAMENTO_DE_NOS = 300 000`, cerca de 3 s nesta máquina; cerca de **100 mil nós por segundo**, medido na R284: a estimativa de 1 a 2 milhões da D280 estava errada). `otimizarComEstatistica` aceita o orçamento e só pára depois da primeira solução inteira; devolve `completa: false` e a melhor achada. A proposta traz `procuraCompleta` e o autopiloto avisa («Procura incompleta … escolhe menos UCs») em vez de recusar. **As 10 UCs reais de uma vez resolvem-se em 58 nós e 12 ms, com 0 conflitos** (a recusa «demasiadas combinações» que o dono via com as 10 UCs deixa de acontecer). Uma proposta com sobreposições continua recusada, também com a procura incompleta (e nesse caso pode existir uma sem sobreposições que não se achou).
  O otimizador atual é exato e **sem poda**: custa cerca de **5 a 8 µs por combinação** com 15 aulas por turma (e cerca de 28 µs com 40), e a conta é o produto das opções de cada grupo (UC e tipo de aula). Resultados: 6 grupos de 8 turmas (262 mil combinações) 1,3 s; 7 de 8 (2,1 milhões) 12 s; 8 de 6 (1,7 milhões) 12 s; 8 de 8 (16,8 milhões) 121 s. A 10 grupos de 8 já seriam cerca de 12 minutos, e dezenas de UCs são impossíveis. **Conclusão:** a pesquisa exata sem poda serve até cerca de um milhão de combinações (segundos); acima disso é preciso poda (ramificar e limitar) e uma matriz de conflitos entre pares de turmas calculada uma vez. O limite de 50 mil combinações da `src/proposta.js` mantém-se até lá. **Ainda por medir:** o ganho da poda, e o custo das camadas novas (buracos, máximo por dia, almoço, edifícios), que se somam por nó.

**P3 · A estratégia de abertura (plano de recurso sem conflitos).** Um defeito real, achado nesta ronda: o `npm run verificar` compara cada opção de uma UC **só com as 1.ªs opções das outras UCs** (o próprio `src/verificar.js` diz-o na nota do fim). Se a 1.ª opção de duas UCs esgotar na mesma abertura, o bot tenta as 2.ªs opções, e **essa combinação nunca foi verificada**. O iA verifica **todas as cadeias de recurso**: qualquer opção de qualquer UC contra as das outras, e escolhe e ordena as opções para que **nenhuma combinação possível** tenha sobreposições (R1 e R3). Se não houver forma de o garantir, diz quais as combinações que ficam com risco.
- As **vagas** lidas ajudam a ordenar quando a página está aberta; **antes da abertura podem não dizer nada**, e o iA não decide só por elas.

**P4 · O ensaio com os dados reais.** O `ensaio`, o `ensaio-caos` e o modo *replay* usam hoje o mock e as fixtures genéricas. O iA gera, a partir do retrato, um **cenário do mock com as UCs e as turmas do próprio utilizador** (e as falhas do `ensaio-caos`: 5xx, sessão expirada, esgotar a 1.ª opção) e corre o ensaio completo, com a linha do tempo do que aconteceria. Continua a usar **só o mock**: é um ensaio.

**P5 · A prontidão do dia D.** Uma só vista, ligada ao go/no-go (C1.5, G-5), que junta: `preflight`, `verificar` (agora com as cadeias de recurso, P3), `deriva`, a guarda do computador, os alertas testados, a sessão válida, a deriva do relógio, e **se a proposta confirmada ainda bate com o retrato mais recente**. Cada item é semáforo e diz **o que fazer** se não estiver verde. É o ecrã do go/no-go, não um número inventado.

**P6 · O vigia de vagas e a troca assistida.** A própria página diz (fixture real, texto da lista de espera): *«A intenção de inscrição não resultará numa inscrição automática em turma assim que existirem vagas disponíveis nem confere prioridade na inscrição. Deverá estar atento ao número de vagas disponíveis em turmas para que possa proceder à inscrição.»* Ou seja, a plataforma **não** inscreve sozinha quem está em lista de espera. O iA vigia as vagas das turmas que o utilizador quer (o `vigia` de hoje, C3.3, que só avisa, D3), com o ritmo mínimo da regra 5, e **propõe a troca** quando abre uma vaga que melhora o plano. O iA **pode fazer a troca** (D213), com a autonomia que o dono escolher (D214); falta a evidência do que o site faz ao substituir (C3.4, G-4), que é dependência técnica.

**P7 · A deteção de mudanças do site (R5).** O iA compara a estrutura das páginas com a que conhece (a `deriva` de hoje, C2.3, faz a classificação e as tabelas). Se o site mudou, o iA **recusa** propor ou agendar e **avisa**; não tenta adivinhar.

**P8 · Cenários.** Vários cenários lado a lado (por exemplo «sem sextas» e «manhãs livres»), apoiados nos perfis que já existem (C3.6, `configs/<perfil>.json`), com a comparação dos trade-offs. O utilizador escolhe um.

**P9 · A calibração local.** O iA usa as **medições do próprio computador** (as latências do C1.8, a deriva do relógio, os ensaios) para **sugerir** valores (`warmupMinutos`, `keepAliveSegundos`, `timeoutEsperaMinutos`). É estatística sobre os dados locais: **sugere**, e só altera sozinho se o dono ligar o autónomo (D214); nada sai da máquina.

**P10 · O relatório e a exportação.** Depois da abertura, o pós-mortem e o relatório que já existem, mais um **resumo do plano** que se pode partilhar **anonimizado** (sem nome, número, nem docentes), e o `.ics` (C3.5).

### Nível 2b — Dominar (fatias P11 a P37; R196, por aceitar, D217 a D219)

Pedido do dono na R196: o iA tem de ser «imparável» e o Sniper «o indisputável melhor gestor de horários». Tudo abaixo respeita os limites do dono: **uma conta, uma sessão, uma aba, local, sem modelo de linguagem**, e o Sniper inscreve **a própria pessoa**. A medida de sucesso é honesta: **ninguém garante uma vaga, porque quem decide é o servidor da plataforma**; o que o Sniper garante é estar sempre pronto no instante H, escolher a melhor ordem possível, nunca gravar por engano e explicar tudo. As estimativas dizem que o são.

**Bloco A · Velocidade e resistência no dia D** (o que mexe no caminho do bot; cada item só entra com medição no mock e, onde toca no site real, com fixture real, regra 3)
- **P11 · Disparo calibrado.** O instante de partida compensa a latência medida do próprio computador (C1.8, P9) e o relógio usa a **mediana de várias amostras** do cabeçalho `Date` (hoje há uma sincronização, `src/relogio.js`; a deriva já é medida). Mede-se o tempo da abertura ao primeiro POST e o objetivo é reduzi-lo, ronda a ronda.
- **P12 · Página pronta.** A sessão já está na página da UC certa, com o formulário carregado, a ligação quente (keep-alive) e a seleção feita; ao chegar o H falta só o último passo. Estende o aquecimento de hoje (`src/warmup.js`).
- **P13 · Caminho rápido.** Gravar pelo pedido direto da sessão em vez de clicar, e um browser sem imagens, letras nem media (menos tempo a carregar). **Só se a medição no mock e a evidência real o provarem**; falha fechado para o caminho clicado; se não houver confirmação, o estado é «incerto» e reconcilia-se (regra 4); nunca se repete o «Gravar» em ciclo. Pede a evidência de G-4 (D218).
- **P14 · Ordem por escassez.** Dentro da única aba, as UCs e as opções tentam-se pela ordem em que o risco de esgotar é maior (vagas, capacidade, histórico local, P18), e não pela ordem da lista. **Beta F2 (R468):** feita como opção, `"ordemDasUCs": "escassez"` (por omissão, a ordem da lista); os sinais são só locais, `vagasVistas` (escrito pelo aluno em cada UC; o iA não o escreve, porque antes da abertura a página raramente mostra as vagas) e o número de turmas aceites; a ordem das opções dentro da UC continua a do aluno; capacidade e histórico (P18) ficam por fazer.
- **P15 · Recuperação instantânea.** Sessão expirada, 5xx ou rede a falhar: voltar a entrar e retomar **sem perder o lugar** na fila das UCs e sem abrir uma segunda aba (regra 5), com a reconciliação já existente.
- **P16 · Vigia do próprio bot.** Se o processo morrer ou bloquear, é reiniciado e o dono é avisado (liga-se ao heartbeat, `docs/HEARTBEAT.md`); o `lock` impede duas execuções.
- **P17 · Rede.** Teste de qualidade antes do dia (latência, perda, variação) e **plano B de ligação**: o utilizador deixa um hotspot configurado e o iA diz quando mudar (a mudança de rede é do utilizador; o iA não mexe no computador além do que já faz).

**Bloco B · Decisão com números** (estatística local; nada sai da máquina)
- **P18 · Probabilidades.** Estimativa de esgotar por turma (vagas, capacidade, histórico dos retratos locais) e **probabilidade de cada plano** por simulação local (Monte Carlo), com a concorrência assumida **ajustável** e o intervalo à vista. É **estimativa**, não promessa; sem dados suficientes, o iA diz «não sei».
- **P19 · Ordem de tentativa ótima.** A ordem das opções e dos planos que maximiza a hipótese de ficar com o melhor plano que ainda é possível, usando a P18 e as cadeias de recurso da P3.
- **P20 · Ensaio com concorrência.** O mock esgota turmas ao acaso segundo a P18 e o ensaio corre N vezes (estende a P4 e o `ensaio-caos`): taxa de sucesso, tempo e as combinações que falham. Continua a ser **só o mock**.
- **P21 · Pontuação explicada e ajustável.** Nenhuma nota opaca: cada ponto vem de uma regra que se mostra; o utilizador ajusta os pesos e guarda perfis de preferências (C3.6).
- **P22 · A vida fora da faculdade.** Compromissos (`.ics` do utilizador, P2), **deslocações entre edifícios** com uma tabela de minutos que o utilizador define, e a hora a que tem de sair de casa.
- **P23 · Carga e equilíbrio.** Horas por dia e por semana, dias pesados, regularidade (começar sempre à mesma hora), tempo total na faculdade, buracos longos: métricas simples, comparáveis entre planos.

**Bloco C · O semestre inteiro** (depois de inscrito, o Sniper continua a gerir)
- **P24 · Vigia do semestre.** Compara o feed do horário com o guardado e avisa de aulas **mudadas, canceladas, novas ou com outra sala**.
- **P25 · Subida de plano.** Tens o plano B: o iA vigia as turmas do plano A e das melhorias, e propõe a troca (P6) quando a pontuação melhora; guarda o histórico de trocas.
- **P26 · Lembretes.** Antes de cada aula (com sala e edifício), resumo do dia, e contagens para os prazos de inscrição e de alterações; por ntfy, email ou notificação do sistema.
- **P27 · Avaliações.** Datas de testes e exames, que o utilizador introduz ou a plataforma mostre (**por ver**: não sei se o site as dá), no `.ics` e com aviso de semanas sobrecarregadas.
- **P28 · Histórico de semestres.** Guarda e compara retratos entre semestres (o que costuma esgotar e quando abre); alimenta a P18 e a P9. Dados pessoais: D210.

**Bloco D · Ver e mexer no horário**
- **P29 · A vista do horário.** Grelha semanal no terminal, com cor por UC, sobreposições, buracos e edifícios; **comparação lado a lado** dos planos A, B e C; exportação `.ics` (C3.5) e uma página HTML estática local (sem servidor).
- **P30 · «E se» interativo e desfazer.** Trocar uma turma e ver logo o impacto (conflitos, pontuação, probabilidade); histórico de versões da configuração com **desfazer** (D205).
- **P31 · Procurar e filtrar.** Turmas por dia, hora, edifício, vagas e (só localmente) docente.
- **P32 · O cockpit do dia D.** O ecrã ao vivo do C3.8: contagem, estado por UC, latências, probabilidades vivas, e **pausa/abortar** que deixa o estado coerente.

**Bloco E · Confiança e produto**
- **P33 · Credenciais no chaveiro do sistema** (opcional; o `.env` continua a funcionar): menos segredos em ficheiros de texto (D219).
- **P34 · Modo offline.** Planear com o último retrato sem rede, a dizer a idade do retrato.
- **P35 · Diagnóstico e pós-mortem com conselhos.** Explica uma falha em português simples, diz o que fazer, e propõe ajustes para o semestre seguinte (junta o `diagnostico`, o `posmortem` e a P9).
- **P36 · Registo de decisões.** Porquê cada escolha do iA, versionado, e exportável anonimizado (P10).
- **P37 · Acessibilidade.** Contraste, a cor nunca é o único sinal, tudo por teclado (o `--no-motion` já existe).

**O que continua fora, mesmo com «tudo»** (limites do dono e regras): várias contas; inscrever outras pessoas; servidor, partilha ou «mercado de trocas» com outros alunos; modelo de linguagem; derrotar captchas ou outras proteções (se aparecer um, o bot pára e avisa); ler dados de terceiros. **O que não se pode prometer:** ficar com a vaga (decide o servidor), nem que as probabilidades da P18 se confirmem.

### Nível 3 — Produto

O que faz do iA um produto e não um conjunto de ecrãs; a maior parte vive nas fases já planeadas:

- **Primeira utilização** em poucos minutos: o instalador (S8), a CLI guiada (D85) e o iA a levar o utilizador da instalação à proposta confirmada, sem ficheiros à mão.
- **Atualizações:** a CLI sabe qual é a última release (C6.3) e **avisa**; só atualiza com o «sim».
- **Ajuda no próprio ecrã** e mensagens que dizem o que fazer a seguir (já parte do polimento, D194).
- **Vários sistemas** (Fase 5): macOS, Windows e Linux com as mesmas garantias.
- **Fora do plano:** outras universidades. O iA lê o InforEstudante da UC; se um dia houver outra plataforma, o leitor tem de ser separado do resto (o desenho abaixo já o permite), mas **não está planeado**.

## 4. Arquitetura (princípio 7 mantido)

```
Leitor (Playwright, só leitura, uma aba, com pausa)
   └─► Retrato (JSON puro, versionado)                    ← núcleo, sem terminal
          ├─► Planeador / Estratégia (funções puras)       ← núcleo
          │      └─► Proposta + razões + planos de recurso
          ├─► Comparação com o retrato anterior (diff)     ← núcleo
          │      └─► Alertas (ntfy, email)
          └─► Ensaio (gera o cenário do mock)              ← núcleo
CLI (React Ink): mostra, pergunta, pede o «sim» e escreve a config   ← camada fina
```

- O **leitor** é a única peça que fala com a plataforma; o resto recebe dados e devolve dados, e por isso testa-se com as fixtures reais anonimizadas (regra 3) e com o mock, sem rede (`test/sem-rede-nos-testes.test.js`).
- O iA **recusa correr com o agendador ativo** (o `lock`, regra 5) e usa a mesma sessão (`auth.json`).
- Nomes de ficheiros e pastas (por exemplo `src/ia/`) são proposta; decidem-se na primeira fatia.

## 5. Segurança e dados pessoais

- Um retrato tem **dados pessoais** (horário, turmas, docentes, datas). Fica na máquina e **não pode entrar num zip nem no repositório**. Hoje o `chicla.policy.json` protege `capturas/`, `debug/`, `outputs/`, `configs/`, `config.proposto.json` e outros; uma pasta nova (por exemplo `retratos/`) **tem de ser acrescentada à policy e ao `.gitignore`**, e isso é **mudança de uma regra do projeto, só com o `ok` do dono** (D210). Enquanto não houver `ok`, nada se escreve numa pasta que a policy não cubra.
- Um teste tem de falhar se um retrato real entrar na árvore a entregar (como o `test/gitignore-zips.test.js` faz para zips).
- O que se **partilha** (P10) sai sempre anonimizado e falha fechado (D11).

## 6. Como medimos o sucesso do iA

- Do `npm run cli` à proposta confirmada, **sem editar nenhum ficheiro à mão** (a medir com o dono, num Mac e numa conta limpos).
- **0 propostas com sobreposição**, incluindo em qualquer cadeia de recurso (P3).
- **0 gravações fora do bot**: o iA arma e agenda, mas quem clica em «Gravar» é o bot (o teste procura qualquer clique em «Gravar» fora do caminho do bot).
- **Leituras dentro dos limites** da D206, medidas pelo registo.
- Mudanças da plataforma **notadas antes do dia D** (o tempo de deteção mede-se; não prometo um número).

## 7. Ordem de construção (proposta, D208)

1. **Nível 1** (I1 a I6), com a I2 a já nascer como retrato (P1, a base).
2. **P3** logo a seguir ao retrato, **antes** do planeador completo: é o ganho mais direto para o dia D, e cada fatia é pequena.
3. **P2**, **P5**, **P4**, **P7**, **P6**, **P8**, **P9**, **P10**, por esta ordem, **uma por ronda ou menos** (as grandes partem-se, como a T3 e a T5).
3b. **Nível 2b (D217):** primeiro o que mexe no dia D, **P11, P12, P15, P16** (medidas no mock), depois **P18 a P20** (probabilidades e ensaio com concorrência), a seguir os blocos C e D; **P13** só depois de medir e de G-4 (D218); **P33** à parte (D219).
4. As auditorias (C5.1, C5.2) vêm **depois** do nível 2, para o cobrirem; o CI, a release e o site (C6.1 a C6.3) como já está no plano.

Cada fatia segue as regras de sempre: testes primeiro e vistos a falhar, uma tarefa por ronda, o que não se correu diz-se, e as gates são do dono.

## 8. O que ficou por ver

- Nada foi corrido: é desenho. O espaço de procura do planeador (P2), a existência de uma lista do 2.º semestre com datas por UC (D207) e o que o site faz ao trocar de turma (G-4) estão por ver.
- As fixtures têm os docentes anonimizados: a preferência por docentes só se prova com dados reais da conta, que não entram no repositório.
- Não se sabe se as vagas aparecem úteis **antes** da abertura.

## 9. Identidade visual do iA (R264, D265, D266; só docs, por aceitar)

O dono pediu (R264) que o iA tenha uma **cor de destaque só dele**, para se notar a importância, e que tudo o que refere o iA a use. A proposta (laranja `#FF8A3D`, os números, o que ganha e o que não ganha a cor, e os testes) está em `docs/DESIGN-CLI.md`, secção «Cor do iA, controlos e rato». Duas coisas que pertencem a este documento:

- **«Modo iA» ou autopiloto?** A D204 (aceite pelo dono na R192) definiu o iA como um **autopiloto** da CLI, não um modo persistente, e não é o `src/modo.js`. O dono escreveu agora «modo iA». A D266 pergunta se isso muda algo. Proposta: manter a D204 e acrescentar um indicador `iA ●` no cabeçalho **enquanto o iA tiver algo armado, agendado ou a vigiar**, que é onde a importância da cor mais conta (o iA pode armar a gravação real, D209). **Por ver:** se os ficheiros de estado de hoje dizem que o iA armou, agendou ou vigia; se não dizem, é uma fatia de núcleo antes de ser uma de cor.
- **Estado do nível 1:** as fatias I1 a I6 têm todas rondas de código feitas (R227 a R248, segundo o ROADMAP); o que falta delas são gates do dono (por exemplo G-16, G-20 a G-22). O nível 2 (C3.11, P1 a P10) e o 2b (D217) continuam por construir, e a D208 (os três níveis) está **por aceitar**.

## 10. O iA como componente principal (R333, D315 a D319; só docs, aceites com `ok`)

O dono pediu (R333): «Vamos tornar o iA num componente principal do Sniper e não num autopiloto opcional. É a ferramenta mais poderosa e devemos torná-la o método principal de utilização.» Isto **revê** a D204 («autopiloto, não modo persistente»), a D266 (só um indicador `iA ●`) e a parte da D307/D308 que punha o iA numa linha e num painel à parte (R330, R331). **Nada foi feito em código nem em testes** e nada foi corrido; onde digo «hoje» é o que se leu em `cli/src/` nesta ronda.

**Hoje.** O iA é um ecrã que se abre com `i` a partir do Estado (`cli/src/ecra-autopiloto.js`, fluxo: aviso com «sim» → ler a lista de UCs → escolher UCs → proposta e diferença → «sim» → aplicar). O Estado tem um painel com a «próxima ajuda» (`cli/src/proxima-ajuda.js`, regras puras). As Configurações têm uma linha a dizer como chegar ao iA. As boas-vindas não o mencionam (R332, D313). Quem não carrega em `i` nunca o vê.

**O que muda (D315 a D319)**

1. **D315, o iA é o caminho por omissão.** Quem chega ao Sniper é levado pelo iA, que pergunta o que falta (conta, turmas, hora H, modo, automação), propõe, mostra a razão e pede o «sim». Revoga a parte «autopiloto opcional» da D204. O que a D204 e a D198 dizem sobre **o que o iA é** (regras e planeador, sem modelo de linguagem) não muda.
2. **D316, as entradas.** O Enter do Estado (com o iA disponível) abre o iA; o Enter final das boas-vindas leva ao iA, que começa pelo que falta. **Esc sai sempre para o Estado em demonstração**, por isso a D307 («sem configuração obrigatória») mantém-se. Turmas, Configurações e Automação passam a **controlo manual avançado**: abrem-se a partir do iA (e das Configurações, como hoje) e fazem o mesmo que antes. O iA nunca é a única via para algo que já se fazia à mão.
3. **D317, sem modelo de linguagem** (D198 e D215, limite do dono). «Mais poderoso» quer dizer mais alcance no planeador (P1 a P10, nível 2) e na vigia (I6), não um modelo. O que o iA lê da conta não sai da máquina.
4. **D318, ações com efeito real** seguem a D209: o iA arma e agenda, **quem grava é o bot**, e cada ação tem «sim» (D214). A regra 1 do `CLAUDE.md` não muda: **este agente nunca grava a sério**. O iA principal não corre a sério em nenhuma ronda; tudo se prova no mock e nas fixtures (regra 3).
5. **D319, o plano em fatias pequenas** (abaixo). Esta ronda só escreve o desenho.

**Cuidado que vem da R332.** O dono achou o onboarding da R331 «uma cópia do roadmap». O texto do iA nas boas-vindas tem de ser como o resto do «setup wizard»: uma frase simples («O Sniper ajuda-te a preparar tudo, passo a passo»), sem jargão (sem «regras», sem «D198», sem «sem modelo de linguagem»), e nada de guia de desenvolvimento.

**O fluxo principal (o que o utilizador vê)**

Conta (se faltar) → ler a lista de UCs (com o «sim» da D160, a primeira vez) → escolher UCs → proposta de turmas com as razões → «sim» → hora H e modo → automação → vigia até à abertura. Cada passo é um ecrã do iA que já existe ou existirá; o fim de cada um é o «sim» escrito. O ecrã de Estado passa a mostrar o iA como cabeçalho do que se segue, em vez de um painel ao lado.

**Fatias (cada uma é uma ronda, com testes primeiro e vistos a falhar)**

| Fatia | O que faz | Depende de |
| --- | --- | --- |
| **A1** ✅ R334 | O Enter do Estado abre o iA; a ajuda `?` e o mapa de ecrãs dizem-no; a tecla `i` fica como atalho. **Visto:** o Enter abria o detalhe do alvo (D192, R207); com o iA disponível e fora da hora H passa a abrir o iA, e o detalhe abre-se com `d` (e sem o iA, ou na hora H, o Enter continua a abrir o detalhe). O rodapé e o clique ficaram como estavam | só `app.js`, `ecra-ajuda.js`, `pecas.js` e `mapa-ecras.js` |
| **A2** ✅ R335 | O iA começa pelo que falta: sem conta, pede a conta (a mesma gravação que as Configurações, sem ecrã novo); com conta, segue para a lista de UCs | A1; `cli/src/credenciais.js` |
| **A3** ✅ R336 | O Enter final das boas-vindas leva ao iA (Esc leva ao Estado em demonstração); a página «Como funciona» ganha a frase simples do iA | A2; D313 e o cuidado acima |
| **A4 ✅** (A4a ✅ R338: núcleo da hora H; A4b ✅ R339: o ecrã da proposta; A4c-1 ✅ R340: o núcleo que escreve só `DRY_RUN=true`, D322 e D323; A4c-2 ✅ R341: a fase do ecrã; D320 a D323) | Depois da proposta confirmada, o iA propõe a hora H e o modo (simulação por omissão, D28) e escreve-os com o «sim» | A2; `src/modo.js`, config |
| **A5 ✅ R343** | O iA oferece a automação (o LaunchAgent e os despertares, R155 e R244) com o mesmo «sim» que os ecrãs já têm: no ecrã «feito», depois do config escrito e do modo resolvido, mostra o plano e a hora H e pede «sim» próprio; só chama `instalar` (o `remover` fica no ecrã da Automação) | A4; `docs/AUTOMACAO-MACOS.md` |
| **A6** (A6-1 ✅ R349: o núcleo `escreverModoGravacaoReal`, só com `sim: true`; A6-2: a fase do ecrã, em quatro fatias A6-2a a A6-2d, R350, abaixo; A6-2a ✅ R351; A6-2b ✅ R352; A6-2c ✅ R353; A6-2d ✅ R354; D328 a D334 aceites) | O iA arma a gravação real, só com «sim» próprio e com o modo e a hora H à vista (D209, D318) | A4 e A5; **gate do dono** (ver G-16 a G-22) |
| **A7** ✅ R337 | Turmas, Configurações e Automação ficam como «controlo manual avançado»: abrem-se a partir do iA, os textos dizem-no, nada deixa de funcionar | A1 |
| **A8 ✅** | Indicador `iA ●` no cabeçalho enquanto o iA tiver algo armado, agendado ou a vigiar (D266, agora aceite) | **R345 viu que os ficheiros de estado não dizem isso**; **D326 aceite**; **A8a ✅ R346** (núcleo: `sinalDoIA` e `automacaoLigada` em `cli/src/automacao.js`); **A8b ✅ R347** (o cabeçalho de todos os ecrãs mostra `iA ●` na cor do iA, lido ao arrancar e depois de cada `instalar` ou `remover`, venha do iA ou da Automação) |
| **A9** ✅ R348 | Documentação: README, ajuda `?`, `docs/PLANO-iA-E-LANCAMENTO.md` e a secção 1 deste documento dizem que o iA é o caminho principal | A1 a A8 |

**A6-2, as fatias (R350, só docs; D330 a D332 aceites na R351; A6-2a feita na R351).** Modelo: a A4c-2 e a A5 (uma fase no ecrã «feito», com campo do «sim», props opcionais, sem eles o ecrã é o de antes). Ordem: a, b, c, d; cada uma é uma ronda (cerca de três ficheiros e 200 linhas), com testes primeiro e vistos a falhar. Nenhuma corre o bot nem grava a sério (regra 1): tudo em pastas temporárias e no mock.

| Fatia | O que faz | Depende de |
| --- | --- | --- |
| **A6-2a** ✅ R351 | Núcleo puro, sem ecrã: `cli/src/armar-gravacao.js` com a regra de quando a fase existe (config escrito, `DRY_RUN=true` escrito, automação resolvida, ainda não armado), as linhas do pedido (modo, hora H e horas por UC, conta, a frase «o bot grava sozinho na hora H») e uma frase fixa por código (`sem-confirmacao`, `sem-env`, `sem-credenciais`, erro de escrita; nunca o motivo bruto). Mais um leitor da conta (D331) | A6-1, D331, D332 |
| **A6-2b** ✅ R352 | A ligação, sem desenho: `entrada.js` (e não o `principal.js`, que só chama `executar`) e `app.js` passam ao `FluxoAutopiloto` os props opcionais `lerConta` e `armarGravacao` (esta chama `escreverModoGravacaoReal({ caminho, sim: true })`; o `sim: true` fixo está só aí); o fluxo guarda o resultado em `e.current`. Sem os props, o ecrã é o de antes | A6-2a |
| **A6-2c** ✅ R353 | O ecrã pede o «sim»: fase no «feito» com as linhas do pedido e o campo; o Enter só arma com «sim» escrito; Esc e qualquer outra resposta deixam em simulação; o `q` é letra do campo; rodapé; cabe em 80×24 (pior caso, como a A5) | A6-2b |
| **A6-2d** ✅ R354 | O resultado e a volta atrás: armado (frase, aviso de que grava a sério, Mac ligado à corrente, como voltar: correr o iA e responder à fase do modo da A4c-2), falha (frase fixa por código, `.env` como estava). Troca os textos que dizem que gravar a sério não é com o autopiloto (`TEXTO_DO_MODO.gravacao`, `modo-ok`, linha `a3` do aviso); ajuda `?`, README e este documento. Um teste falha se essas frases voltarem | A6-2c |

**O que a leitura desta ronda encontrou:** (1) `cli/src/credenciais.js` devolve só «sim ou não» e nunca os valores (D106), por isso mostrar a conta (D329) pede um leitor novo e uma exceção à D106: **D331**. (2) Hoje o ecrã diz duas vezes que gravar a sério não é com o autopiloto (`TEXTO_DO_MODO.gravacao` e `modo-ok`, em `ecra-autopiloto.js`) e a A4c-2 tem testes que o dizem: a A6-2d tem de os trocar. (3) A fase do modo (A4c-2) e a da automação (A5) já ocupam o «feito» e o 80×24 do pior caso já está testado com as duas: **D332** (onde entra a nova). (4) O cabeçalho já mostra «GRAVAÇÃO REAL» pelo registo da última execução, não pelo `.env`; a A6-2 não o muda. **Fica por correr:** tudo; o gate do dono (ver o ecrã no Terminal.app, G-24) não foi tocado.

**A8, o que se viu (R345, só leitura de `src/` e `cli/src/`; nada corrido):** (1) **armado:** a gravação real já aparece em todos os ecrãs como «GRAVAÇÃO REAL» no cabeçalho (D90, lida do registo), por isso o indicador não acrescentava nada aí; (2) **agendado:** só `estadoDaAutomacao` (`cli/src/automacao.js`) o sabe, e fá-lo com `launchctl print` e `pmset -g sched` (comandos do sistema, síncronos, só macOS); não há ficheiro de estado que o diga, e não convém lê-los de segundo a segundo no cabeçalho; (3) **a vigiar:** o agendador ativo vê-se pelo `lock.js` (o dono do bloqueio), e a CLI só o usa para recusar; (4) **quem armou:** nada guarda se foi o iA ou o controlo manual (não há campo de origem em lado nenhum). Conclusão: o que se pode dizer com verdade é «a automação do computador está ligada», não «o iA armou».

Ordem proposta: A1, A2, A3, A7, A4, A5, A8, A6, A9. A A6 vem quase no fim porque é a única que arma a gravação real, e depende de gates do dono.

**O que fica por ver**

- Se o Enter do Estado já tem outro uso (se tiver, a A1 troca-o e a ajuda diz porquê).
- Como o iA pede a conta sem a deixar em ecrã nem em registo (a regra 2: a CLI não lê o `.env`); a A2 começa por aí.
- A medida de sucesso desta mudança é a da secção 6 («da instalação à proposta confirmada sem editar nenhum ficheiro à mão»), a medir pelo dono num Mac e numa conta limpos; **não foi medida**.
- A CLI num Terminal.app a sério: gate do dono, como em todas as fatias de ecrã (G-24).
