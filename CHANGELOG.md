# Changelog

Archived rounds (nothing deleted): `docs/archive/changelog/CHANGELOG-archive-rounds-13-26.md`. References to older rounds elsewhere in the docs ("see CHANGELOG.md's Round N") live there now., `docs/archive/changelog/CHANGELOG-archive-rounds-27-27.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-28-28.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-29-29.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-30-30.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-31-31.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-32-32.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-33-33.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-34-34.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-35-35.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-36-36.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-37-37.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-38-49.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-50-61.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-62-94.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-95-106.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-107-120.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-121-135.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-136-147.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-148-148.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-149-149.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-150-151.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-152-163.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-164-164.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-165-176.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-177-188.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-189-189.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-190-201.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-202-236.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-237-237.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-238-238.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-239-239.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-240-258.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-259-273.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-274-274.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-275-275.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-276-276.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-277-288.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-289-300.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-301-315.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-316-327.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-328-339.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-340-351.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-352-365.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-366-366.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-367-380.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-381-393.md`, `docs/archive/changelog/CHANGELOG-archive-rounds-394-425.md`

## Por publicar

- Quando o InforEstudante recusa o login, o sniper diz logo o motivo, e se o site pede um captcha, em vez de esperar 30 segundos.
- As páginas guardadas para diagnóstico deixam de poder levar a palavra-passe que o site devolve quando recusa o login.

## Round 598 — explicação da demonstração num painel e a letra certa em todo o terminal do site (v2.1.0-beta.598)

- **Demonstração:** a explicação de cada passo deixa a faixa pintada e passa a ser um painel como os outros, por cima do ampliado: o título na borda, o texto em destaque e «passo n de 10» à direita. Numa janela estreita, o título escreve-se inteiro por dentro (`ecra-estado.js`; D544).
- **Corrigido, a letra no site:** o filme e as imagens do terminal usavam a letra do sistema de cada visitante, e os sinais `✓`, `→`, `⚠`, `❯` e `┃` vinham de outra. Agora é sempre a JetBrains Mono, como no resto do site (`site/src/fontes`, `terminal-svg.mjs`; D545). Cada imagem fica cerca de 20 KB maior.
- **Corrido:** os testes das partes alteradas, os tipos, a explicação em seis tamanhos de janela, o site num browser (computador e telemóvel) e seis mutantes, todos apanhados. A verificação completa e os testes da CLI correm na publicação, antes de a versão sair.
- **Não corrido:** a cobertura por ficheiro; o Safari e o Firefox; o aspeto numa janela verdadeira do Terminal.app (visto numa simulação dele).

## Round 597 — teclas sem destaque, explicação da demonstração no topo, registo até ao fundo e site sem a página Demonstração (v2.1.0-beta.597)

- **Teclas:** as teclas de atalho deixam de ter fundo e de acender quando se carregam, em todos os ecrãs, no screensaver, no arranque e nas imagens do site. Ficam só com a cor do texto (`cli/src/pecas.js`; sai `tecla-acesa.js`; D540).
- **Demonstração:** a explicação de cada passo passa para cima do painel ampliado, numa faixa a toda a largura, com o título na cor de marca (`ecra-estado.js`; D542).
- **Registo:** o painel escreve até à última linha em todos os tamanhos de janela. A CLI guarda as últimas 200 linhas, em vez de 40, e lê até 64 KB do ficheiro; a demonstração inclui as linhas de espera de 30 em 30 segundos (`dados-reais.js`, `consola.js`, `ciclo-da-demonstracao.js`; D543). Um registo ainda curto, nos primeiros segundos de uma corrida, continua a ocupar só as linhas que tem.
- **Site:** a página Demonstração saiu, com o código que só ela usava; `/demonstracao` leva ao Início (D541). O filme e as imagens do Início mantêm-se.
- **Corrigido, um teste do ensaio:** media 0 ms quando a página de teste respondia depressa demais; agora cada resposta demora 5 ms.
- **Corrido:** verificação completa numa cópia limpa (905 etapas), 2019 testes da CLI, a cobertura por ficheiro (dois limites de ramos descem com o código que saiu: `animacoes.js` de 66 para 63, `arranque-dos-paineis.js` de 84 para 80), a explicação em cinco tamanhos de janela, o Registo em 100 combinações de tamanho e modo, o site num browser (computador e telemóvel, e os redirecionamentos) e 11 mutantes, todos apanhados (quatro só depois de testes novos).
- **Não corrido:** o aspeto numa janela verdadeira do Terminal.app (visto numa simulação dele).

## Round 596 — painéis ampliados com um elemento principal e tudo à vista (v2.1.0-beta.596)

- **Enquadramento:** numa janela larga, sete painéis ampliados (todos menos o Registo e os Controlos) têm um elemento principal que ocupa mais de metade do ecrã, e o resto da informação numa fila baixa de quatro ou cinco colunas, encostada ao fundo. Nada se percorre (`cli/src/ampliados.js`, `paineis-ampliados.js`; D539).
- **Elementos principais:** o relógio; o número de verificações certas, com um segmento de cor por verificação; o gráfico da ligação à largura toda; o horário com três linhas por hora; uma placa por cadeira com as vagas em grande; as barras da sequência até sete linhas de altura; uma barra alta por turma escolhida (`planos.js`).
- **Quando não cabe:** numa janela estreita ou baixa, ou com mais cadeiras do que as que cabem lado a lado, fica a disposição da ronda 595.
- **Corrigido:** nas últimas alterações das vagas, um nome comprido colava-se aos números; uma verificação falhada já não diz por baixo o que se confirmaria se estivesse certa.
- **Corrigido, o CI:** o teste da roda do rato media com um tempo fixo e falhava num computador lento; agora espera que o ecrã mude. O dos dados de fundo contava uma última leitura já pedida; agora espera que parem. O limite do CI passa de 15 para 25 minutos, porque uma corrida boa chegou aos 15.
- **Corrido:** verificação completa numa cópia limpa (905 etapas), 2022 testes da CLI, a cobertura por ficheiro, os sete painéis em quatro tamanhos de janela e quatro estados sem um corte, e 22 mutantes, todos apanhados (seis só depois de testes novos).
- **Não corrido:** o aspeto numa janela verdadeira do Terminal.app (visto numa simulação dele).

## Round 595 — painéis ampliados sem repetições, horário ao comprido e imagem sem linhas pretas (v2.1.0-beta.595)

- **Linhas pretas:** cada linha que mudava era apagada até à margem antes de ser escrita. A Ink do projeto escreve agora só as células que mudaram, por cima das antigas (`cli/ink/build/line-update.js`, `log-update.js`; D535).
- **Ampliação:** um painel abre e fecha de uma vez; a animação saiu, no sniper e na demonstração (D536).
- **Comandos:** por ordem alfabética, na paleta e no painel 7; ao escrever, primeiro os que começam pelo texto (D537).
- **Painéis ampliados:** cada dado aparece uma vez em cada painel (D538). Semana: o horário em cima, à largura toda, com duas linhas por hora. Sequência: o gráfico à largura toda, com as durações dentro das barras, e secções diferentes antes, durante e depois da corrida.
- **Dados novos:** a evolução da resposta do site, o tempo total com outra resposta do site, os tempos livres, as mudanças de sala, as vagas previstas à hora H, a duração de cada ponto de controlo e as linhas por minuto do registo.
- **Corrido:** verificação completa numa cópia limpa (903 etapas), 2010 testes da CLI, a cobertura por ficheiro, os painéis ampliados em nove tamanhos de janela e em todos os estados sem um corte, a demonstração do site num browser e 20 mutantes, todos apanhados (seis só depois de testes novos).
- **Cobertura:** desce o mínimo de ramos cobertos de `animacoes.js` (77 para 66), `ciclo-da-demonstracao.js` (159 para 157), `ecra-estado.js` (272 para 257) e `paineis-ampliados.js` (848 para 821), porque saiu código deles.
- **Corrigido, o CI:** um teste dos painéis ampliados media com um tempo fixo e falhava num computador lento; agora espera que o painel feche.
- **Não corrido:** o aspeto numa janela verdadeira do Terminal.app (visto numa simulação dele).

## Round 594 — painéis ampliados com informação completa, a sequência prevista e contagens longas (v2.1.0-beta.594)

- **Painéis ampliados:** cada um dos nove tem um conteúdo próprio, em secções e em uma, duas ou três colunas (`cli/src/paineis-ampliados.js`, `ampliados.js`, `dados-dos-ampliados.js`). O ecrã principal fica resumido. O que não cabe percorre-se com ↑↓ ou com a roda, e o título diz quantas linhas faltam (D534).
- **Mais dados do núcleo:** `src/painel.js` ganha `.fundo()` (as leituras guardadas das vagas, todas as turmas, o computador, a configuração, o último resultado de cada verificação). A CLI só o chama com um painel ampliado, uma vez por segundo (D534).
- **Sequência:** o painel 8 mostra ao longo do tempo o que se prevê de cada cadeira, com as durações medidas por etapa, e durante e depois da corrida o que aconteceu. Junta os antigos painéis 0 e 8 (`painel-previsao.js`, `previsao.js`; D532).
- **Registo:** junta-se à consola, no painel 6. São nove painéis, de 1 a 9 (D532).
- **Contagens longas:** a mais de um dia, os algarismos são os dias, com as horas, o equivalente em semanas ou meses e a data ao lado; os pontos de controlo e a próxima corrida também dizem o dia (D533).
- **Demonstração do site:** os mesmos painéis ampliados, que se percorrem com ↑↓ e com um toque na metade de cima ou de baixo.
- **Corrigido:** uma leitura antiga podia dar um atraso de centenas de milhares de minutos; as datas dos pontos de controlo, a hora H no registo e as durações por baixo das barras não alinhavam; meia hora escrevia-se «0 h 30 min».
- **Corrido:** verificação completa numa cópia limpa (900 etapas), os testes da CLI, a cobertura por ficheiro, todos os painéis ampliados em onze tamanhos de janela sem um corte, a demonstração do site num browser e 27 mutantes: 26 apanhados (sete só depois de testes novos) e um que não muda nada do que se vê.
- **Cobertura:** descem os mínimos de ramos de `animacoes.js` (85 para 77), `faixa.js` (54 para 52), `mostrador.js` (123 para 118) e `paineis-de-voo.js` (229 para 138), porque saiu código deles; os seis ficheiros novos ganham o seu.
- **Não corrido:** o aspeto numa janela verdadeira do Terminal.app (visto numa simulação dele).

## Round 593 — janelas grandes aproveitadas, blocos inteiros e barras das vagas com escala fixa (v2.1.0-beta.593)

- **Relógio:** os algarismos têm 253 tamanhos, com a largura e a altura independentes, e ocupam o painel da Hora H. Numa janela alta, as linhas livres vão primeiro para o relógio e só depois para a consola (D529).
- **Janelas grandes:** a Sequência mostra o horário e a sala na mesma linha, e os Alvos põem os detalhes das cadeiras lado a lado quando não cabem todos um por linha (D529).
- **Etapa das cadeiras:** os quadrados `■□` no sniper e no site (D529).
- **Blocos do horário:** um bloco muda de cor inteiro, no mesmo instante, na confirmação, na sequência de arranque, no screensaver e na demonstração. A animação que os enchia linha a linha saiu (D529).
- **Corrigido, as barras das vagas:** mediam-se pela turma que tinha mais vagas nesse momento, que por isso ficava sempre cheia. A escala é agora o maior número de vagas já lido nas turmas (os retratos dos últimos 14 dias, a última leitura e o que o painel viu desde que abriu), e todas as barras descem quando as vagas se gastam (D530).
- **Screensaver:** os painéis ficam sempre acesos. Saíram o apagar de cada painel ao mudar de movimento e o apagar de todos de 45 em 45 segundos; entre dois movimentos os algarismos assentam no 8 (D531).
- **Corrido:** verificação completa numa cópia limpa (888 etapas, 0 falhas), 1977 testes da CLI, a cobertura por ficheiro e 18 mutantes, todos apanhados (três só depois de testes novos).
- **Cobertura:** o mínimo de ramos de `mostrador.js` desce de 145 para 123, porque saiu o código que apagava os painéis.
- **Não corrido:** o site num browser e o aspeto numa janela verdadeira do Terminal.app (visto numa simulação dele).

## Round 592 — a sequência de arranque de um carro antigo, o screensaver como painel de instrumentos e o gráfico em barras (v2.1.0-beta.592)

- **Sequência de arranque:** a corrente chega a um painel de cada vez, e às teclas, e cada um acende tudo o que tem (os algarismos a 8, as luzes de aviso, os blocos, as etapas, os interruptores). Depois os ponteiros (o gráfico, as barras das vagas, a linha dos pontos de controlo) vão ao fim da escala e assentam no valor verdadeiro, as luzes apagam-se uma a uma e os algarismos rolam até à hora certa. Dura 3,2 segundos e acaba no ecrã verdadeiro, sem salto. A demonstração do site começa da mesma maneira (D528).
- **Gráfico da ligação estável:** cada resposta mantém a altura e a cor enquanto está à vista; quando chega outra, avançam todas um lugar. A escala tem memória (não vai e volta perto de um limite) e largura fixa, e os lugares sem resposta ficam apagados. As respostas de exemplo e as ondas do screensaver foram refeitas para nenhuma barra subir e descer num instante (D528).
- **Screensaver:** o ecrã do sniper com as cores de sempre e todas as peças em movimento (`cli/src/mostrador.js`): sete maneiras de os algarismos correrem, oito ondas no gráfico, seis nas barras das vagas, seis nos blocos da semana, e as verificações, as cadeiras, a sequência, o registo e as molduras a acender e a apagar. De 45 em 45 segundos os painéis apagam-se em fila e voltam. Substitui os desenhos de luz da ronda 591, e as animações do React Ink voltam às de antes dela (D527).
- **Gráfico da ligação em barras:** uma barra por resposta, com uma célula de largura e outra de intervalo, na cor do tempo que mostra e em linhas inteiras. É feita só de células pintadas: sem letras, o Terminal.app não deixa riscos nem topos desalinhados. O mesmo na demonstração do site (D527).
- **Corrigido:** em janelas largas e baixas, as horas dos pontos de controlo ao lado dos algarismos apareciam cortadas (faltavam duas colunas).
- **Corrido:** verificação completa numa cópia limpa (888 etapas, 0 falhas), 1971 testes da CLI, a cobertura por ficheiro (85 dentro do limiar) e 41 mutantes nas duas partes da ronda: 39 apanhados (sete deles só depois de testes novos) e dois em código que não fazia falta e saiu. O tremor do gráfico foi medido imagem a imagem no arranque, na demonstração e no screensaver.
- **Não corrido:** a limpeza das configurações numa instalação verdadeira; o aspeto final numa janela verdadeira do Terminal.app (visto numa simulação dele).

## Round 591 — screensaver de luzes, limpeza das configurações, gráfico sem riscos e a cor do terminal reposta (v2.1.0-beta.591)

- **Screensaver:** só luz e cor. Sete desenhos hipnóticos (anéis, espiral, diamantes, roda, ondas, túnel e flor), nas cores da CLI, passam de um para o outro por uma abertura a partir do centro, com luzes a correr nas molduras. Sem relógio nem texto (D525).
- **Limpar as configurações:** a oitava opção das Configurações, e `/limpar-configuracoes` na paleta, repõem o sniper como na primeira utilização, com ou sem as credenciais. Pede o «sim» escrito. Recusa perto da hora H, com a conta em uso ou com o agendador a correr fora da automação. O registo de uma inscrição por confirmar fica sempre (D526).
- **Corrigido, o gráfico da ligação:** no Terminal.app, a altura da linha deixava riscos pretos entre as linhas de braille. Cada célula tem agora o fundo da mesma cor. O mesmo no site.
- **Corrigido, a cor do terminal:** ao sair, a janela volta ao perfil dela, com a transparência, o tipo de letra e o tamanho. Uma janela do Terminal sem separadores fazia falhar a leitura, e a cor nunca era reposta.
- **Desempenho:** a Ink adaptada desenha as linhas já formatadas sem as voltar a analisar (um quadro do screensaver a 207×58 passa de 28 ms para 9 ms).
- **Corrido:** verificação completa numa cópia limpa (887 etapas, 0 falhas), 1957 testes da CLI, a cobertura por ficheiro (85 dentro do limiar) e 36 mutantes: 34 apanhados, e dois que não mudam o resultado (um atalho de velocidade e o andamento de um desenho). O gráfico, o screensaver e a cor de saída foram vistos numa janela verdadeira do Terminal.app.
- **Não corrido:** a limpeza numa instalação verdadeira (só em pastas temporárias, com o macOS simulado).

## Round 590 — a página da demonstração não muda de altura (só o site)

- **Corrigido:** quando a demonstração automática começava, a barra por baixo do terminal podia ganhar ou perder uma linha de texto, e a página mudava de altura (19 píxeis num telemóvel). A barra guarda agora a altura que tinha, e o texto da demonstração automática é mais curto.
- **Corrido:** verificação completa numa cópia limpa (879 etapas, 0 falhas), 1933 testes da CLI, a cobertura por ficheiro (81 dentro do limiar), 3 mutantes apanhados, e a altura da página medida no Chromium nas seis etapas e em seis larguras (36 combinações, nenhuma muda).
- **Não corrido:** o Safari do iPhone.

## Round 589 — o filme da demonstração também no telemóvel (v2.1.0-beta.589)

- **Início:** num telemóvel na vertical ainda apareciam as imagens anteriores ao filme. Passa a correr o mesmo filme, num terminal estreito com uma coluna de painéis, que se lê sem ampliar. Ao rodar o telemóvel, passa à forma larga (D524).
- **Página da demonstração:** o filme também corre no telemóvel ao fim de 30 segundos sem toques. A página não muda de altura quando começa nem quando acaba.
- **Corrigido, numa janela estreita do sniper e no site:** o título de uma explicação cortava-se («a última verificaç…»), e as cadeiras de uma abertura marcada também.
- **Corrido:** verificação completa numa cópia limpa (879 etapas, 0 falhas), 1933 testes da CLI, a cobertura por ficheiro (81 dentro do limiar), e as duas páginas num telemóvel simulado (390×844, Chromium): o filme corre, a altura da página não muda e não há erros. Os testes novos falharam antes do código.
- **Não corrido:** o Safari do iPhone e o aspeto no Terminal.app.

## Round 588 — «AQUECIMENTO» na sequência de arranque, e a regra da cobertura (v2.1.0-beta.588)

- **O cabeçalho da sequência de arranque diz «AQUECIMENTO»**, com o título «A ligar os painéis», em vez de «TESTE» (D523).
- **Cobertura por ficheiro:** um ficheiro com todos os ramos cobertos cumpre o limiar, mesmo quando o V8 conta menos ramos do que numa corrida anterior. Reprovava o CI desde a ronda 585, com todos os testes a passar. As linhas continuam sem tolerância, e nenhum limiar baixou.
- **Corrido:** verificação completa numa cópia limpa (878 etapas, 0 falhas), 1930 testes da CLI, a cobertura por ficheiro (81 ficheiros da CLI cumprem o limiar) e três falhas introduzidas de propósito na regra nova, todas detetadas.
- **Não corrido:** o aspeto no Terminal.app.

## Round 587 — a sequência de arranque percorre tudo (v2.1.0-beta.587)

- **Os algarismos correm de 0 a 9** desde que os painéis se começam a ligar até ao fim (D522).
- **Tudo percorre a escala**, uma coisa a seguir à outra: o gráfico da ligação (do verde ao vermelho), as barras e os números das vagas, os blocos do horário, as etapas de cada cadeira, as verificações, os pontos de controlo, a sequência, o registo, a consola, os interruptores e as teclas. Com tudo no máximo, aparece o ecrã verdadeiro. São três segundos ao todo (eram 1,8).
- **O cabeçalho diz «TESTE»** enquanto dura, porque os valores não são os da conta. Os nomes, as turmas e o lugar dos painéis são os verdadeiros, e nada muda de sítio no fim.
- **Fica igual:** qualquer tecla ou clique acaba a sequência e age logo, e ela não corre com `--no-motion`, a dez minutos da hora H nem durante uma inscrição.
- **Demonstração e site:** a mesma sequência.
- **Corrido:** verificação completa numa cópia limpa (878 etapas, 0 falhas), 1930 testes da CLI e 30 falhas introduzidas de propósito, todas detetadas (dez só depois de reforçar os testes). Os testes novos falharam antes do código. A cobertura por ficheiro, e com ela o CI da ronda 586, reprovou só pela contagem instável de `cli/src/proxima-ajuda.js` (24 de 24 ramos cobertos).
- **Não corrido:** o aspeto no Terminal.app.

## Round 586 — sequência de arranque dos painéis (v2.1.0-beta.586)

- **Ao abrir o sniper, os painéis ligam-se um a um** (D521), pela ordem do ecrã: acende o título e, logo a seguir, aparece o conteúdo. Dura 1,8 segundos.
- **Só se ligam coisas.** O que aparece é o que está lido; nenhum valor de teste, nenhuma escala percorrida. O cabeçalho e o rodapé estão sempre à vista.
- **Não atrasa nada.** O sniper já trabalha por baixo, e qualquer tecla ou clique acaba a sequência e faz logo o que faz sempre.
- **Não corre** com `--no-motion`, a dez minutos da hora H, durante uma inscrição, nem quando se abre o screensaver. No primeiro arranque, corre quando o ecrã principal aparece.
- **Demonstração:** começa pela mesma sequência, em vez do teste que percorria os algarismos e o gráfico. O gráfico da ligação já começa cheio.
- **Site:** a demonstração automática começa da mesma maneira, e a que se experimenta liga os painéis ao chegar ao ecrã principal.
- **Corrido:** verificação completa numa cópia limpa (878 etapas, 0 falhas), 1926 testes da CLI e 22 falhas introduzidas de propósito, todas detetadas (cinco só depois de reforçar os testes). Os testes novos falharam antes do código. A cobertura por ficheiro reprovou só pela contagem instável de `cli/src/proxima-ajuda.js`, que tem todos os ramos cobertos (24 de 24); foi também o que reprovou o CI da ronda 585.
- **Não corrido:** o aspeto no Terminal.app.

## Round 585 — a demonstração conta uma corrida armada (v2.1.0-beta.585)

- **Uma corrida inteira em cerca de dois minutos** (D520), igual no sniper e no site: um teste dos painéis de dois segundos, a espera, as verificações de T-60, T-10 e T-2, a contagem final, as inscrições e o resultado.
- **Dez painéis em grande, com uma explicação por baixo:** Alvos, Semana, Prontidão, Vagas, Ligação, Registo, Hora H, Alvos outra vez (a turma esgota e entra o plano B), Sequência e a Semana confirmada. O texto aparece todo de uma vez e fica o tempo de o ler.
- **Só se mexe o que tem uma causa.** A cadeira escolhida e os interruptores já não mudam sozinhos. As vagas mudam na leitura de T-10 e depois da abertura. O registo recebe cada linha à hora dela. As únicas teclas que acendem são as que abrem o painel seguinte.
- **Transição ao ampliar um painel, também no uso real:** a moldura cresce do lugar do painel até à janela toda em 0,36 segundos, e volta ao sítio com Esc. Interrompida a meio, continua de onde ia. Com `--no-motion`, o painel amplia-se logo.
- **Com `--no-motion`**, `/demo` mostra treze imagens paradas, com as mesmas explicações.
- **Site:** a notificação do telemóvel não tapa os painéis em grande.
- **Um teste da ronda 583 falhava de vez em quando** e reprovou o CI da ronda 584: contava os desenhos antes de chegar o último. Corrigido; o produto não tinha o problema.
- **Corrido:** verificação completa numa cópia limpa (876 etapas, 0 falhas), 1917 testes da CLI e 22 falhas introduzidas de propósito: 20 detetadas (nove só depois de reforçar os testes) e duas que mostraram condições a mais, retiradas do código. Doze dos treze testes novos iniciais falharam antes do código; o outro foi apertado. Medido com cores no ciclo da demonstração: 16% de um núcleo do processador em 120×36 e 24% em 216×62. A cobertura por ficheiro passou numa corrida e reprovou noutra, só pela contagem instável de `cli/src/proxima-ajuda.js` (ver a ronda 581).
- **Não corrido:** o aspeto no Terminal.app.

## Round 584 — screensaver com as animações do ecrã principal (v2.1.0-beta.584)

- **Screensaver** (D519): `/screensaver` na paleta ou `sniper --screensaver` no terminal mostram os painéis em movimento contínuo, com `SCREENSAVER` no cabeçalho e dados de exemplo. Nunca abre sozinho.
- **As mesmas sete animações do uso real**, sem reflexos: cada painel tem o seu ritmo. A semana enche-se em diagonais, em xadrez e em colunas; as vagas sobem e descem em onda; a sequência avança cadeira a cadeira; as teclas acendem à vez; a contagem passa por T-60, T-10 e T-2. O código novo (`cli/src/screensaver.js`) só muda os dados; as animações saem da mesma comparação que o ecrã principal faz.
- **Qualquer tecla, clique ou movimento da roda do rato fecha-o** e não faz mais nada. O Ctrl+C também só o fecha.
- **Dá lugar ao ecrã principal** a dez minutos da hora H, quando começa uma inscrição ou quando há um aviso. Nesses casos não abre e indica o motivo. O agendador não é afetado.
- **Com `--no-motion`** não abre e indica o motivo.
- **A demonstração não muda**, no sniper e no site.
- **Corrido:** verificação completa numa cópia limpa (875 etapas, 0 falhas), 1901 testes da CLI, cobertura por ficheiro aprovada e 24 falhas introduzidas de propósito, todas detetadas (quatro só depois de reforçar os testes). Os testes novos falharam antes do código. Medido com cores: 9% de um núcleo do processador em 80×24, 19% em 120×36 e 36% em 216×62, a 29 imagens por segundo nas duas maiores. A demonstração, na mesma medida, gasta 16% em 120×36.
- **Não corrido:** o aspeto no Terminal.app.

## Round 583 — animações ligadas ao que acontece (v2.1.0-beta.583)

- **Sete animações no ecrã principal** (D518), no uso real e na demonstração, com o mesmo código (`cli/src/animacoes.js`). Cada uma responde a um acontecimento e dura menos de um segundo: a contagem muda de cor ao passar em T-60, T-10 e T-2; os blocos de uma cadeira enchem-se na semana quando fica confirmada; a barra da sequência avança a cada etapa; a barra das vagas desliza para o valor novo; a verificação em curso mostra o indicador rotativo; a tecla carregada ou clicada acende; o ponto da ligação pisca enquanto há uma ligação em curso.
- **Nenhum valor inventado.** Os números e os sinais novos aparecem logo; só a cor e as barras se mexem. Sem acontecimentos, o ecrã não se redesenha.
- **Indicador rotativo em vez de `▸`** na semana, nos alvos e na sequência, igual e ao mesmo ritmo nos três. Com `--no-motion` é um `◌` parado, e nenhuma animação corre.
- **Reflexo do texto em azul claro** (`#C4E0FF`) enquanto o iA, o ensaio ou a configuração trabalham. Era branco.
- **Agendador:** o `agendador.estado.json` diz que verificação está a correr (`aVerificar`) e regista cada resultado assim que chega. O que se verifica não muda.
- **Painéis por cima dos outros ecrãs:** também se mexem.
- **Demonstração:** as verificações de T-60 e T-10 correm uma a uma. No site, a demonstração que se experimenta usa as mesmas animações, e nenhuma com o movimento reduzido.
- **Corrido:** verificação completa numa cópia limpa (873 etapas, 0 falhas), 1889 testes da CLI e 29 falhas introduzidas de propósito, todas detetadas (três só depois de reforçar os testes). Os testes novos falharam antes do código. No browser, a demonstração correu até ao fim sem pausas acima de 25 ms. Medido com cores em 120×36: 20% de um núcleo do processador no ciclo da demonstração (eram 18%) e 1% em repouso, sem nada escrito no terminal. A cobertura por ficheiro passou numa corrida e reprovou noutra, só pela contagem instável de `cli/src/proxima-ajuda.js` (ver a ronda 581).
- **Não corrido:** o aspeto no Terminal.app e uma inscrição com a conta real.

## Round 582 — a Ink adaptada ao sniper (v2.1.0-beta.582)

- **A Ink passa a viver no projeto** (D517), em `cli/ink`: a versão 8.0.0, com a licença, as dependências em versões exatas e a lista das alterações em `cli/ink/ALTERACOES.md`. Uma versão nova no npm não muda nada no sniper. Os `import` são os mesmos.
- **Só se compõem as linhas que mudaram.** A Ink original compunha o ecrã inteiro a cada imagem. O resultado de cada linha e de cada limpeza de texto guarda-se entre imagens, com limite.
- **Só se escrevem no terminal as linhas que mudaram** (`incrementalRendering`, uma opção da própria Ink).
- **Medido na demonstração, com cores, antes e depois:** 17% e 11% de um núcleo do processador em 80×24; 34% e 18% em 120×36; 60% e 34% em 216×62, onde passa de 20 para 24 imagens por segundo. O terminal recebe 22, 55 e 155 KB por segundo em vez de 82, 416 e 811.
- **Site:** a construção reconhece a Ink na pasta nova. O desenho da demonstração é o mesmo.
- **Corrido:** verificação completa numa cópia limpa (868 etapas, 0 falhas), 1868 testes da CLI e 10 falhas introduzidas de propósito, todas detetadas. Os testes comparam o desenho com o da Ink original em 6000 casos ao acaso e nos ecrãs do sniper em quatro tamanhos, e confirmam que o terminal fica igual com a escrita só das mudanças. A cobertura por ficheiro reprova só pela contagem instável de `cli/src/proxima-ajuda.js` (ver a ronda 581).
- **Não corrido:** o aspeto no Terminal.app e uma inscrição com a conta real.

## Round 581 — demonstração sem brilhos, como no uso real (v2.1.0-beta.581)

- **Sem efeitos de luz** (D516): saem da demonstração, no sniper e no site, os reflexos, as ondas de cor, as teclas a acender, o ponto a piscar, a roda nas verificações e o texto letra a letra. Os painéis voltam a ser exatamente os do uso real.
- **O que se mexe são os dados:** a contagem, o gráfico da ligação, as linhas do registo e da consola, as vagas, o desvio do relógio, a cadeira escolhida e os interruptores. As vagas e o relógio mudam a cada leitura, e não a cada imagem. A semana e a sequência mudam com as inscrições.
- **Retificação da ronda 580:** a medida de cobertura de `cli/src/proxima-ajuda.js` continua a variar entre corridas e a reprovar no CI. O teste acrescentado não o resolveu.
- **Corrido:** verificação completa numa cópia limpa (801 etapas, 0 falhas), 1857 testes da CLI e 4 falhas introduzidas de propósito, todas detetadas (uma só depois de reforçar os testes). A cobertura por ficheiro passou numa corrida e reprovou noutra, só pela medida acima. Os testes novos falharam antes da correção. Medido com cores, o ciclo da demonstração ocupa cerca de 29% de um núcleo do processador em 80×24, 41% em 120×36 e 59% em 216×62, a 12, 25 e 19 imagens por segundo. Os valores das rondas 578 e 580 foram medidos sem cores e são baixos demais.
- **Não corrido:** o aspeto no Terminal.app e uma inscrição com a conta real.

## Round 580 — demonstração com todos os painéis em movimento (v2.1.0-beta.580)

- **Todos os painéis se mexem** (D515) do princípio ao fim do ciclo da demonstração, no sniper e no site, com o mesmo código. Um reflexo atravessa os algarismos, a semana, as barras das vagas e a sequência; as verificações repetem-se uma a uma; a cadeira escolhida percorre a lista; as teclas acendem-se à vez e os interruptores mudam; o registo e a consola recebem linhas sem parar, a última letra a letra; as vagas oscilam e descem depois da abertura.
- **Só na demonstração.** O movimento sai do relógio do ciclo. Com a conta configurada os painéis mostram apenas informação verdadeira, e com `--no-motion` a demonstração fica parada. Nenhum painel muda de lugar.
- **Nomes genéricos** (D514) em toda a demonstração: «Cadeira A» a «Cadeira E», turmas T1 a T4 e «Sala 1» a «Sala 5», também nas imagens do site.
- **Asteriscos na palavra-passe** (D513): cada carácter escrito ou colado aparece como um asterisco, com o cursor a seguir. O texto nunca se mostra nem fica no estado do ecrã. A página da demonstração mostra o mesmo.
- **Corrigido:** riscos finos entre cores vizinhas, no desenho do terminal no site.
- **CI:** a verificação falhou na ronda 579 por dois motivos que não vinham dos testes: um teste levava ficheiros do site para a verificação de tipos (corrigido), e a medida de cobertura de um ficheiro varia entre corridas (por corrigir; ver a ronda 581).
- **Corrido:** verificação completa numa cópia limpa (802 etapas, 0 falhas), 1859 testes da CLI, cobertura por ficheiro (78 dentro do limiar) e 12 falhas introduzidas de propósito, todas detetadas (duas só depois de reforçar os testes). No browser: 30 imagens por segundo no Início, sem pausas acima de 29 ms. No sniper, o ciclo da demonstração corre a cerca de 25 imagens por segundo e ocupa 11% de um núcleo do processador em 80×24, 20% em 120×36 e 39% em 216×62.
- **Não corrido:** o aspeto no Terminal.app e uma inscrição com a conta real.

## Round 579 — letra do terminal na abertura do Início (só o site)

- **Corrigido:** desde a ronda 578, o texto do terminal na abertura do Início aparecia com a letra da página, esticada. Volta a ter a letra de largura fixa, como na página da demonstração e nas imagens.
- **CI:** um teste do ciclo da demonstração passava dos 60 segundos no computador do GitHub, e a verificação falhou nas rondas 577 e 578. Desenha agora só os quadros que mudam os painéis: de 14 para 3 segundos, e continua a detetar um painel que mude de lugar.
- **Corrido:** teste novo, visto a falhar antes da correção; no browser, todas as palavras do terminal ocupam a largura certa. As suites completas não se repetiram, porque o sniper não muda.

## Round 578 — gráfico da ligação fluido, no sniper e no site (v2.1.0-beta.578)

- **30 imagens por segundo no máximo** (D512) no gráfico da ligação e na demonstração, em vez de 10. Quando o computador não acompanha, o ritmo baixa, para o desenho nunca passar de metade de um núcleo do processador.
- **Dados mais depressa no ecrã:** com uma inscrição em curso, a medição escreve-se e lê-se a cada 50 ms (eram 200 e 250), e o gráfico chega a ela em cerca de 0,15 s (eram 0,7). O ecrã só se redesenha quando os dados mudam. A inscrição corre num processo à parte e não espera pelo ecrã.
- **Só há movimento com respostas verdadeiras:** com a conta configurada, o gráfico mexe-se quando chega uma resposta. Na demonstração chegam respostas de exemplo sem parar, e o gráfico anda do princípio ao fim do ciclo.
- **Site:** a abertura do Início e a página da demonstração usam o mesmo relógio e o mesmo código. Só se redesenham as linhas que mudaram, e nada se desenha fora da vista.
- **React de produção:** a CLI corria a versão de desenvolvimento do React. Cada imagem gasta agora cerca de metade do processador.
- **Página da demonstração:** qualquer letra ou o Esc pára o ciclo, também sem o terminal selecionado.
- **Corrigido:** numa janela grande, os painéis ao vivo por cima de um ecrã aberto desapareciam ao fim de um instante, porque os dados deixavam de ser lidos.
- **Corrido:** verificação completa numa cópia limpa (799 etapas, 0 falhas; 2291 testes da raiz e 37 de ponta a ponta), 1840 testes da CLI, cobertura por ficheiro (77 dentro do limiar) e 13 falhas introduzidas de propósito, todas detetadas (duas só depois de reforçar os testes). No browser: 30 imagens por segundo no Início e na página da demonstração, sem atrasar a página. No sniper, o ciclo da demonstração ocupa cerca de 17% de um núcleo do processador numa janela de 120×36 e 37% em 216×62; parado, 4%.
- **Não corrido:** o aspeto no Terminal.app e uma inscrição com a conta real.

## Round 577 — modo de demonstração (v2.1.0-beta.577)

- **Demonstração automática** (D511): enquanto não há conta configurada, o ecrã principal mostra sozinho, num ciclo de cerca de um minuto, tudo o que o sniper faz. Acende os painéis um a um, percorre os algarismos e a escala do gráfico, corre as verificações, conta até à hora H e inscreve cinco cadeiras, com uma turma que esgota e o plano B que entra.
- **Sempre identificada:** o selo «DEMONSTRAÇÃO» está em todos os ecrãs e em todos os tamanhos de janela. As cadeiras são inventadas, e a demonstração não lê, não grava nem envia nada. As teclas, o título da janela e o modo seguem sempre o estado verdadeiro.
- **Qualquer tecla pára-a.** Volta ao fim de 30 segundos sem teclas. `c` abre logo a configuração.
- **`/demo`** abre-a também com a conta configurada, e qualquer tecla volta ao sniper. Não abre perto da hora H nem com uma inscrição em curso.
- **No site:** a abertura do Início passa a mostrar este ciclo ao vivo, desenhado pelo mesmo código. Nos telemóveis e com poupança de dados ficam as imagens; com o movimento reduzido, a primeira. Na página da demonstração, o ciclo aparece ao fim de 30 segundos sem atividade, e um toque volta ao mesmo ponto.
- **Painéis:** «a confirmar» lê-se inteiro no painel Alvos; as verificações do painel Prontidão têm todas o mesmo espaço entre si; no horário, uma aula em curso mostra as horas quando a etapa não cabe.
- **Segurança do site:** o Início permite WebAssembly, necessário para desenhar o ciclo, como já acontecia na página da demonstração. O resto da política não muda.
- **Corrido:** verificação completa numa cópia limpa (798 etapas, 0 falhas; 2291 testes da raiz e 37 de ponta a ponta), 1828 testes da CLI, cobertura por ficheiro (77 dentro do limiar) e 15 falhas introduzidas de propósito: 14 detetadas, e a outra desfaz uma proteção repetida, detetada quando se retiram as duas. Ciclo visto em janelas de 40 a 216 colunas e no browser; o Início também em telemóvel. O ciclo ocupa cerca de 14% de um núcleo do processador numa janela de 216×62, contra 5% em repouso.
- **Não corrido:** o aspeto no Terminal.app.

## Round 576 — demonstração com um horário realista (v2.1.0-beta.576)

- **Duas aulas por semana** (D510) em quatro das cinco cadeiras da demonstração do site: a semana passa de 5 para 9 aulas, 18 horas. As cinco cadeiras têm planos B, a proposta continua a responder a cada preferência e há três cenários alternativos.
- **Preferências combinadas:** só manhãs, só tardes ou um dia livre cumprem-se por inteiro. Com a sexta livre e só manhãs (ou só tardes), nove aulas não cabem em quatro dias, e a proposta indica a turma que fica fora do período pedido.
- **Horário da turma escolhida:** com duas aulas por semana, o painel Alvos do sniper perdia os dias e as horas nas janelas estreitas. Passa a mostrar «seg e qua 14:00–16:00», em qualquer largura.
- **Cenários:** a lista do que muda acabava a meio de um nome. Mostra as mudanças que cabem inteiras e quantas faltam.
- **Detalhes da proposta:** cada motivo escreve-se uma vez por turma, e não uma vez por aula.
- **Imagens do Início** regeneradas.
- **Corrido:** verificação completa numa cópia limpa (794 etapas, 0 falhas; 2289 testes da raiz e 37 de ponta a ponta), 1807 testes da CLI, cobertura por ficheiro (75 dentro do limiar) e 9 falhas introduzidas de propósito, todas detetadas. Demonstração vista no browser, em computador e em telemóvel.
- **Não corrido:** o aspeto no Terminal.app e uma proposta com a conta real.
- **Publicada no canal beta** a 29 de dezembro de 2026, com o site. As notas seguiram por email.

## Round 575 — nada desalinhado nem cortado em qualquer tamanho de janela (v2.1.0-beta.575)

- **Horário em qualquer janela** (D509): a grelha só aparece quando nela tudo se escreve inteiro. Onde não cabe, o horário passa a uma lista por dia, com o dia, as horas, a turma e a sala em colunas. Deixa de haver nomes cortados, turmas trocadas por «+2 horas» e blocos fora da coluna do seu dia.
- **Ecrã principal em qualquer tamanho:** em vez de «Precisa de 80×24», mostra os painéis que cabem, por ordem de importância. Abaixo de 40 colunas ou de 9 linhas passa a linhas simples (a contagem, o modo, as cadeiras e o horário), cada uma inteira ou ausente.
- **Entre 80 e 99 colunas o horário aparece mais cedo:** bastam 29 linhas com cinco cadeiras, quando antes eram precisas 38.
- **Cabeçalho, rodapé, mensagens e títulos** deixam sair peças inteiras quando falta largura, em vez de as cortar. A pergunta do Ctrl+C e o aviso dos ecrãs que precisam de mais lugar têm versões curtas.
- **Mudar o tamanho com o sniper aberto:** ao estreitar a janela, o primeiro desenho ainda tinha a largura antiga e o terminal partia todas as linhas durante um instante. Já não parte nenhuma.
- **Continuam a pedir 80×24** os outros ecrãs (configurações, iA, ajuda, comandos). Um registo comprido ainda pode acabar em «…» num painel pequeno.
- **Demonstração e imagens do site** regeneradas a partir da mesma CLI.
- **Corrido:** `npm run check` (2287 testes na raiz mais 37 de ponta a ponta, tipos e cobertura), os 1804 da `cli/`, a cobertura da `cli/` (75 ficheiros no mínimo), todos os tamanhos de janela de 1×1 a 200×70 com dois horários diferentes (28 000 ecrãs, sem linhas largas de mais, molduras abertas nem nomes cortados no horário), e 9 erros postos de propósito, todos apanhados (dois só depois de reforçar os testes). A suite percorre uma amostra de 584 tamanhos, até 365 colunas.
- **Não corrido:** o aspeto no Terminal.app, com a janela a ser arrastada à mão, e uma corrida no InforEstudante real com os painéis novos.
- **Publicada no canal beta** a 29 de dezembro de 2026, com as rondas 566 a 574, e o site com ela. As notas, que resumem o que muda desde a 565, seguiram por email.

## Round 574 — escala em ms e cor do verde ao vermelho no gráfico da ligação (v2.1.0-beta.574)

- **Escala em ms** (D508) à esquerda do gráfico: o topo, o zero e, com altura, divisões iguais e redondas. A escala adapta-se à resposta mais lenta à vista.
- **Cor conforme o tempo de resposta:** cada coluna tem a cor do tempo que mostra, verde até 100 ms, amarelo por volta dos 450 ms e vermelho a partir de 2000 ms, com 17 tons. Os limites são fixos, por isso a mesma cor diz sempre o mesmo. Os valores da escala e a última resposta usam as mesmas cores.
- **Legenda da cor** nos painéis largos, no lugar do «Gráfico 0 a 150 ms», que a escala já diz.
- **Demonstração e imagens do site** regeneradas a partir da mesma CLI.
- **Testes mais repartidos:** a comparação da hora H do site com a CLI e as verificações das linhas e das molduras correm em mais ficheiros, com as mesmas combinações, para ficarem longe do limite de 60 segundos na máquina do CI.
- **Corrido:** `npm run check` (2287 testes na raiz mais 37 de ponta a ponta, tipos e cobertura), os 1775 da `cli/`, a cobertura da `cli/` (74 ficheiros no mínimo), 448 combinações de ecrã, estado e janela sem molduras abertas, a demonstração do site a 1280 e a 375 pontos de largura, e 7 erros postos de propósito, todos apanhados.
- **Não corrido:** o aspeto no Terminal.app e uma corrida no InforEstudante real, de onde virão os tempos para confirmar os limites da cor.

## Round 573 — painéis cheios e alinhados em qualquer janela, e o gráfico da ligação com o que se mediu (v2.1.0-beta.573)

- **Gráfico da ligação numa só cor** (D507), do primeiro ao último ponto, com ou sem corrida em curso.
- **O gráfico passa pelos tempos medidos:** saiu a média entre respostas vizinhas, a escala começa no zero e um pico mostra-se do tamanho que teve. As ondas que se viam eram valores inventados da demonstração (um seno); passam a imitar uma ligação verdadeira, com uma base estável e atrasos ocasionais.
- **Semana sempre alinhada:** os dias têm todos a mesma largura em qualquer janela, e o que sobra da divisão fica do lado das horas. Um código que não cabia inteiro num bloco deixa de aparecer cortado, tal como os títulos dos painéis e o plano B.
- **Janelas grandes sem vazios:** a semana cresce até oito linhas por hora, e as vagas, a prontidão, a sequência e a consola usam as linhas que têm. Um ecrã aberto (configurações, detalhes, ajuda, iA, ensaio, comandos) ocupa só as linhas de que precisa, em baixo, e os painéis ao vivo continuam por cima.
- **Proposta em ecrã inteiro:** todas as turmas à vista, e a turma escrita dentro de cada painel. Os comandos mostram também o que fazem os seguintes.
- **Demonstração e imagens do site** regeneradas a partir da mesma CLI.
- **Corrido:** `npm run check` (2287 testes na raiz mais 37 de ponta a ponta, tipos e cobertura), os 1761 da `cli/`, 1120 combinações de ecrã, estado e janela sem molduras abertas nem títulos cortados, a demonstração do site a 1280 e a 375 pontos de largura, e 17 erros postos de propósito: 16 apanhados (dois só depois de reforçar os testes) e um sem efeito visível, porque as linhas de ar se repartem noutro sítio.
- **Cobertura:** os mínimos de ramos cobertos descem em dois ficheiros: o `app.js` (678 para 526), porque parte do código passou para o `ecra-estado.js` na ronda 571 com os seus testes, e o `curva.js` (40 para 27), porque o gráfico ficou mais simples. O `curva.js` continua a 100 %.
- **Testes repartidos:** as verificações que percorrem centenas de ecrãs passaram para ficheiros próprios (`cli/test/varrimento-*.test.js`), com as mesmas combinações, porque na máquina do CI três ficheiros passavam do limite de 60 segundos. A das molduras passa a conferir também os cantos de cima. A `cli/` fica com 1766 testes.
- **Não corrido:** o aspeto no Terminal.app e uma inscrição no InforEstudante real com os ecrãs novos. Os ecrãs do primeiro uso, ainda sem cadeiras, continuam a ocupar a janela toda.

## Round 572 — painéis que se adaptam à janela, contagem larga e ligação em curva (v2.1.0-beta.572)

- **Contagem e inscritas nunca esticadas** (D506): cada ponto dos algarismos tem pelo menos o dobro das colunas em relação às linhas. O tamanho de uma coluna, que os esticava, deixou de existir; quando não cabem inteiros, saem os segundos (que ficam escritos na borda), nunca a largura. Com o agendador parado a contagem passava a texto pequeno a 100×30; já não passa.
- **Ligação em curva:** pontos braille, com quatro vezes mais níveis por linha, a média entre respostas vizinhas e uma curva contínua entre elas. Quando chega uma resposta, desliza durante cerca de 0,7 s, a 10 imagens por segundo. Os números continuam a ser os medidos.
- **Grelha conforme a janela:** quatro painéis a 80×24, sete a 100×30, nove em janelas altas e, a partir de 160 colunas, três colunas alinhadas, com os dez painéis em ecrã inteiro.
- **Dois painéis novos:** Vagas (tecla 9) e Sequência (tecla 0). A Prontidão e os Alvos mostram mais dados quando há linhas.
- **Proposta em ecrã inteiro:** a semana cresce até quatro linhas por hora, as turmas ficam lado a lado e os detalhes ficam à vista.
- **Demonstração e imagens do site** iguais à CLI, também a 216×62; as horas de cada etapa entram na viagem.
- **Corrido:** `npm run check` (2287 testes na raiz mais 37 de ponta a ponta, tipos e cobertura), os 1750 da `cli/`, a demonstração do site a 1280 e a 375 pontos de largura, e 19 erros postos de propósito, todos apanhados (dois só depois de reforçar os testes). Desenhar o ecrã inteiro demora cerca de 8 ms. A cobertura da `cli/` continua abaixo do mínimo só no `app.js` (678 ramos antes; 521 agora), pela razão dita na ronda 571.
- **Não corrido:** o aspeto no Terminal.app e uma inscrição no InforEstudante real com os ecrãs novos.

## Round 571 — a maquete, a CLI e a demonstração do site iguais (v2.1.0-beta.571)

- **A demonstração do site é a própria CLI** (D505): o browser corre os mesmos ecrãs, com o mesmo desenho, e já não uma imitação. O registo mostra só frases que o sniper escreve.
- **A abertura e as imagens do Início** são ecrãs verdadeiros da mesma viagem. O terminal animado antigo, com frases que o sniper nunca escreveu, saiu.
- **Semana alinhada ao carácter:** em terminais estreitos, cada dia ficava uma célula mais à direita do que o anterior. O sinal fica sempre na linha das horas e cada cadeira mantém a sua cor quando muda de turma.
- **Corrigido no ecrã principal:** «Concluído 1 de 1» aparecia quando só a primeira cadeira estava confirmada; o próximo ponto de controlo não se via antes do primeiro; o aquecimento da sessão não tinha situação própria; o nome de uma cadeira cortava-se por uma letra.
- **Corrigido na proposta:** o Esc volta às preferências, e um cenário antigo já não fica preso depois de se mudarem as respostas.
- **Segurança do site:** só a página `/demonstracao` passa a aceitar `'wasm-unsafe-eval'`, porque o desenho dos ecrãs usa WebAssembly. O resto da política fica igual em todo o site.
- **Cobertura:** os mínimos de ramos cobertos do `ecra-ensaio.js` e do `ecra-resultado.js` descem para 109 e 49, porque perderam ramos quando a tecla q saiu. Continuam a 100 %.
- **Diferenças para a maquete inicial:** a bateria, a lotação das turmas e a duração da sessão saíram, porque o sniper não tem esses dados.
- **Corrido:** `npm run check` (2287 testes na raiz mais 37 de ponta a ponta, tipos e cobertura), os 1735 da `cli/`, 405 ecrãs da viagem inteira comparados no browser com os do terminal, a demonstração e o Início a 1280 e a 375 pontos de largura, e 18 erros postos de propósito, todos apanhados (três só depois de reforçar os testes). A cobertura da `cli/` fica abaixo do mínimo num caso: o `app.js` tem menos ramos porque parte dele passou para o `ecra-estado.js` (678 antes; 518 mais 194 agora).
- **Não corrido:** o aspeto no Terminal.app, uma inscrição no InforEstudante real com os ecrãs novos, e o site publicado com a nova política de segurança.

## Round 570 — os ecrãs como na maquete, com colunas, legendas e blocos inteiros (v2.1.0-beta.570)

- **Blocos inteiros** (D504): os algarismos da contagem, o gráfico da ligação e as aulas da semana são só células pintadas. Já não se veem faixas de outra cor por trás. A demonstração do site tem a mesma correção.
- **Colunas com nome e alinhadas** nos alvos (cadeira, turma, etapa, estado, vagas) e nas turmas da proposta (cadeira, turma, vagas, plano B).
- **Legendas:** o sinal de poucas vagas, os quatro passos da etapa e os sinais da semana explicam-se no próprio painel.
- **O sinal de aviso** é o triângulo de perigo (⚠) em todos os ecrãs.
- **Cabeçalho único** em todos os ecrãs: a situação, a contagem, o modo e a hora na mesma linha.
- **A proposta do iA** tem as turmas em tabela, com uma barra que compara as vagas, e um painel com o pormenor da cadeira escolhida com as setas.
- **As configurações** mostram as sete opções em painéis, com a explicação da opção escolhida, a prontidão e a agenda. As teclas 1 a 7 e as setas mudam de opção.
- **Os comandos** têm a lista à esquerda e o pormenor à direita.
- **Corrigido:** numa simulação terminada, a semana dizia «em curso»; agora diz «simulada». Uma situação comprida já não tira os algarismos. Os cenários que não cabem contam-se. Um aviso sobre uma cadeira de fora da proposta aparece sempre. Sem verificações, as configurações dizem «sem dados» e não «nenhuma por resolver».
- **Corrido:** `npm run check` inteiro (2284 testes na raiz mais 37 de ponta a ponta, tipos e cobertura), os 1710 da `cli/`, a CLI num terminal verdadeiro em simulação, a demonstração do site no computador e no telemóvel, e 15 erros postos de propósito, todos apanhados. A cobertura da `cli/` fica abaixo do limiar no `ecra-ensaio.js` e no `ecra-resultado.js`: estão a 100 %, mas perderam ramos quando a tecla q saiu.
- **Não corrido:** o aspeto no Terminal.app e uma inscrição no InforEstudante real com os ecrãs novos.

## Round 569 — algarismos e gráfico sem cortes, e uma só forma de sair (v2.1.0-beta.569)

- **A contagem grande já não aparece cortada** nos terminais com espaço entre linhas: os algarismos têm cinco linhas e são feitos só de células inteiras, pintadas também no fundo. O mesmo se fez às barras de cor da semana e da proposta.
- **O gráfico da ligação** ocupa uma linha no painel, com oito níveis, e o espaço que ficou mostra a mediana e os extremos do tempo de resposta. Com o painel ampliado, o gráfico tem até oito linhas, também de células inteiras.
- **Só o Ctrl+C sai do sniper** (D503), em qualquer ecrã, e pede confirmação: a primeira vez mostra o aviso, a segunda, em três segundos, sai. O aviso diz o que se interrompe (um comando, um ensaio, respostas por gravar) ou que o bot continua. Qualquer outra tecla desiste.
- **A tecla q deixou de sair**, e o Esc volta sempre um passo atrás sem nunca fechar o sniper. Os sinais do sistema continuam a fechá-lo logo.
- **O rodapé diz «Ctrl+C sair» em todos os ecrãs.** Com o texto mais curto, a 80 colunas passou a caber também «c configurações».
- **A situação** lê-se sempre inteira no painel da hora H; quando é comprida, a contagem passa a texto.

## Round 568 — a CLI em painéis, com informação em tempo real (v2.1.0-beta.568)

- **O ecrã principal tem oito painéis** (D502): Hora H, Prontidão, Ligação, Semana, Alvos, Registo, Controlos e Consola. A contagem vê-se em algarismos grandes, a Ligação mostra o tempo de cada resposta do InforEstudante num gráfico, e na Semana o bloco de uma cadeira enche-se quando a inscrição fica confirmada.
- **Atualização quatro vezes por segundo** enquanto há uma ligação em curso. Só aparece o que foi observado: sem dados, o painel di-lo.
- **Teclas dos painéis:** 1 a 8 escolhem um painel, Tab passa ao seguinte, Enter amplia-o e Esc volta. O rato faz o mesmo. As setas continuam a escolher a cadeira. A ajuda indica estas teclas.
- **A proposta do iA** tem, a partir de 100×30, a semana à esquerda com o painel «Ao guardar», e à direita as preferências usadas, os cenários e as horas de aulas de cada dia.
- **As configurações** mostram também a agenda do dia e a prontidão do computador.
- **Um comando em curso** indica há quanto tempo corre e, no fim, quanto demorou. A resposta tem painel próprio.
- **Todos os outros ecrãs** usam os mesmos painéis. Num terminal de 80×24 ficam num só painel, com o mesmo conteúdo.
- **A demonstração do site** acompanha o ecrã principal novo.
- **Corrido:** `npm run check` inteiro (2284 testes na raiz mais 37 de ponta a ponta, tipos e cobertura), os 1674 da `cli/` com a cobertura dela, a CLI num terminal verdadeiro em simulação, a demonstração do site no computador e no telemóvel, e 36 erros postos de propósito: 35 apanhados, e o que resta só alarga um painel uma coluna.
- **Não corrido:** o ecrã novo com uma inscrição no InforEstudante real, e o aspeto no Terminal.app e noutros terminais.

## Round 567 — dados em tempo real para os painéis (v2.1.0-beta.567)

- **Canal ao vivo** (D500, `src/aoVivo.js`): durante uma inscrição, uma procura de vagas ou uma leitura, o sniper regista o tempo de cada resposta do InforEstudante, os pedidos, as recusas, o ritmo, as vagas de cada turma, a etapa de cada cadeira com a hora de cada passo, a próxima volta e os últimos 80 acontecimentos.
- **Sem custo para a inscrição:** o canal ouve as páginas já abertas, sem pedidos adicionais, e escreve fora do caminho da gravação, no máximo cinco vezes por segundo. Uma escrita demora cerca de 0,25 ms. Um disco cheio não interrompe nada.
- **O agendador publica mais:** a incerteza do relógio e a hora da última medição, o resultado e a hora de cada verificação do computador, o início do aquecimento, o fim da janela, a tentativa e as cadeiras da abertura.
- **Um painel único** (D501, `src/painel.js`): corrida, cadeiras, turmas escolhidas e alternativas, vagas com a hora da leitura, semana, aberturas e verificação diária num só objeto, que relê apenas o que mudou.
- **Privacidade:** o canal não tem endereços, texto das páginas nem credenciais, e só o utilizador do computador o pode ler. As observações de um ensaio não se misturam com as do site.
- **Corrido:** `npm run check` inteiro (2284 testes na raiz mais 37 de ponta a ponta, tipos e cobertura), os 1650 da `cli/` com a cobertura dela, uma inscrição e uma procura de vagas completas contra o simulador com o canal ligado, e 22 erros postos de propósito, todos apanhados.
- **Não corrido:** uma leitura ou inscrição no InforEstudante real com o canal ligado.

## Round 566 — mudanças até às inscrições e relatório de compatibilidade (v2.1.0-beta.566)

- **A verificação diária fica ativa até as inscrições abrirem** (D498). Antes terminava assim que estava tudo publicado, e uma mudança posterior passava despercebida.
- **Um aviso diz o efeito na proposta:** quando uma turma escolhida muda de horário ou desaparece, indica o horário anterior e o novo, se passa a haver sobreposição e com que turma, e que alternativa da configuração ainda cabe. Sem dados para o confirmar, di-lo. A configuração nunca é alterada.
- **Datas de inscrição alteradas** trazem a data nova.
- **Ler mais ou menos semanas de aulas já não conta como mudança de horário:** comparam-se só as semanas que as duas leituras têm.
- **O iA sugere o `/compatibilidade`** quando encontra um formato que não reconhece (D499). Num computador ligado a uma conta de beta tester, o relatório é mostrado e só é enviado com um «sim». O diagnóstico também o leva.
- **O relatório descreve mais:** os períodos, a forma dos códigos das cadeiras e os tipos de turma indicados pela página, sem dados pessoais.
- **Corrido:** `npm run check` inteiro (2266 testes na raiz mais 37 de ponta a ponta, tipos e cobertura), os 1650 da `cli/` com a cobertura dela, o relatório contra o simulador até à pergunta do envio, e 17 erros postos de propósito, todos apanhados.
- **Não corrido:** uma mudança de horário real no InforEstudante, o envio de um relatório ao site e a verificação lançada pelo macOS.

## Round 565 — qualquer curso, com qualquer conjunto de cadeiras (v2.1.0-beta.565)

As páginas reais que servem de referência são todas do mesmo curso. Onze cursos inventados, com a forma exata dessas páginas e feitios muito diferentes, correram pelo iA, pela inscrição e pela CLI.

- **O tipo de uma turma é o que o InforEstudante indica** (D496), e já não se deduz só do código. Turmas como «A», «T», «TP 1», «TP1A» ou «PL1.2» deixam de ficar de fora da proposta, e a inscrição grava-as.
- **Uma turma só se confirma pelo código inteiro** (D497): «PL1» já não passa por «PL1.2», nem «TP1» por «T/TP1», nem a turma «E» pelo «e» que separa duas turmas na lista. Podia dar por inscrita uma turma que não ficou.
- **Cadeiras com códigos de outro comprimento ou com letras** aparecem na lista e leem-se. Antes sumiam da escolha.
- **Trimestres, quadrimestres e cadeiras sem período indicado** entram com o semestre em que decorrem (D496). Antes ficavam por sugerir, sem aviso.
- **Uma cadeira aberta em que já há turma não esconde o semestre a preparar.**
- **Aulas à mesma hora em semanas alternadas** aparecem juntas na grelha, com o sinal ⇄ e a legenda, em vez de assinaladas como sobreposição.
- **O domingo aparece na grelha** quando há aulas nesse dia, e o ensaio inclui as turmas de sábado e de domingo.
- **Uma sobreposição inevitável prova-se** mesmo com centenas de turmas, e pode então ser aceite. Antes, com a procura a meio, não havia forma de avançar.
- **Horários grandes calculam-se mais depressa:** 8 cadeiras e 296 turmas passam de cerca de 13 para 5 segundos, porque os cenários alternativos têm um limite próprio.
- **Preferência «à noite»** (a partir das 18h), para horários pós-laborais.
- **Um semestre longe lê-se até ao fim:** se as aulas chegam às últimas das 24 semanas pedidas, pedem-se 52.
- **Siglas** com números romanos acima de VI, nomes muito longos e outros alfabetos; e a proposta de vinte cadeiras chega inteira ao ecrã.
- **Corrido:** `npm run check` inteiro (2252 testes na raiz mais 37 de ponta a ponta, tipos e cobertura), os 1649 da `cli/` com a cobertura dela, a inscrição completa de cinco cadeiras invulgares contra o simulador, e 23 erros postos de propósito: 22 apanhados logo e um depois de se juntar o teste que faltava.
- **Não corrido:** a conta real de um aluno de outro curso. Os cursos são inventados a partir das páginas conhecidas; uma faculdade com páginas de outra forma só se confirma com a conta de quem lá estuda.
- **Publicada no canal beta** a 28 de dezembro de 2026, com a 564. As notas seguiram por email.

## Round 564 — auditoria por situações reais (v2.1.0-beta.564)

Cada falha foi reproduzida com páginas, ficheiros, redes e ecrãs invulgares antes de ser corrigida.

- **Nenhuma parte de uma cadeira fica de fora sem se dizer:** um tipo de turma sem horário, turmas isoladas sem aulas, uma cadeira sem ligação para inscrição ou uma linha por reconhecer aparecem na proposta com o motivo. As cadeiras anuais acompanham o semestre a preparar (D494).
- **Nunca se abre a cadeira errada:** conta o código, depois o nome igual. «Estatística» já não abre «Estatística II»; se houver mais do que uma possível, nenhuma é aberta e o registo indica-o.
- **A leitura recupera sozinha:** uma página que falha é lida outra vez, uma sessão que termina a meio é renovada uma vez, e um aviso de manutenção numa página com turmas não interrompe a leitura. Os erros dizem que cadeiras ficaram por ler.
- **O que não cabe no ecrã diz-se** (D495): a 80×24 a legenda da proposta mostrava duas de sete cadeiras e os avisos cortavam-se sem indicação. O Estado com muitas cadeiras sobrepunha-se à situação, e a prontidão ao título; agora ajustam-se ou deslocam-se.
- **Duas cadeiras com as mesmas iniciais têm siglas diferentes.** Antes partilhavam a cor, e duas aulas à mesma hora fundiam-se numa só.
- **A verificação diária espera pela rede quando o Mac acorda,** conta uma leitura presa como falhada (o aviso dos três dias não chegava) e só termina com as cadeiras lidas e guardadas.
- **A ligação da conta aguenta um corte de rede** durante os dez minutos de espera, na instalação e no `sniper entrar`.
- **Uma notificação que falha por um corte de rede repete-se uma vez.**
- **Ficheiros de outros programas:** um `config.json` ou uma agenda com a marca invisível que alguns editores põem no início lê-se em todo o lado, também na proteção da hora H ao atualizar. As agendas do Outlook com fusos do Windows deixam de ser recusadas.
- **Com o disco cheio perde-se o registo, não a inscrição.** Dois nomes iguais no `config.json` são recusados com uma explicação.
- **Os motivos de a configuração não ter sido escrita** aparecem por palavras e com o que fazer a seguir.
- **Corrido:** `npm run check` inteiro (2228 testes na raiz mais 37 de ponta a ponta, tipos e cobertura), os 1645 da `cli/` com a cobertura dela, teclas ao acaso em toda a CLI (cerca de 35 mil ecrãs) e 22 erros postos de propósito: 19 apanhados logo e 3 depois de se juntarem os testes que faltavam.
- **Não corrido:** a leitura da conta real, a instalação numa máquina nova e a verificação diária ativada pelo macOS.

## Round 563 — a verificação diária das publicações (v2.1.0-beta.563)

- **O sniper avisa quando saem as turmas em falta** (D492): ao guardar a proposta do iA com turmas, horários ou datas de inscrição por publicar, o macOS passa a ler a conta uma vez por dia (só leitura) e é enviada uma notificação quando houver publicações. Publicado tudo, desliga-se sozinho.
- **O aviso segue pelas notificações configuradas;** sem elas, aparece no próprio Mac. Se não for entregue, repete-se.
- **Uma leitura que falha repete-se no mesmo dia** (10h10, 15h10 e 20h10); um login recusado só no dia seguinte. Ao terceiro dia sem conseguir ler, há um aviso.
- **Configurações › Verificação** mostra o estado e a última leitura, e o Enter ativa ou desativa. Na paleta é `/verificacao-diaria`. Ao atualizar o sniper, passa para a versão nova.
- **Linguagem mais formal nos motivos da proposta** (D493): «Ainda não foram publicadas turmas», «Inscrições encerradas», «O formato da página não foi reconhecido».
- **Limite:** com o agendador ativo não há verificação diária, porque a conta só admite uma sessão.
- **Publicada no canal beta** a 28 de dezembro de 2026, com a 562.

## Round 562 — a roda do rato fica no sniper, e nenhuma UC some da proposta (v2.1.0-beta.562)

- **Já não se vê o terminal anterior com a roda** (D490): o sniper largava o rato em nove ecrãs, entre eles o do iA, a paleta e a saída dos comandos, e o Terminal rolava o histórico por cima. Passa a segurá-lo em todos, do abrir ao fechar. A roda anda nas listas do iA e na saída dos comandos.
- **As UCs que o iA não consegue propor aparecem na tabela, com o porquê** (D491): antes ficavam no fim de uma frase, atrás das do 1.º semestre já fechado, que se listavam mesmo sem as pedir.
- **«O site ainda não publicou as turmas» só se diz quando é o site que o diz.** Uma página sem turmas e sem essa frase é lida outra vez; se continuar assim, a proposta diz que a página não foi reconhecida e fica uma cópia em `debug/`.
- **O que se sabe das duas UCs em falta** (Princípios de Programação Procedimental e Tópicos de Física Moderna): nas capturas de 24, 26 e 28 de novembro o site dizia «Os horários das aulas desta unidade curricular ainda não se encontram disponíveis», e o calendário dessas páginas trazia o horário de Estatística com o nome trocado. O iA continua a não usar esse horário.
- **Corrido:** `npm run check` inteiro (2185 testes na raiz mais 37 de ponta a ponta, tipos e cobertura), os 1634 da `cli/` com a cobertura dela, e 11 erros postos de propósito: 10 apanhados e um sem efeito (o rato liga-se uma só vez, ao abrir).
- **Não corrido:** a leitura do site a 28 de dezembro (o site não aceitou o login a partir da pasta de desenvolvimento) e a roda num Terminal.app verdadeiro.

## Round 561 — as últimas mensagens na primeira pessoa (v2.1.0-beta.561)

- **O sniper já não diz «encontrei», «gravei» ou «não sei»** (D489): restavam mensagens destas no anonimizador, no diagnóstico, nos avisos de que a data das inscrições pode ter mudado e de que o site voltou a responder, na sessão expirada, nas ferramentas de lançamento e em quatro erros que o site devolve. Passam a dizer o que aconteceu: «Falta a chave», «nada foi escrito».
- **«Copiei para a versão nova»,** que ainda aparecia ao atualizar para a 560, vinha do atualizador da versão anterior: é ele que corre durante a atualização. A partir da 560 já não aparece.
- **O texto do site, os botões e as perguntas da Ajuda não mudam:** «A minha conta», «Inscrever-me» e «Enviámos um código» estão bem como estão.
- **O teste** (`test/r560-voz.test.js`) lê todas as mensagens do programa, também as de várias linhas.
- **Corrido:** `npm run check` (2180 testes na raiz mais 37 de ponta a ponta, tipos e cobertura; dois falharam por citarem à letra uma frase que mudou, foram atualizados e passaram ao repetir-se o ficheiro), os 1629 da `cli/` com a cobertura dela e 7 erros postos de propósito, todos apanhados.
- **Não corrido:** o iA contra o site real.
- **Publicada no beta** a 28 de dezembro de 2026, com o site: assinada e conferida pelo URL público. As notas por email não foram enviadas.

## Round 560 — a proposta do iA numa grelha, e uma CLI com menos palavras (v2.1.0-beta.560)

- **A proposta é a tua semana desenhada** (D488): um bloco por aula, com uma cor por UC e as horas dentro. Num terminal maior, a tabela por baixo diz a turma, as vagas e os planos B de cada UC. A 80×24 fica a legenda, e as poucas vagas, as UCs de fora e os choques estão sempre à vista.
- **`d` abre os detalhes:** o porquê de cada turma, as alternativas e o que muda na configuração, linha a linha. A tecla `g` da proposta saiu, porque a grelha já é o próprio ecrã.
- **O Resultado mostra a semana da mesma forma,** o resumo tem a cor do que aconteceu, e com uma só UC já não diz «todas as 1 UCs».
- **Menos palavras:** avisos, boas-vindas e pedidos do «sim» mais curtos, «iA» em vez de «Autopiloto», e «1 UC», «3 UCs» em vez de «3 UC(s)». Saíram as frases sobre pausas entre UCs.
- **O sniper já não fala na primeira pessoa,** nem no terminal, nem na instalação, nem nas notificações. Um teste percorre os textos e não deixa voltar.
- **Instalar e atualizar em silêncio:** a saída do npm e do Playwright só aparece se alguma coisa falhar.
- **Na paleta (`/`), `autopiloto` abre o ecrã do iA.** Com argumentos, corre como os outros comandos.
- **A demonstração do site** acompanha: a mesma grelha, as mesmas cores e os mesmos textos, em computador e em telemóvel.
- **Corrido:** `npm run check` inteiro (2178 testes na raiz mais 37 de ponta a ponta, tipos e cobertura) e os 1629 da `cli/`, com a cobertura dela; o build do site; 18 erros postos de propósito: 15 apanhados à primeira e os outros 3 com os testes que se juntaram depois. A demonstração foi vista no browser, em computador e em telemóvel.
- **Não corrido:** o iA contra o site real, e o instalador numa máquina nova.
- **Publicada no beta** a 28 de dezembro de 2026, com o site: assinada e conferida pelo URL público. As notas seguiram por email para os 2 testers do canal.

## Round 559 — a demonstração do sniper no site, com o assistente de arranque (só o site)

- **`/demonstracao`** (D487): o sniper no browser, sem instalar. Percorre-se com os botões, o teclado ou o dedo: as boas-vindas, a conta, a escolha das UCs, as preferências, a proposta, a semana, a automação, a gravação real, a hora H com uma turma esgotada e o plano B, e o resultado com a notificação.
- **As respostas contam:** a proposta muda com as UCs e as preferências que se escolhem, e quem não escreve «sim» no fim fica em simulação, como no sniper.
- **Os textos são os da CLI:** `cli/test/r559-demonstracao-do-site.test.js` põe os ecrãs verdadeiros no mesmo passo e compara-os linha a linha. As preferências, a grelha e os estados vêm dos ficheiros da própria CLI.
- **Tudo inventado:** a conta escreve-se sozinha, não há campos na página, e ela não envia nem guarda nada.
- **Chega-se lá** pelo topo, pelo rodapé, pela abertura e pela secção «No terminal» do Início, e pelo sitemap.
- **O topo do site** passa a duas linhas abaixo dos 1024 px: com mais uma ligação, o botão «Criar conta» saía do ecrã.
- **Corrido:** `npm run check` (2171 testes da raiz, 0 falhas), a suite da CLI (1614, 0 falhas), a cobertura da CLI, o build do site (12 páginas) e 14 erros postos de propósito: 11 apanhados à primeira e os outros 3 com os testes que se juntaram depois. Vista no browser em computador e em telemóvel. Não corrido: num telemóvel a sério.

## Round 558 — os comandos abrem com «/» e correm dentro do sniper (v2.1.0-beta.558)

- **A tecla `/` abre os comandos** no estado, na ajuda e nos detalhes (D486). O `:` deixa de abrir.
- **Cada comando corre num ecrã do sniper** (`cli/src/ecra-comando.js`, `cli/src/correr-comando.js`), que já não sai do terminal: vê-se o que ele escreve, ↑↓ percorrem a saída, e um campo responde aos comandos que perguntam (`enviar-diagnostico`). No fim diz se correu bem ou com que código acabou, e o Esc volta à paleta.
- **Parar:** com o comando a correr, o Esc pergunta e o segundo Esc pára-o, com tudo o que ele abriu. Sair do sniper também o pára.
- **A caça às vagas**, começada no Resultado, corre no mesmo ecrã. Depois do `atualizar`, o Enter continua a abrir a versão nova.
- **A saída aparece sem cores:** os comandos escrevem para o sniper, e não para um terminal.
- **Corrido:** `npm run check` inteiro (2159 testes na raiz mais 37 de ponta a ponta, tipos e cobertura) e os 1608 da `cli/`, com a cobertura dela; 18 erros postos de propósito, 17 apanhados e um que não muda o comportamento.
- **Visto no sniper aberto, em simulação:** o `estado` até ao fim, e o `mock` parado com o Esc e com o Ctrl+C, sem processos esquecidos.
- **Não corrido:** os comandos que entram na conta, e o `atualizar` a sério por este ecrã.
- **Publicada no beta** a 28 de dezembro de 2026: assinada e conferida pelo URL público.

## Round 557 — planos B que se adaptam, risco com as vagas reais e a resistência do plano (v2.1.0-beta.557)

- **Planos B que se adaptam na hora (D483, G19):** a proposta deitava fora as alternativas que pudessem chocar com outra; nas páginas reais, Estruturas Discretas e Álgebra Linear ficavam sem nenhuma. Agora ficam todas as que cabem ao lado do que não muda, e o config leva os pares que chocam (`choques`, `src/choques.js`). À hora, o bot salta as que chocam com o que já conseguiu e deixa para o fim as que tiravam a última hipótese a outra UC, sem pedidos ao site. Se tudo o que falta choca com uma gravação por confirmar, espera por ela em vez de desistir. O `verificar` e o ensaio geral já não avisam de choques que o bot sabe evitar.
- **Risco de esgotar com as vagas reais (D484):** o iA escreve `vagasVistas`. A ideia de que a página quase nunca mostra as vagas antes da abertura estava errada; as páginas reais mostram-nas.
- **Resistência do plano (D485, `src/robustez.js`):** a proposta diz em que parte das vezes ficavas com tudo se metade das turmas esgotasse ao acaso, e qual é o ponto fraco. Com as cinco cadeiras das páginas reais, sem inscrições: de 9% para 22%, e de 3,3 para 3,9 cadeiras em média.
- **Leituras da página:** a linha da turma e a coluna «Turmas» leem-se com uma só pergunta (16 ms para 1 ms, e 7 a 11 ms para 3 a 4 ms, nas páginas reais). O tempo que manda continua a ser o do servidor.
- **Caça às vagas sem choques:** uma vaga que choca com uma turma que já tens não se tenta nem se avisa, mesmo que essa turma seja de uma UC que não se vigia.
- **Resultado:** o aviso final diz que escolha ficou e quantos segundos depois da abertura.
- **README:** a abertura contra o simulador passou de 1,8 s para 0,6 s (`npm run medir-abertura`, 3 corridas).
- **Corrido:** `npm run check` inteiro (2159 testes na raiz mais 37 de ponta a ponta, tipos e cobertura) e os 1593 da `cli/`, com a cobertura dela; 21 erros postos de propósito, todos apanhados. Um teste de ecrã da `cli/` que dependia de uma espera fixa passou a esperar pela mudança.
- **Não corrido:** o iA e a inscrição contra o site real.
- **Publicada no beta** a 27 de dezembro de 2026: assinada e conferida pelo URL público.

## Round 556 — a ordem por risco de esgotar, ligada nas configurações novas (v2.1.0-beta.556)

- **O «sim» à proposta do iA escreve `"ordemDasUCs": "escassez"`** quando a configuração é nova: não há `config.json`, não tem cadeiras, ou só tem o modelo por preencher (`ordemDaConfigNova`, D482). A proposta mostra a ordem, com os nomes, antes do «sim».
- **Uma configuração com cadeiras, ou com a ordem já escolhida, fica como está:** a ordem da lista pode ser a prioridade do aluno (G14).
- **O que a ordem sabe:** o iA continua a não escrever `vagasVistas`, por isso o risco mede-se pelo número de turmas aceites em cada cadeira.
- **Corrido:** `npm run check` inteiro (2136 testes na raiz mais 37 de ponta a ponta, tipos e cobertura) e os 1593 da `cli/`, com a cobertura dela; 6 erros postos de propósito, todos apanhados.
- **Não corrido:** o iA contra o site real.
- **Publicada no beta** a 27 de dezembro de 2026: assinada e conferida pelo URL público.

## Round 555 — sem o calendário, e a investigação das várias abas (v2.1.0-beta.555)

- **As páginas já não pedem o calendário** (`semCalendario` em `src/navegador.js`, D481). Nos dois registos reais, o pedido seguinte da sessão demorava mais enquanto o servidor tratava do calendário: no «Gravar», correlação de 0,86 em 10 gravações, cerca de 0,15 s cada; nas páginas das cadeiras, mais fraca (0,70 em 19 páginas, sem 5 muito mais rápidas), cerca de 0,1 s. Vale na inscrição, na procura de vagas e no ensaio geral. O horário que o sniper pede para ver conflitos continua a ir.
- **Medido** no simulador (`MOCK_CALENDARIO_MS=220`), 4 corridas de cada lado: três cadeiras prontas em 3,85 a 3,91 s (antes 4,13 a 4,17 s). O ganho no «Gravar» é uma estimativa: a simulação não grava.
- **Várias abas: investigado, e fica uma só.** As razões e as provas estão em `docs/NOTAS-DE-DESENVOLVIMENTO.md`.
- **Visto e deixado:** marcar a turma (45 ms) e ler a lista (10 ms) podiam encolher uns 20 ms por cadeira, mas é o código que garante a turma certa.
- **Corrido:** `npm run check` inteiro (2133 testes na raiz mais 37 de ponta a ponta, tipos e cobertura) e os 1593 da `cli/`, com a cobertura dela; 6 erros postos de propósito, todos apanhados. A primeira corrida apanhou um defeito: se o corte do calendário falhasse, o sniper não entrava no site; agora segue com o calendário.
- **Não corrido:** nada contra o site real.
- **Publicada no beta** a 27 de dezembro de 2026: assinada e conferida pelo URL público.

## Round 554 — mais rápido na abertura (v2.1.0-beta.554)

- **Onde se gastava o tempo** (os dois registos reais de novembro): cada cadeira levava cerca de 3 s, dos quais 2,3 s são do servidor (1,2 s a página da cadeira, 1,1 s o «Gravar») e 0,5 a 0,7 s eram do sniper.
- **O primeiro pedido sai no instante da abertura** (`src/abertura.js`, D480). Quando a visita seguinte já não acabava antes de H, espera-se na lista e pede-se a página da UC mais importante em H, mais a incerteza do relógio e 20 ms. Sem a incerteza medida, ou com mais de 400 ms, as voltas seguem como antes.
- **Não se espera pelos guiões do fim da página** (`paginaPronta`): nas páginas reais, o `#avisoJavaScript` vem depois do formulário e antes de quatro guiões de que o sniper não precisa. Sem essa marca, espera-se como antes.
- **A evidência já não fotografa antes de cada «Gravar»** (150 ms por fotografia); guarda o HTML e as caixas marcadas, e fotografa depois só o que correu mal. O estado do «Gravar» do site real (`inscrever.do`) passa a ficar no registo: antes só se reconhecia o endereço do simulador.
- **As letras do Google não se pedem.**
- **Medido** contra o simulador com as demoras do site (`MOCK_UC_MS=1200`, `MOCK_GUIOES_MS=200`), 4 corridas de cada lado: primeira cadeira detetada em 1,31 a 1,32 s (antes 3,74 a 3,80 s); as três prontas em 4,32 a 4,36 s (antes 5,69 a 5,77 s).
- **Corrido:** `npm run check` inteiro (2130 testes na raiz mais 37 de ponta a ponta, tipos e cobertura) e os 1593 da `cli/`, com a cobertura dela; 13 erros postos de propósito, todos apanhados.
- **Corrigido um teste da 551** que procurava «429» no registo e falhava quando uma hora acabava em `.429Z` (aconteceu no CI).
- **Não corrido:** nada contra o site real. Nenhum registo real apanhou a abertura em direto: não se sabe se o site abre exatamente em H. Se abrir depois, perde-se no máximo uma volta e as rondas continuam.
- **Publicada no beta** a 27 de dezembro de 2026: assinada e conferida pelo URL público.

## Round 553 — o ensaio geral explica-se melhor (v2.1.0-beta.553)

- **Sem configuração, diz-se em palavras.** Aparecia o erro do sistema (`ENOENT`). Agora diz «ainda não tens uma» e se há uma proposta guardada por aceitar, ou para uma data que já passou. O passo a dar passa a falar em aceitar a proposta, que é o que escreve o `config.json`.
- **Uma turma proposta sem vagas tira o visto verde ao iA** e traz a razão: é a única do tipo, nenhuma outra com vagas cabe no horário, ou qual é a outra que cabe. Uma turma já inscrita não conta.
- **Corrido:** `npm run check` inteiro (2123 testes na raiz mais 37 de ponta a ponta, tipos e cobertura) e os 1593 da `cli/`, com a cobertura dela; 11 erros postos de propósito, todos apanhados.
- **Não corrido:** o ensaio contra o site real.
- **Publicada no beta** a 27 de dezembro de 2026: assinada e conferida pelo URL público.

## Round 552 — o ensaio geral abre o site como a inscrição (v2.1.0-beta.552)

- **O ensaio geral ensaia o que vai correr:** o mesmo browser (`SEM_IMAGENS`) e o mesmo ritmo (`src/ritmo.js`) da inscrição. Antes abria com imagens e sem ritmo, e por isso não provava a R551 no site real.
- **Uma pausa pedida pelo site** acima de 5 s pára a leitura (`servico_indisponivel`), em vez de contar como falha de cada UC.
- **Corrido:** `npm run check` inteiro (2118 testes na raiz mais 37 de ponta a ponta, tipos e cobertura) e os 1593 da `cli/`, com a cobertura dela; 4 erros postos de propósito, todos apanhados (1 só depois de apertar o teste).
- **Não corrido:** o ensaio contra o site real.

## Round 551 — o ritmo adapta-se ao servidor (v2.1.0-beta.551)

- **O ritmo adapta-se** (D479, muda a D216; `src/ritmo.js`). Continua sem limite fixo. Na abertura não há pausa entre voltas enquanto o servidor responde bem; abranda com um 429, um 502/503/504 ou respostas muito mais lentas do que o costume dessa página, e recupera depressa.
- **O `Retry-After` cumpre-se**, em segundos ou em data (contada pelo relógio do servidor): na inscrição, no aquecimento e na procura de vaga. Acima de 30 s avisa-se, com o plano para fazer à mão.
- **O «Gravar» só espera pelo que o servidor pediu.** As pausas que o sniper escolhe atrasam só as consultas.
- **Corrigido: um 429 não se reconhecia.** Passava por uma página desconhecida (e, no «Gravar», por uma resposta normal). Conta agora como falha do servidor: vê-se a lista e repete-se, sem gastar o limite de gravações (D473).
- **Sem imagens nem letras** na inscrição e na procura de vaga: 46% dos pedidos na maior das duas corridas reais registadas. Desligam-se nas opções do Chromium, e não por interceção, que desligava a cache.
- **O mock** sabe limitar pedidos, pedir uma pausa, recusar os primeiros «Gravar» e responder devagar.
- **Medido no mock:** com um limite de 6 pedidos por segundo, a versão anterior não preparou turma nenhuma em 4 corridas de 20 s; esta preparou-as todas nas 8, em cerca de 1,3 s. Com o servidor folgado não há diferença que se meça.
- **Corrido:** `npm run check` inteiro (2115 testes na raiz mais 37 de ponta a ponta, tipos e cobertura) e os 1593 da `cli/`, com a cobertura dela; 31 erros postos de propósito no código da ronda, todos apanhados (3 só depois de juntar testes).
- **Não corrido:** nada disto contra o site real. O limite verdadeiro do InforEstudante, se o tiver, não se conhece.
- **Publicada no beta** a 27 de dezembro de 2026: assinada e conferida pelo URL público.

## Round 550 — o salto do relógio e o diagnóstico (v2.1.0-beta.550)

- **Corrigido: o relógio do computador acertado fora da espera.** O agendador só dava pelo salto enquanto esperava. Se acontecesse durante as verificações, ficava com o desvio antigo: no ensaio, com o relógio atrasado 15 s, a inscrição começava 15 s tarde. Agora compara-se com o relógio monótono (`src/saltoDoRelogio.js`) antes de cada espera, de cada arranque do `inscrever` e depois de cada falha dele.
- **O mesmo no `inscrever`**, que corre minutos com o desvio que recebeu: um atraso corrige-se logo; um adiantamento pode ter sido o computador a dormir, por isso não se corrige às cegas; nos dois casos volta a medir-se o servidor, sem parar a inscrição.
- **As janelas contam-se pelo relógio monótono** (a da inscrição, a das verificações, a da página presa e a espera do login): um salto para a frente acabava com elas antes de tempo.
- **O diagnóstico leva a inscrição.** O `sniper enviar-diagnostico` existe desde a 515, mas não levava os registos de `outputs/`: quem corre o `inscrever` à mão (sempre assim no Linux) enviava um diagnóstico sem ela. Leva agora as duas últimas inscrições (o princípio e o fim), o último resultado e a última procura de vaga, com a mesma limpeza.
- **Corrigido: um teste que falhava às vezes no CI.** O `medir-abertura` apagava a pasta temporária 0,3 s depois de mandar parar o bot, que podia ainda estar a escrever nela. Agora espera que ele acabe.
- **O tamanho do diagnóstico** fica sempre abaixo do 1 MB que o site aceita.
- **Corrido:** `npm run check` inteiro (2086 testes na raiz mais 36 de ponta a ponta, tipos e cobertura) e os 1593 da `cli/`, com a cobertura dela; 20 erros postos de propósito no código da ronda, todos apanhados (3 só depois de juntar testes).
- **Não corrido:** o agendador contra o site real, um acerto verdadeiro do relógio do Mac (simulou-se no processo) e o envio de um diagnóstico ao site.
- **Publicada no beta** a 26 de dezembro de 2026: assinada e conferida pelo URL público.

## Round 549 — a opção das vagas nas Configurações, os detalhes técnicos nas notas e o CI (v2.1.0-beta.549)

- **A opção `depoisDaHoraH` muda-se na CLI** (D478): Configurações › Vagas, com «só avisar», «inscrever-me» e «não procurar». «Inscrever-me» pede o «sim» escrito. Do `config.json` lê-se só esse valor, e ao gravar o resto fica como estava. Perto da hora H a linha não abre.
- **Uma caça a correr segue a opção nova** na volta seguinte: sai com um código próprio (6) e quem a lançou volta a ligá-la com as ordens novas, ou pára. O agendador não precisa de voltar a arrancar.
- **Corrigido: a procura podia não começar.** A inscrição segue o relógio do site. Se acabasse antes de o relógio do computador chegar à hora H, o agendador achava que ainda não tinha havido abertura nenhuma e não procurava vaga. Encontrado por um teste que falhava no CI.
- **Detalhes técnicos nas notas:** uma secção no fim de `docs/notas/<versão>.md`, obrigatória, que a página Releases mostra à parte e fechada, e que o email não leva. Escrita para as 22 versões publicadas.
- **O CI estava vermelho por três razões.** A primeira: três testes da ronda 547 dependiam da velocidade da máquina, e dois deles mostravam o erro acima. A segunda: a cobertura da CLI ficava abaixo do limiar no Linux, porque o arranque de processos de `fundo-terminal.js` só se cobria no Terminal do Mac; tem agora um teste que corre em qualquer sistema. A terceira: na raiz, `cicloAgendado.js` e `caca-cli.js` também só chegavam ao limiar num Mac, e numa máquina rápida; cinco testes novos cobrem em qualquer sistema o ponto T-2 durante o aquecimento, o salto do relógio com a rede em baixo, o sistema sem guarda, a vigia ligada em cima da hora e o que segura o sono do Mac. Nenhum limiar desceu. A cobertura da CLI passa também a correr quando o `check` falha, para uma falha não esconder a outra.
- **Na página Releases**, a beta mais recente já não fala de uma chave por email: desde a 530, cada computador liga-se à conta.
- **Corrido:** `npm run check` inteiro (2069 testes na raiz mais 36 de ponta a ponta, tipos e cobertura) e os 1593 da `cli/`, com a cobertura dela (a da `cli/` também no Node 22, o do CI); 26 erros postos de propósito no código da ronda, todos apanhados (3 só depois de juntar testes); a página Releases vista a 1280 e a 375 px.
- **Não corrido:** o agendador e a caça contra o site real.
- **Publicada no beta** a 26 de dezembro de 2026: assinada e conferida pelo URL público.

## Round 548 — as notas de cada versão escritas para quem usa o sniper (só o site)

- **A página Releases** (D477) mostra, em cada versão, um título, uma introdução e o que mudou, em linguagem de quem usa. A mais recente vem aberta. O registo técnico deixa de sair para o site.
- **As 22 versões já publicadas** têm notas novas em `docs/notas`, as mesmas que vão por email.
- **As nightlies** deixam de mostrar os títulos dos commits.
- **O lançamento** pára se a versão não tiver notas escritas; `--sem-avisos` continua a lançar sem enviar o email.
- **Por dentro:** `notasParaPublicar` em `scripts/notas-email.js`; o `src/historico-releases.js` perde `rondasDaRelease` e `notasDaRelease`, que montavam as notas a partir deste ficheiro. Um teste recusa nas notas códigos do projeto, nomes de ficheiros de código e a primeira pessoa.

## Round 547 — a vigia que avisa e a procura de vaga depois da hora H (v2.1.0-beta.547)

Terceira parte de um sniper mais estável e autónomo. As duas primeiras trataram de chegar à hora H (545) e de inscrever (546); esta trata dos dias antes e dos dias depois.

- **Um erro do servidor já não gasta as tentativas** (D473, muda a D21). Um «Gravar» que deu erro do servidor (5xx) ou ficou sem resposta, com a lista a mostrar que nada ficou gravado, deixa de contar para o limite de 3 e espera cada vez mais antes de se repetir (de 20 s a 2 min), com um aviso à terceira. A lista continua a ler-se sempre antes de gravar outra vez. O limite de 3 fica para quando o servidor respondeu bem e a lista não confirma, e para uma gravação cortada por um reinício.
- **A vigia diária avisa quando falha** (D475). Uma leitura falhada só ficava no registo, e a seguinte era no outro dia. Agora repete-se ao fim de 1, 2, 4 horas (até um dia), avisa à segunda falha seguida e diz quando volta a funcionar. Uma palavra-passe recusada avisa logo e só se repete no dia seguinte. Uma leitura presa larga-se ao fim de 5 minutos: antes podia prender o agendador até à hora H.
- **A vigia diária confere a data.** Se a data de abertura que o site mostra não é a tua, ou se as inscrições já estão abertas antes da tua hora H, avisa. Nunca muda a tua hora H.
- **Com duas aberturas**, a vigia diária da segunda nunca chegava a correr, porque só se chamava a 65 minutos dela.
- **Depois da hora H, o agendador continua à procura de vaga** (D474) nas UCs que ficaram por inscrever, durante 7 dias. Por omissão só avisa. Com `"depoisDaHoraH": "inscrever"` no `config.json` e o modo real armado, inscreve; com `"nada"`, acaba ali, como antes. Se a caça cair, volta a ligá-la; se o Mac reiniciar, continua; se marcares outra abertura, passa a ela sozinho; entre duas aberturas procura até umas três horas antes da segunda. Em simulação não corre.
- **A caça às vagas não morre com o erro de uma UC**: continua nas outras, larga uma página presa e avisa ao fim de 5 voltas sem conseguir ver uma UC. Também avisa quando acaba, com as UCs ainda sem turma. Vê a vaga mesmo que o site mude o nome da caixa, pelo mesmo segundo caminho da inscrição.
- **Depois de avisar de uma vaga, deixa a conta livre 10 minutos.** O site só aceita uma sessão: a volta seguinte punha fora quem fosse inscrever-se à mão.
- **Na CLI**, o estado novo «À procura de vaga».
- **Nenhum teste pode entrar no site verdadeiro.** O endereço do login decidia-se ao carregar o módulo, e um teste desta ronda, enquanto era escrito, tentou entrar no site real com um utilizador e uma palavra-passe inventados (foi recusado). O endereço lê-se agora a cada login, e dentro de `node --test` o login num browser recusa qualquer endereço `https`.
- **As notas das versões falam só do que mudou** (D476): saíram delas, também nas versões anteriores, as referências ao processo interno, e o lançamento recusa notas que as tenham.
- **Por dentro:** `src/falhasDoServidor.js` e `src/depoisDaHoraH.js`, na lista estrita dos tipos.
- **Corrido:** `npm run check` inteiro (2050 testes na raiz, tipos, mock de ponta a ponta e cobertura) e os 1582 da `cli/`, com a cobertura dela; 58 erros postos de propósito no código da ronda, todos apanhados (4 só depois de juntar testes). A caça verdadeira correu lançada como o agendador a lança, contra o mock.
- **Não corrido:** o agendador, a vigia diária e a caça contra o site real; uma procura de 7 dias seguidos (os tempos provaram-se com um relógio falso).
- **Publicada no beta** a 26 de dezembro de 2026: assinada e conferida pelo URL público.

## Round 546 — o inscrever recupera sozinho (v2.1.0-beta.546)

Segunda parte de um sniper mais estável, resiliente e autónomo (D470). A 545 pôs o agendador a chegar à hora H; esta trata do processo que inscreve.

- **Um pedido sem resposta já não prende o bot.** Há coisas no Playwright sem limite de tempo, e um pedido que o servidor aceitava e nunca respondia parava tudo, mesmo com o site já bom. Um passo que fica 35 s sem um pedido, uma resposta ou uma linha no registo larga-se; fecha-se a página e abre-se outra, sempre uma só (regra 5). Se o browser morreu, abre-se outro. Depois da primeira página presa, deixa-se de esperar pelos estilos e pelas imagens que vêm de outros sites.
- **O arranque insiste.** O site em baixo, a rede que caiu ou o browser que não abriu à primeira acabavam com a execução; agora tenta-se até ao fim da janela, com um aviso ao fim de um minuto. Param logo as credenciais em falta, a palavra-passe recusada e o Chromium por instalar.
- **Ficheiros estragados:** a sessão guardada que não se lê troca-se por um login; um `estado.json` corrompido guarda-se ao lado e começa-se de novo, sem gravar nada antes de ler a lista.
- **A sessão que acaba** renova-se no mesmo passo. Com a palavra-passe já aceite nesta execução, uma recusa repete-se cada vez mais devagar (1, 2, 4 e 8 minutos), com um aviso; sem nunca ter entrado, à segunda pára.
- **Um 503 ao carregar em «Entrar»** vê-se logo. Esperavam-se 30 s na página de login, com as inscrições já abertas.
- **O «Gravar» sem resposta:** a lista lê-se duas vezes, com 2 s pelo meio, antes de se concluir que não gravou. O servidor podia ainda estar a tratar o pedido.
- **As recusas do servidor** (D472): antes de tentar a opção seguinte lê-se a lista, e uma turma que já lá esteja nunca se troca; um conflito de horário não repete a que chocou; a mesma turma recusada 3 vezes por falta de vaga espera, cada vez mais, antes de se repetir; a falta de vaga com várias turmas ao mesmo tempo volta a ler a página e tenta outra vez, até 3 recusas; a sessão que acaba no «Gravar» deixa a UC «incerta», e a lista decide.
- **Nada atrasa o clique.** As capturas têm 1,5 s e, se falharem, grava-se na mesma; os avisos para o telemóvel já não se esperam entre UCs; com `conflitosReserva: "avisar"`, o horário lê-se no fim. Da lista ao «Gravar» vai-se a direito: poupa-se uma ida e volta por UC.
- **A ordem das UCs:** se a inscrição abrir a meio de uma volta, recomeça-se uma vez pelas primeiras.
- **A página aberta é a que tem as caixas de «Inscrever»**, digam os avisos o que disserem: «manutenção no próximo domingo» ou uma «sala 503» faziam o bot esperar em frente de uma página aberta.
- **Uma UC dada por inscrita que a lista já não mostra** avisa-se, sem lhe mexer.
- **O agendador fica a saber** quando ficaram UCs por inscrever (código de saída 4): não relança, di-lo no registo, e o alarme de silêncio não fica a dizer que correu bem.
- **Por dentro:** `src/navegador.js` (o browser que se reabre) e `src/limite.js` (as esperas com limite), os dois na lista estrita dos tipos. Um intermediário de testes (`test/ajudas/intermediario.js`) põe-se entre o bot e o mock e estraga os pedidos que se lhe digam.
- **Perto da hora H nada espera sem limite:** a pausa entre tentativas de entrar, a renovação da sessão e a página que se reabre durante o aquecimento contam o que falta para as rondas. Uma página congelada larga-se, mesmo quando é ela que o browser está a ouvir, e um pedido que passe do tempo limite do Playwright também a troca (as rondas começavam à espera dela, até 32 s depois da hora).
- **As turmas já inscritas acompanham cada fase** de uma cadeira com vários tipos de aula. Uma falha entre marcar e gravar fazia esquecê-las, e a volta seguinte podia trocá-las pela 1.ª opção.
- **A caça às vagas:** o aviso de vaga apanhada sai antes de se verem os conflitos de horário, uma página presa a vê-los já não pára a caça, e uma recusa seguida de um erro do site conta para o limite de 3.
- **Os horários** têm folga nas verificações e no iA (30 s por bloco) e menos a meio de uma inscrição (6 s; 20 s com `saltar`, uma vez por UC; um erro que vem depressa pede-se de novo na ronda seguinte). Depois de cada inscrição leem-se outra vez, para a UC seguinte ver o conflito.
- **Quatro revisões independentes antes de sair** encontraram 27 problemas, alguns criados pelas próprias correções. 26 estão corrigidos, cada um com um teste que falhava antes. Fica um por decidir, que já existia: três «Gravar» com erro do servidor (503) ou sem resposta param a UC até ao fim da janela, mesmo quando a lista mostra que nada ficou gravado (o limite de 3 é da D21).
- **Corrido:** `npm run check` inteiro (1988 testes na raiz, tipos, mock de ponta a ponta e cobertura) e os 1581 da `cli/`, com a cobertura dela; 128 erros postos de propósito no código da ronda, todos apanhados.
- **Não corrido:** o `inscrever` contra o site real. As falhas foram provocadas no servidor de testes, matando o Chromium ou congelando-lhe a página.
- **Publicada no beta** a 26 de dezembro de 2026: assinada e conferida pelo URL público.

## Round 545 — o agendador inscreve mesmo, e não desiste antes do fim da janela (v2.1.0-beta.545)

- **O agendador não chegava a inscrever.** Desde a ronda 252, as verificações de T-60 (`preflight`, `verificar`, `deriva`) recusavam correr porque havia um agendador a correr: ele próprio. Dava NO-GO em T-60, sempre, e o `inscrever` nunca arrancava. Os testes não o viam porque trocavam os pontos de controlo por dublês. Agora os filhos do agendador provam que o são com o `SESSAO_TOKEN`; qualquer outro processo continua recusado (regra 5).
- **Nada desiste antes do fim da janela** (D470). Uma verificação falhada, um push que não chega, o alarme de silêncio por configurar, o relógio do servidor em baixo, um arranque tardio, um salto do relógio ou três quedas seguidas do `inscrever` cancelavam a inscrição, quase sempre sem aviso. Agora diz-se, repete-se e à hora H tenta-se na mesma. Só param uma abertura um sistema sem guarda do computador, o site a recusar a palavra-passe e o fim da janela. A garantia G8 mudou de sentido: era «sem condições seguras, não inscreve».
- **Os avisos têm três cores:** VERDE; AMARELO (algo falhou, continuo, e o plano para fazeres à mão); VERMELHO (o site recusou a palavra-passe). O que falha repete-se de minuto a minuto (no browser, de 5 em 5 minutos), e só há push novo quando volta a estar bem.
- **Arrancar tarde já não é desistir:** com a hora H passada tenta-se logo, até ao fim da janela e pelo menos 5 minutos. Com tudo já inscrito, não se volta ao site. Uma abertura de há mais de 24 h não se tenta.
- **O `inscrever` relança-se até ao fim da janela** (eram 3 tentativas em 12 segundos: um site em manutenção 5 minutos antes de H bastava). Um `inscrever` preso é parado e relançado. O site a recusar a palavra-passe duas vezes pára a insistência, com aviso; se a corrigires, volta a tentar sozinho com a nova.
- **O aquecimento faz-se mesmo a 5 minutos:** só começava depois do T-2. O T-2 corre agora ao lado, só com o relógio e o computador.
- **Duas aberturas com menos de uma hora entre si** já não se anulam: a primeira acaba 3 minutos antes da segunda.
- **A verificação «Página»** pergunta se o bot entende as páginas de hoje (`src/contrato-cli.js`). A `deriva` comparava-as com páginas guardadas em novembro, e dava falha antes da abertura e em qualquer UC sem página guardada. Uma opção de reserva que deixou de existir é um aviso; só a 1.ª opção, ou todas as de um tipo de aula, contam como falha.
- **Com o arranque automático:** as verificações correm com o Node, não com o `npm`, que o launchd não encontra; o arranque guarda o atalho do Homebrew em vez da pasta da versão do Node, que uma atualização apaga (e o `sniper atualizar` troca-o num arranque já instalado); e um agendador que não consegue arrancar avisa, no máximo uma vez por hora.
- **A hora H é a de Portugal continental** (D471), seja qual for o fuso do Mac: nos Açores o bot disparava uma hora depois.
- **Um site em baixo (5xx) já não se lê como palavra-passe errada**, e a palavra-passe não se escreve numa página de erro. Um disco cheio perde linhas do registo, não a inscrição. Se o agendador morrer e o `inscrever` ficar vivo, ninguém abre uma segunda sessão até ele fechar.
- **Por dentro:** o ciclo saiu do `agendar.js` para `cicloAgendado.js`, `correrInscrever.js` e `caminhoDoNode.js`, todos na lista estrita dos tipos.
- **A ferramenta da cobertura** (`scripts/cobertura.js --escrever`) regravava por baixo os limiares da `cli/` quando corria na raiz. Corrigida, com teste; os limiares da raiz subiram para o que se mede hoje, e os ficheiros que não tinham nenhum passaram a ter.
- **Como se descobriu:** uma auditoria contra o mock, com cada falha reproduzida e depois contestada numa segunda análise. Num dos ensaios, até seis avisos de teste terão ido para o tópico público `ntfy.sh/fake`, sem nome, conta nem tópico de ninguém; nada foi ao site da universidade.
- **Corrido:** todas as etapas do `npm run check` (1909 testes na raiz mais 36 de ponta a ponta), a suite da CLI (1581) e a cobertura dela, o build do site, as 18 garantias, e 37 mutantes, todos apanhados (um repetido, porque da primeira vez não partia nada). Um dos testes de ponta a ponta põe o agendador verdadeiro a correr as verificações e o `inscrever` verdadeiros, em simulação, contra o mock.
- **Não corrido:** o agendador debaixo do launchd e contra o site real; os pontos à distância verdadeira (60, 10 e 2 minutos): o teste de ponta a ponta encurta-os.
- **Publicada no beta a 26 de dezembro de 2026**, com o site. Os três lançamentos anteriores pararam nos testes da cópia limpa, sem nada sair: ramos que só às vezes se cobriam, um tipo por acertar num teste, e uma medição da cobertura que se perdeu com os testes todos a passar.

## Round 544 — as notas da release por email, com o aspeto do sniper (v2.1.0-beta.544)

- **O email deixa de pedir que se atualize** (D469): o sniper já se atualiza sozinho. Passa a levar as notas da versão, escritas para quem o usa, em `docs/notas/<versão>.md` (o formato está no `LEIA-ME.md` da pasta).
- **Sem ficheiro de notas, não há email.** O lançador di-lo logo ao começar. Umas notas mal escritas param o lançamento antes da tag e de qualquer envio.
- **O aspeto do site:** o fundo escuro, a marca, a faixa de cor, o botão rosa. Tabelas e estilos em linha, nada de fora, e uma versão só em texto. As cores estão presas às do site por um teste.
- **O site e a paleta** chamam-lhes notas: a opção na conta («Receber por email as notas das versões novas») e a página da privacidade. Quem tinha os avisos desligados continua sem receber.
- **As notas da 544** contam também o que as últimas versões trouxeram: a caça às vagas, o ecrã do resultado, a ajuda e a segurança.
- **Corrido:** todas as etapas do `npm run check` (1875 testes na raiz mais 36 de ponta a ponta), a suite da CLI (1579) e a cobertura dela, o build do site (11 páginas conferidas), 10 mutantes, todos apanhados (um só depois de se apertar um teste), e o email visto a 760 e a 375 px no Chromium, sem deslize lateral.
- **Não corrido:** a vista nos programas de email (Gmail, Outlook, Mail).
- **Publicada no beta a 25 de dezembro de 2026**, com o site.

## Round 543 — a auditoria de segurança ao sniper e ao site (v2.1.0-beta.543)

Auditoria de segurança ao sniper e ao site (D468). Nada do que se encontrou deixava ler dados de outra pessoa nem a palavra-passe da universidade.

- **Site, a página Releases** saía sem a política de segurança do resto do site (CSP, HSTS). Agora leva os mesmos cabeçalhos.
- **Site, a inscrição antiga** (`POST /api/testers`, de antes das contas) aceitava pedidos de qualquer um: cada email inventado enchia a base de dados e mandava um email à administração. Com as contas abertas, fecha.
- **Contas com segundo fator:** apagar a conta e desligar computadores passam a pedi-lo, no Worker e numa migração nova do Supabase (`20261225120000`).
- **Limites de pedidos:** 10 por minuto por endereço para ligar um computador e por conta para os diagnósticos; os avisos à administração, um por minuto por assunto.
- **Sniper, a palavra-passe** só se escreve em `https://inforestudante.uc.pt` ou num simulador da própria máquina. Um `MOCK_BASE_URL` perdido no ambiente já não a leva a outro sítio.
- **Sniper, os teus ficheiros** (a sessão, a configuração com o tópico do ntfy, a proposta, as cópias, `outputs/`) ficam legíveis só por ti. A CLI fecha ao abrir os que versões antigas deixaram abertos.
- **Visto e sem problemas:** dependências (0 vulnerabilidades conhecidas na raiz, na CLI e no site), segredos no código, o instalador e o atualizador (sha256 e assinatura antes de extrair), a verificação das sessões, as regras de acesso da base de dados, o HTML da página Releases, o CI, e a limpeza dos diagnósticos.
- **Corrido:** todas as etapas do `npm run check` (1866 testes na raiz mais 36 de ponta a ponta), a suite da CLI (1579) e a cobertura dela, o build do site (11 páginas conferidas), 13 mutantes, todos apanhados, e um ensaio do `wrangler` sem publicar. Um teste novo fixa a contagem de ramos de `consola.js`, que oscilava. **Não corrido:** apagar uma conta verdadeira com segundo fator.
- **Publicada no beta a 25 de dezembro de 2026**, com o site e a migração no Supabase. No ar, o limite de pedidos travou 44 de 45, a inscrição antiga responde que fechou, e a página Releases sai com os cabeçalhos.

## Round 542 — a ajuda, a privacidade e os termos (só o site)

- **Centro de ajuda** (`/ajuda`; D467): primeiro o dia da abertura, passo a passo; depois, por assunto, começar, problemas comuns, o que fazer depois das inscrições, a conta e a beta. Está na navegação.
- **Privacidade e termos** (`/privacidade`, `/termos`): o que fica no computador, o que o site guarda de quem cria conta, com que serviços, durante quanto tempo, e como apagar tudo. A inscrição na beta liga para as duas. **O texto legal é um rascunho cuidado, não foi revisto por um jurista.**
- **O rodapé** ganha a coluna «Apoio», e o `sitemap.txt` as três páginas.
- **Corrido:** os testes do site (139), o build (11 páginas conferidas), e as páginas vistas a 1280 e a 375 px, sem deslize lateral.

## Round 541 — a caça às vagas e o ecrã do resultado (v2.1.0-beta.541)

- **A caça às vagas** (D465; `src/cacaAsVagas.js`, `npm run caca`, `v` no Resultado): depois da hora H, vê as tuas UCs de minuto a minuto durante 7 dias. Por omissão só avisa; com o «sim» escrito, inscreve-te nas UCs onde a lista não mostra turma nenhuma. Nunca troca uma turma que já tens: aí só avisa, e só das que preferias. Três recusas seguidas e espera que a vaga feche e reabra; dois logins recusados e pára. Com uma abertura por vir, ou com o agendador ligado, não corre.
- **O ecrã «Resultado»** (D466; `src/resultado.js`, tecla `r`): cada UC com a turma, que escolha era e o motivo do que falhou, a semana em grelha, e `g` para guardar o calendário em `outputs/horario-final.ics`. Uma simulação ou uma gravação incerta nunca aparece como aula.
- **G18** nova: a caça só te inscreve onde não tens turma, e nunca troca uma que já tens.
- **A guarda do desenvolvimento ficou mais apertada:** também trava a caça com o modo real armado.
- **O README e o site dizem a verdade sobre o Linux** (no dia, é a pessoa que arranca o sniper) e sobre a conta (serve só para a beta).
- **Corrido:** todas as etapas do `npm run check` (1851 testes na raiz mais 36 de ponta a ponta, tipos e sintaxe), a suite da CLI (1578) e a cobertura dela, tudo verde. 16 mutantes, todos apanhados. A caça foi corrida contra o simulador, nunca contra o site real.

## Round 540 — a roleta de claims no Início (só o site)

- **Saem os 60 milhões de horários** (o número depende das cadeiras e das turmas de cada curso), do topo, das funcionalidades, da nota e do README. Um teste recusa que voltem.
- **A roleta:** quatro rolos com 12 claims, a rodar em cascata como numa slot machine; em três jogadas aparecem todas (`site/src/scripts/roleta.ts`). Só roda à vista, pára com o rato em cima e no botão «Parar a roleta». Sem JavaScript ou com `prefers-reduced-motion`, as 12 ficam à vista, paradas.
- **Claims novas:** 14 dias de guarda antes da abertura, 3 dias de fim de semana, planos B, C e D, 1 notificação, 0 vezes em F5, 1 comando, 3 verificações, 0 despertadores. As que têm número no código estão presas a ele em `test/r539-claims-do-site.test.js` (6).
- **Corrido:** o check e a suite da CLI, o build do site (8 páginas conferidas), 7 mutantes, todos apanhados, e a roleta vista a rodar a 1280 e a 375 px, sem texto cortado nem deslize lateral. **Não corrido:** a versão com `prefers-reduced-motion` no browser.

## Round 539 — o site mostra do que o sniper é capaz (só o site)

- **O que interessa a quem usa:** os 200 ms entre UCs, os 0,7 s até estar pronto e os testes corridos em desenvolvimento saíram do Início; no lugar deles está o que a pessoa ganha.
- **Os quatro números:** 4 perguntas para desenhar o semestre, 60 milhões de horários possíveis*, menos de 2 s para três UCs prontas a gravar*, 0 cliques à hora H.
- **As funcionalidades passam de seis a nove:** entram a escolha dos professores, o vigia que avisa de uma vaga melhor, o horário à volta do trabalho e da agenda, e o aviso quando a universidade publica as datas ou as turmas.
- **O asterisco:** uma nota discreta diz que foi medido em teste e em que condições (5 UCs com TP e PL, 6 turmas de cada; o tempo, num simulador do site). Os números com asterisco estão presos à fonte por `test/r539-claims-do-site.test.js` (4): se a medição mudar, o teste falha.
- **README:** no mesmo tom, sem os 200 ms, os 0,7 s nem a contagem dos testes; o `test/r495-readme.test.js` acompanha.
- **Corrido:** check 1823 + 36, CLI 1567, build do site (8 páginas conferidas), Início visto a 1280 e a 375 px, sem deslize lateral. 10 mutantes, todos apanhados.

## Round 538 — o sniper atualiza-se sozinho, e o painel de administração diz o que falta (v2.1.0-beta.538)

- **O sniper atualiza-se sozinho (D464):** ao abrir, vê se há uma versão nova no teu canal, instala-a, traz a conta e a configuração, e abre já nela. É o mesmo caminho do `sniper atualizar`, com as mesmas recusas: nunca perto da hora H nem com a conta em uso.
- **Nunca impede de abrir:** sem rede espera 1,5 s no máximo; se a instalação falhar, for recusada ou carregares em Ctrl+C, abre a versão que já tens, e só volta a tentar essa versão uma hora depois. Com o ecrã aberto muito tempo, volta a ver de hora a hora e di-lo no rodapé.
- **Para decidires tu:** `SNIPER_SEM_ATUALIZAR_SOZINHO=1` deixa só o aviso; `SNIPER_SEM_VERIFICAR_VERSAO=1` nem pergunta.
- **`sniper atualizar`:** um Ctrl+C a meio já não deixa uma pasta a meio, e uma esquecida há mais de uma hora já não impede a atualização.
- **Site, o painel de administração:** diz o que falta para abrir (entrar, a conta não ser de administração, o código, ou o segundo fator por ativar) em vez do mesmo texto para tudo, e pede uma sessão fresca antes de recusar.
- **Site, o segundo fator:** deixado a meio, impedia de o voltar a ativar; agora recomeça-se.
- **Testes:** `cli/test/r538-atualizar-sozinho.test.js` (8) e `test/r538-painel-e-atualizar.test.js` (4). 18 mutantes, todos apanhados. Num terminal verdadeiro, com uma release falsa num servidor local: atualiza e abre a nova com os dados; com Ctrl+C, com uma falha do npm e desligado, abre a atual sem lixo. Check 1820 + 36, CLI 1567, cobertura da CLI 60 ficheiros.
- **Não corrido:** o painel com uma sessão de administração verdadeira.
- **Publicada no beta a 22 de dezembro de 2026**, com o site. A conta de administração recebeu o papel `admin` no Supabase.

## Round 537 — passar de versão não perde a conta nem a configuração (v2.1.0-beta.537)

- **Corrigido, a configuração e as credenciais que se perdiam ao atualizar:** quem passava de versão com o comando de instalar (`curl … | bash`), em vez do `sniper atualizar`, ficava com a versão nova numa pasta vazia, e daí em diante o `sniper atualizar` só copiava o vazio. Os dados nunca se apagaram: ficavam na pasta da versão anterior.
- **Agora os dois caminhos trazem tudo:** a conta, a sessão, a configuração, a proposta, o estado, os perfis e as agendas (`scripts/dados-do-dono.js`, chamado pelo `instalar-comando.js` da versão nova, por isso vale também para quem atualiza a partir de uma versão antiga). Vêm da versão que o comando «sniper» abre; se essa não tiver dados, da mais recente que os tenha. Nunca escreve por cima, nunca mistura duas versões, não mexe na antiga, e diz de onde os trouxe. Se falhar, diz onde estão.
- **O instalador avisa** se a automação do Mac ainda arranca a versão antiga.
- **O `sniper atualizar` já não sugere apagar** uma versão antiga com os teus dados enquanto a nova não os tiver.
- **Testes:** `test/r537-dados-do-dono.test.js` (10, com o instalador a correr a sério contra uma release falsa) e um no R497. O caso que o mostrou (534 sem dados ao lado de uma 530 com eles, atualizada pelo código publicado da 534) reproduzido numa casa temporária: os dados vieram. 15 mutantes, todos apanhados (um só depois de reforçar o teste). Check 1816 + 36, CLI 1559.
- **Não corrido:** numa instalação verdadeira.
- **Publicada no beta a 22 de dezembro de 2026**.

## Round 536 — uma turma de cada tipo, em todo o lado (v2.1.0-beta.536)

- **Corrigido, a mesma família da R535:** o `lerConfig` junta em `opcoes` as turmas de todos os tipos de uma UC (`perfis`: TP + PL), e três sítios liam essa lista como se bastasse uma turma.
  - O aviso «faz à mão» (o push de quando o bot não consegue, ou de T-60 vermelho) dizia `TP1 › TP2 › PL9`; agora diz `TP: TP1 › TP2; PL: PL9`.
  - O `npm run otimizar` sugeria uma só turma por UC; agora sugere uma de cada tipo, e compara a TP com a PL da mesma UC. Também deixa de contar como sobreposição a turma já inscrita que a escolha ia substituir.
  - O `npm run ensaio` falhava nas UCs por tipos; agora ensaia a 1.ª opção de cada tipo e valida o config como os outros comandos. Com `MOCK_BASE_URL` já não abre o site verdadeiro.
- **Teste instável:** o da janela da hora H no ecrã das turmas esperava um tempo fixo e falhava com a máquina carregada; agora espera pelo que tem de aparecer.
- **Site:** o `css-what` (dependência da construção do site, pelo `astro`) tinha 3 avisos de gravidade moderada; fixado na versão corrigida (`overrides`). O site construído fica igual, ficheiro a ficheiro, por isso não precisa de ser publicado.
- **Testes:** `test/r536-tipos-de-aula.test.js` (6; um corre os dois comandos contra o mock, com browser). 6 mutantes, todos apanhados (um só depois de um teste novo). Check 1805 + 36, CLI 1559.
- **Não corrido:** contra a conta verdadeira.
- **Publicada no beta a 22 de dezembro de 2026** (leva também a R535).

## Round 535 — o ensaio geral, e o `verificar` com TP + PL (v2.1.0-beta.535)

- **Corrigido (bloqueava a hora H):** o `npm run verificar` lia o `config.json` à mão e rebentava com uma UC por tipos de aula (`perfis`: TP + PL), que é a forma que o iA escreve. É uma das três verificações de T-60, T-10 e T-2, por isso a inscrição ficava bloqueada. Agora usa o `lerConfig` e trata cada tipo como um grupo, com a sua 1.ª opção; a TP também se compara com a PL da mesma UC.
- **Feito (D463):** `npm run ensaio-geral`, também na paleta. Entra na conta uma vez, lê a lista e cada UC (só leitura) e diz «PRONTO» ou o que falta e como se resolve: config, credenciais, computador, relógio, alertas, turmas do config, hora de abertura (a do site contra a do config, UC a UC), sobreposições entre todas as opções, vagas e o que o iA escolhia hoje. Sem leitura completa nada do que depende dela fica verde. Não toca no `config.json` nem na proposta; guarda só as medidas da prontidão. Recusa com o agendador ligado.
- **Testes:** `test/r535-ensaio-geral.test.js` (23) e `test/r535-verificar-com-perfis.test.js` (3). 18 mutantes: 17 apanhados (o das inscrições fechadas só depois de reforçar o teste) e um equivalente. Os dois comandos corridos contra o mock, com browser. Check 1799 + 36, CLI 1559, cobertura da CLI cumprida (59 ficheiros).
- **Não corrido:** o ensaio geral contra a conta verdadeira (G-15, G-16 e G-20).

## Round 534 — os avisos por email de versões novas (v2.1.0-beta.534)

- **Feito (D462):** o `npm run lancar` avisa por email, no fim, depois de os ficheiros servidos conferirem, as contas aprovadas com os avisos ligados (no beta, só as do canal beta; as nightlies não avisam). Um email por pessoa, pelo Resend, de `avisos@mail.rodrigonascimento.dev`: a versão, o que mudou, o `sniper atualizar`, as Releases e como desligar os avisos (com `List-Unsubscribe`). Os destinatários leem-se pela API de gestão do Supabase (a chave do `npx supabase login`); a chave do Resend vem do porta-chaves (`sniper-resend`) ou de `SNIPER_RESEND_API_KEY`. Uma chave de idempotência por pessoa e versão: um reenvio não repete. Uma falha nos avisos não desfaz a release, e o registo diz como reenviar: `npm run avisar-versao -- --canal beta --versao X` (`--ensaio` só conta). `--sem-avisos` lança sem avisar. O registo diz quantos, nunca quem. O comando novo entra na paleta, no grupo Desenvolvimento, com confirmação.
- **Testes:** check 1773 + 36, CLI 1559, cobertura da CLI cumprida (59 ficheiros). `test/r533-avisos-versao.test.js` (10) e três no `r492-lancar-r2` (avisa no fim e só com a release no ar; uma falha nos avisos não a estraga; uma release falhada não avisa). 11 mutantes, todos apanhados (o do intervalo entre emails só depois de um teste novo).
- **Publicada no beta a 21 de dezembro de 2026**, com o primeiro envio verdadeiro de avisos, todos entregues. Antes, corrido o ensaio contra o Supabase verdadeiro (`--ensaio`, nada enviado).

## Round 533 — o site sem scroll lateral e um texto mais forte (só o site)

- **Feito:** nenhuma página desliza para o lado. Os blocos de código passam a quebrar a linha (o comando de verificação da Segurança media 2466 px); o menu do telemóvel passa a duas linhas em vez de deslizar; a demonstração do Início cabe no ecrã; os brilhos de fundo deixaram de ser mais largos do que o ecrã (140vw, 130vw e −50vw), o que o Safari do iPhone podia deixar deslizar; o topo muda para o arranjo do telemóvel a 50rem (a 768 px o «Criar conta» passava 1 px); o email longo do guia quebra a 320 px.
- **Texto:** sem as salvaguardas que quebravam o tom («no ensaio» nos números, a pergunta «é da Universidade de Coimbra?» e a do Windows, que o rodapé e a página Instalar já dizem, e «não prova que o código não tem erros» na Segurança). Números novos: «3 000+ testes automáticos, a passar antes de cada versão» (`TESTES` em `site/src/dados.ts`, um piso: eram 3355 na R532) e a pergunta «Quão rápido é?». Corrigido o que ficara falso desde a R531: «Não há conta no sniper», no Início e na Segurança.
- **Testes:** 150 medidas (10 páginas, 15 larguras de 320 a 1920 px) sem nada a passar a margem, mesmo com o `overflow-x: clip` desligado; o build confere as 8 páginas; os testes da raiz que leem o site, 33. Visto no browser, no telemóvel e no computador.
- **Não corrido:** o check completo (mudança só de CSS e texto); o site num iPhone verdadeiro.

## Round 532 — a paleta corre os comandos (v2.1.0-beta.532)

- **Feito (D461):** a paleta (`:`) corre os comandos, todos os do `package.json` menos o `cli` e o `postinstall`, dentro do sniper. Enter corre o escolhido: o sniper sai do ecrã, dá o terminal ao comando e volta à paleta com uma tecla. Quatro grupos, com o de Desenvolvimento só na cópia do git. Argumentos depois do nome (`limpar --confirmar`). O `agendar`, o `inscrever-agora` e o `lancar` pedem um segundo Enter, com o aviso; as setas desistem. Depois do `atualizar`, o Enter abre a versão nova. `cli/src/paleta.js`, `ecra-paleta.js`, `app.js`, `entrada.js`, o novo `correr-no-terminal.js` e `scripts/atualizar.js` (`dizerAPastaNova`).
- **Registado:** D462, os avisos por email de versões novas (decisão 1 da R531), para uma ronda à parte.
- **Testes:** check 1760 + 36, CLI 1551 → 1559, cobertura da CLI cumprida (59 ficheiros; limiares regravados, só sobem). `cli/test/r532-paleta-corre.test.js` (11) e os da paleta antiga reescritos para a regra nova (`paleta`, `ecra-detalhes-paleta`, `u6i-paleta-largo`, `r497`, `r515`). 15 mutantes, todos apanhados. Ensaio no sniper verdadeiro, num pseudo-terminal e em simulação: `:` › `estado` › Enter corre o comando e volta à paleta; `inscrever-agora` › Enter mostra o aviso e a seta desiste sem correr nada. O ensaio apanhou um erro que os testes não viam (o Node saía à espera da tecla, porque o Ink solta o stdin ao sair); corrigido e com teste.
- **Não corrido:** o `atualizar` de ponta a ponta numa instalação (na cópia do git ele recusa-se); no Terminal.app, à vista (G-24).

## Round 531 — contas completas e o painel da conta (só o site)

- **Contas para todos** (D456), com nome e painel:
  - qualquer pessoa cria conta com o nome e o email, na página Beta («Criar conta»);
  - pedir o acesso à beta é uma escolha, marcada por omissão; quem não o pede fica «sem pedido» e pede-o mais tarde, dentro da conta;
  - a administração é avisada de cada pedido, feito ao criar a conta ou dentro dela.
- **O perfil** (D457). Na conta, a pessoa muda:
  - o nome, o sistema e se quer avisos por email de versões novas (pela função `atualizar_o_meu_perfil`, que nunca mexe no estado nem nos canais);
  - o email: o código vai para o email novo, e o antigo recebe um aviso da mudança.
- **Os computadores ficam presos à conta** (D458): a D1 guarda o id da conta em cada ligação (`site/migracoes/0003_contas.sql`), para a mudança de email não os perder. Os de antes passam para a conta da primeira vez que ela os lista.
- **«A minha conta» no topo** (D459): com sessão, «Entrar» e «Criar conta» dão lugar a «A minha conta», com as iniciais do nome num círculo. O topo lê só a sessão guardada no browser, sem carregar o Supabase em todas as páginas.
- **O painel da conta** (D460):
  - uma barra lateral com Visão geral, Perfil, Computadores, Relatos e Segurança, cada uma no seu endereço (`/conta#perfil`); no telemóvel, separadores;
  - a Visão geral tem o acesso, a versão mais recente, o número de computadores e de relatos, e o comando de instalar;
  - a conta de administração tem um botão próprio, que abre o `/dev`;
  - o `/dev` mostra o nome e o estado novo de cada conta, e revoga também os computadores presos à conta.
- Mudaram também:
  - a migração `supabase/migrations/20261221100000_contas_completas.sql`;
  - os modelos `mudar-email.html` e `email-mudado.html`, aplicados com `npm run supabase-auth -- --aplicar`;
  - os ajudantes dos testes do Worker, que passaram para `test/ajudas/worker-contas.js`.

## Round 530 — o acesso às betas sem chaves: cada computador liga-se à conta (v2.1.0-beta.530)

- **Sem chaves para copiar** (D451). Cada computador liga-se à conta do tester com um código:
  - o instalador do beta (`curl -fsSL https://rodrigonascimento.dev/beta/instalar.sh | bash`, sem opções) e o novo `sniper entrar` mostram um código de 8 letras e abrem `/ligar`;
  - a pessoa entra na conta e confirma o código;
  - o computador recebe uma ligação só dele, guardada nele e nunca mostrada.
- **Os teus computadores** (D451). A conta lista os computadores ligados, com a data da ligação e da última atualização, e desliga cada um. Revogar um tester no painel `/dev` ou apagar a conta desliga-os todos.
- **Onde vive o quê** (D452). O Supabase decide quem está aprovado e em que canais, e é lido com a sessão da pessoa quando confirma o código. A D1 guarda só as ligações, pelo sha256 (`site/migracoes/0002_ligacoes.sql`). O Worker não precisa de nenhum segredo do Supabase.
- **As chaves antigas** (D453). O próximo `sniper atualizar` troca a chave pela ligação desse computador, e a chave deixa de valer. Durante a transição, as chaves ainda abrem os zips e o `--chave` do instalador ainda funciona.
- **Aprovar só no `/dev`** (D454):
  - o `npm run testers -- aprovar` e o rascunho de email que abria no Mac saíram;
  - o `/dev` dá, depois de aprovar, um link para o email de boas-vindas;
  - o `npm run testers` lista os computadores ligados, e `revogar` e `apagar` desligam-nos;
  - o aviso de inscrição aponta para o `/dev`.
- **Regra nova** (D455). Uma ronda que só mexe no site ou na documentação não muda a versão nem se publica: a secção dela no CHANGELOG acaba em `(só o site)` (`test/r479-versao-beta.test.js`).
- Também mudaram:
  - o lançador publica o `beta/instalar.sh` com o canal beta por omissão;
  - o portal deixou de gerar chaves (`POST /api/conta/chave` saiu);
  - o guia, a página Beta, o Início, a Segurança, o README e a documentação explicam a ligação.

## Round 529 — o visual do Início nas outras páginas (v2.1.0-beta.529)

- **As outras páginas com o visual do Início** (D450). Vale para Instalar, Segurança, Releases, Beta, o guia, Conta, Painel e 404:
  - a luz da marca e a grelha atrás do título, e o título com o gradiente;
  - uma marca de cor por cima de cada secção;
  - os formulários, as caixas da conta e as versões na superfície dos cartões do mosaico;
  - os passos numerados em cartões;
  - o comando e a impressão digital com a borda em gradiente.
- Só mudou o CSS; o conteúdo das páginas fica igual.

## Round 528 — o Início chama mais a atenção (v2.1.0-beta.528)

- **Mais impacto no Início** (D449):
  - a abertura tem uma luz forte da marca e do iA por trás do título e uma grelha fina que se desvanece;
  - a segunda metade do título leva o gradiente da marca;
  - o terminal tem uma borda com um arco de luz a dar a volta devagar e um brilho por baixo;
  - as funcionalidades são um mosaico, e três cartões largos têm ilustrações: o relógio do servidor ao milissegundo, o plano B a passar da turma esgotada à seguinte, e a notificação do resultado no telemóvel;
  - os números ganham um gradiente, e a faixa final uma luz e uma grelha;
  - o que se mexe pára com o movimento reduzido.

## Round 527 — o site com o visual SaaS clássico, só escuro (v2.1.0-beta.527)

- **O site novo** (D447), só com o modo escuro:
  - letra Inter no texto; a JetBrains Mono fica no terminal, nos comandos e no nome «sniper»;
  - fundo neutro e cartões com uma borda fina; o rosa da marca só nos botões e nos destaques; saem as luzes animadas e o título com gradiente;
  - o topo tem as páginas ao meio e, à direita, «Entrar» e o botão «Inscrever-me»;
  - o Início, por ordem: abertura centrada com os dois botões e o terminal numa janela, os números, as funcionalidades em cartões, os ecrãs da CLI, «Como funciona» em três passos, perguntas frequentes e uma faixa final;
  - o rodapé tem colunas;
  - as outras páginas herdam o visual sem mudar o conteúdo.
- **Os testes deixam de abrir o Mail** (D448): dois testes do `npm run testers` aprovavam um tester sem trocar a função que abre o rascunho do email, e cada `npm run check` abria rascunhos no Mail de quem os corria. Dentro de um teste, a função verdadeira agora recusa.

## Round 526 — o grande lançamento: o iA e o sniper ganham dez capacidades novas (v2.1.0-beta.526)

- **O vigia avisa quando o site publica** (D437, item 5): quando saem as datas das inscrições, as turmas ou os horários do semestre a preparar, chega um aviso a dizer para correr o iA outra vez. Funciona mesmo sem UCs no `config.json`.
- **Docentes** (D438, item 1): no ecrã da proposta, a tecla `p` abre a lista dos docentes das tuas UCs. Marcas quem preferes e quem queres evitar, e o iA volta a propor (`--docentes`).
- **A grelha da semana** (D439, item 3): a tecla `g` mostra o horário proposto com os dias em colunas e as horas em linhas. As turmas em que já estás inscrito vão marcadas com `*`.
- **Cenários lado a lado** (D440, item 2): o iA tenta outros compromissos (manhãs livres, tardes livres, mais vagas, menos buracos) e a tecla `c` mostra os que mudam alguma turma, com o que muda em cada um. O Enter volta a propor com o escolhido (`--cenario`). Nada se grava sem o teu «sim».
- **Prontidão no fim do iA** (D441, item 8): depois do «sim», a tecla `r` mostra os semáforos do dia D (relógio, computador, sessão e medidas), com o que fazer em cada um que não esteja verde. Não faz login nem abre o browser.
- **Ensaio com as tuas UCs** (D442, item 7): o iA guarda as tuas UCs e turmas num universo do mock (`retratos/universo-do-ia.json`, fora do git, sem nomes de docentes). O `sniper ensaio` corre o bot contra elas, com o teu `config.json` e falhas de rede injetadas, sempre em simulação.
- **Calendário do horário proposto** (D443, item 11): o iA escreve `outputs/horario-do-ia.ics`, com todas as aulas e as salas, para juntares ao teu calendário.
- **Vaga numa turma melhor** (D444, item 6): quando já tens turma num tipo, o vigia avisa se abrir vaga numa turma que preferias à tua e cala as vagas nas turmas piores. Trocar continua a ser contigo.
- **Disparo calibrado** (D445, item 9): o agendador usa, de todas as medidas do relógio do site, a de menor incerteza. As rondas antes da hora H começam mais cedo quando o relógio é incerto (entre 3 e 10 s). O caminho da gravação não muda.
- **Relatos e painel de administração** (D446, item 12): no portal `/conta`, os testers relatam problemas, com rascunhos, e a administração recebe um email por cada relato enviado. O `/dev` é só da administração, com o segundo fator: aprova e revoga testers, lê os relatos e lista os diagnósticos. **Ainda não está publicado:** falta aplicar a migração `supabase/migrations/20261218010000_relatos.sql` e publicar o site.

## Round 525 — o iA percebe a situação e decide melhor (v2.1.0-beta.525)

- **A situação do semestre** (D434, `src/situacao.js`): o iA classifica cada UC pela data de hoje, em hora de Lisboa, com o semestre e as datas das inscrições que a lista do site já dava: inscrições fechadas, abertas, por abrir ou com as datas por anunciar. A proposta começa por um resumo por semestre (as datas, quantas UCs já têm turma, quantas ainda não têm turmas publicadas). As UCs de inscrições fechadas saem da proposta e do `config.json` (as turmas que lá tens continuam a ocupar o horário). A hora H vem só das UCs por abrir: antes, nas páginas reais, o iA propunha a abertura do 1.º semestre, já passada. Com as inscrições abertas agora, a proposta diz que não há hora H à espera. A lista de UCs mostra o semestre e a fase de cada uma e começa com as do semestre a preparar marcadas.
- **As vagas** (D435): entre turmas igualmente boas para as tuas preferências fica a com mais vagas, e o plano B empatado vem pela mesma ordem; uma escolha com 5 vagas ou menos avisa. As preferências continuam a mandar.
- **Perguntas novas** (D436): o passo das preferências pergunta também se queres evitar mudar de edifício entre aulas seguidas e um máximo de horas por dia (6 ou 8). Ambas começam desligadas; sem elas na linha de comandos, o `config.json` fica como está.

## Round 524 — o iA respeita as turmas em que já estás inscrito (v2.1.0-beta.524)

- O iA não tinha em conta as turmas em que já estavas inscrito. A página de cada UC já dizia que turmas tinham a caixa «inscrever» marcada (`estado: 'escolhida'`), mas a proposta tratava-as como livres. Agora, num tipo de aula (T, TP, PL) com uma turma já inscrita, essa turma é a única opção: fica na proposta sem alternativas, com o motivo «já estás inscrito nesta turma: fica como está», é a única no `config.json`, e as suas aulas contam como ocupadas ao escolher as turmas das outras UCs (`src/proposta.js`, D433). Testado contra as fixtures reais (cinco UCs do 1.º semestre com turmas inscritas) e num caso sintético em que a turma inscrita tira a melhor turma de outra UC.

## Round 523 — o login recusado diz-se em português (v2.1.0-beta.523)

- O diagnóstico da 522 mostrou o erro do iA: `page.waitForURL: Timeout 30000ms exceeded`. O bot preencheu e carregou em «Entrar», e o site ficou na página de login: recusou o login. Agora, quando ao fim de 30 s o bot continua na página de login, o erro diz que o site não aceitou o login, manda confirmar o utilizador e a palavra-passe nas Configurações e fala do captcha que o site pode pedir (`src/login.js`). Outros erros (a rede, o browser) passam tal e qual.

## Round 522 — os erros da CLI chegam ao diagnóstico (v2.1.0-beta.522)

- **Registo de erros:** quando o iA, o ensaio ou as configurações acabam mal (código diferente de 0, sinal ou processo que não arranca), a CLI escreve no `cli.log` da pasta da instalação a hora, o script, como acabou e as últimas 80 linhas que ele escreveu (`cli/src/registo-erros.js`). O registo fica na máquina, não passa de 200 KB (fica o fim) e um erro a escrevê-lo nunca deita a CLI abaixo.
- **Diagnóstico:** o `sniper enviar-diagnostico` passa a levar o `cli.log`, limpo como os outros registos (sem o nome, o número, os emails e os caminhos da casa) e mostrado antes do «sim». O primeiro diagnóstico de um tester (R521) chegou vazio porque o erro do iA só aparecia no ecrã.
- **Aviso:** cada diagnóstico recebido manda um email à administração com o código, o tester, a versão, o canal, o nome dos registos e o comando que o descarrega (`npx wrangler r2 object get sniper-diagnosticos/<código>.json --remote --pipe`). O conteúdo dos registos não vai no email.

## Round 521 — contas dos beta testers no Supabase (v2.1.0-beta.521)

- **Contas:** os testers passam a ter conta no site, num projeto Supabase novo («sniper», Irlanda). A inscrição em `/testers` cria a conta: o email confirma-se com um código de 6 algarismos e a pessoa cria logo uma passkey. A página `/conta` (no menu, «Conta») mostra o acesso, os canais e o botão que gera a chave de download com o comando de instalação, e gere a segurança: passkeys, segundo fator (TOTP), palavra-passe (só com o segundo fator), terminar a sessão em todos os dispositivos e apagar a conta.
- **Base de dados** (`supabase/migrations`): a tabela dos perfis com regras por utilizador. Cada pessoa lê só o seu perfil e não o muda; só a administração (papel `admin` na `app_metadata` e sessão com o segundo fator) aprova e muda os canais. Uma conta não se cria sem o consentimento da nota de privacidade. Testado contra a base de dados verdadeira, a fingir cada papel, numa transação desfeita no fim.
- **Worker** (`site/contas.mjs`): confere a sessão do Supabase pela assinatura (JWKS, ES256), a validade, o emissor e a audiência. `POST /api/conta/chave` gera a chave só para perfis aprovados, guarda na D1 só o sha256 dela e recusa quem entrou com palavra-passe sem o segundo fator. `DELETE /api/conta` revoga a chave e apaga a conta. `POST /api/conta/inscrita` avisa a administração de cada conta nova.
- **Emails:** os códigos saem pelo Resend (`login@mail.rodrigonascimento.dev`), com modelos com o aspeto do sniper (`supabase/templates`). `npm run supabase-auth` confere a configuração da entrada no Supabase e, com `--aplicar`, aplica os modelos e a palavra-passe mínima (12).
- **Correção:** um 404 em `/a/` saía com o cabeçalho de cache imutável dos ficheiros que existem, e a Cloudflare guardava-o; a biblioteca do Supabase ficou assim indisponível logo a seguir à publicação. O Worker devolve agora esses 404 com `no-store`.
- **Correção:** a verificação do build que garante que os scripts só pedem a este site nunca via os endereços (lia um grupo que a expressão não tinha). Agora vê-os, e deixa passar só o projeto Supabase de `src/dados.ts`, que tem de coincidir com a CSP e com o Worker.
- **Teste:** o teste R497 da CLI lia o `~/.config/sniper/acesso.json` de quem o corre; passa a usar uma pasta temporária.
- **Dependência:** `@supabase/supabase-js` 2.120.0, fixa, só no site.

## Round 520 — a inscrição dos testers volta a enviar (v2.1.0-beta.520)

- **Correção:** a CSP do site (`site/public/_headers`) tinha `form-action 'none'`, por isso o browser recusava, sem dizer nada, enviar o formulário de inscrição dos beta testers. Passa a `form-action 'self'`: os formulários só podem ir para a própria origem.
- **Teste:** um teste novo confere que cada formulário do site vai para a própria origem e que a CSP o deixa enviar.
- **Porque escapou:** os ensaios das rondas 514 e 519 usaram o `curl`, que não aplica a CSP. A verificação passou a fazer-se no browser.

## Round 519 — aviso por email de cada inscrição (v2.1.0-beta.519)

- **Aviso (D429):** cada inscrição nova de beta tester manda um email à administração. Leva o email inscrito, o sistema e o comando `npm run testers -- aprovar <email>`.
- **Como sai:**
  - pela ligação `send_email` `AVISO` do Worker, só do remetente `avisos@rodrigonascimento.dev`;
  - o destino é o segredo `AVISO_PARA`, o endereço verificado do Email Routing, que não vai para o repositório.
- **Falhas:** o aviso corre depois da resposta. Se falhar, a inscrição fica feita na mesma. Uma inscrição repetida ou de um robô não avisa.
- **Ensaio:** uma inscrição de teste no site publicado passou sem erro no envio, e foi apagada a seguir.

## Round 518 — listas, separadores e o onboarding dos testers (v2.1.0-beta.518)

- **Listas (D428):** o marcador das listas passa de seta a um ponto pequeno, e os passos numerados passam a números simples, sem círculos nem linha.
- **Separadores:**
  - o Instalar trata só de instalar e atualizar, e aponta para a página Beta;
  - o Releases é só o histórico;
  - o Beta tem a inscrição, «Beta ou nightly» e a nota de privacidade, já sem as nightlies lá dentro.
- **Onboarding:**
  - novo guia `/testers/guia`: instalar com a chave, atualizar, enviar um diagnóstico, a chave e sair da beta;
  - o `npm run testers -- aprovar` dá o email de boas-vindas inteiro (com o comando certo para beta ou nightly) e abre-o como rascunho no Mac;
  - a página de inscrição recebida diz de onde vem o email e aponta para o guia, e a página Instalar sem stable também.

## Round 517 — sem stable não há instalação pública (v2.1.0-beta.517)

- **Worker (D427):** a raiz só distribui versões stable. Sem uma, o `/latest.json` e as `/NOTAS.md` dão 404, o `/instalar.sh` diz que ainda não há versão stable, aponta para a inscrição dos testers e sai com erro, e os zips beta da raiz não saem. Os canais `beta/` e `nightly/` não mudam.
- **Site:** o componente `Instalacao.astro` traz as duas versões (o comando e a inscrição dos beta testers), e o Worker deixa a que vale nas páginas Início, Instalar e `testers/obrigado`. Quando sair a primeira stable, o comando volta sozinho. O build confere que estas páginas passam pelo Worker. Na página Releases nenhuma beta é «pública», e só o cartão mais recente de cada secção diz onde se instala.
- **Lançador:** `--canal stable` recusa uma beta e `--canal beta` recusa uma stable, antes de tocar no git.
- **Atualizar:** no canal público, sem stable, o `sniper atualizar` explica que as betas são só para os testers.
- **Documentação:** o README, a referência e o guia de outro computador dão o comando dos testers e guardam o público para a primeira stable.

## Round 516 — a página Releases escrita pelas próprias releases (v2.1.0-beta.516)

- **Histórico das releases (D426):** o `src/historico-releases.js` lê as rondas do CHANGELOG, escolhe as de cada release (desde a anterior), monta as notas e valida o `releases.json` e o `nightly/releases.json` (as últimas 14 nightlies).
- **Lançador:** o `npm run lancar` junta a entrada da release ao `releases.json` e envia as notas (`notas/sniper-v<versão>.md`), depois do `latest.json`, e confere-as. As `NOTAS.md` do canal trazem todas as rondas desde a release anterior. Deixa de exigir a entrada na página Versões e deixa de aceitar `--canal nightly`.
- **Nightlies:** o `publicar-nightly.js` junta cada nightly ao `nightly/releases.json`, com os commits desde a anterior; o Worker só o aceita se for um histórico válido.
- **Página Releases:** o Worker desenha `/releases` em cada pedido (`site/releases-html.mjs`). Cada cartão tem a versão, a data, onde está (pública ou só testers), as rondas, as notas completas, o tamanho e o sha256. Tudo o que vem do R2 é escapado. A secção Stable diz que ainda não há stable: as 491 a 509 são betas públicas. O `dados.ts` perde o `VERSOES` e o `VERSOES_BETA`, e o build confere os marcadores da casca.
- **Reconstrução:** o `scripts/reconstruir-historico.js` refez o histórico das releases já publicadas (491, 492, 493, 496, 497, 509 e a beta 515) a partir das tags, dos zips publicados e do CHANGELOG. Não houve 495 no R2.

## Round 515 — as nightlies e o envio de diagnósticos (v2.1.0-beta.515)

- **Nightlies (D424):** `.github/workflows/nightly.yml` corre às 03:17 UTC (e à mão) e, se o main tem um commit novo, corre os testes e publica com `scripts/publicar-nightly.js`. A versão é `<APP_VERSION>.nightly.<AAAAMMDDhhmm>` (`src/releases.js` compara-a: depois da beta da ronda, antes da seguinte). O zip é o que o git segue, com o `version.mjs` da nightly, assinado com uma chave Ed25519 só das nightlies (segredo do GitHub; a pública é a `CHAVE_NIGHTLY` do `instalar.sh`). O instalador e o `sniper atualizar` usam essa chave no canal nightly e só nele.
- **Publicação no Worker:** `PUT /api/nightly/<ficheiro>` com uma chave de publicação de que o Worker só tem o sha256. Só escreve em `nightly/`, só nomes de nightly (nunca o instalador), nunca por cima de um ficheiro com versão, e o `latest.json` só depois do zip, do `.sha256` e do `.sig`.
- **`node scripts/configurar-nightly.js`:** gera as chaves e grava os segredos (a privada vai pelo stdin do `gh`, nunca toca no disco). Já corrido: os segredos estão no GitHub e no Worker.
- **Diagnósticos (D422, D425):** `sniper enviar-diagnostico` junta a versão, o sistema e o fim dos registos, tira o nome, o número, os emails, os caminhos da casa e os segredos dos URLs, mostra tudo e só envia com «sim». O Worker (`POST /api/diagnostico`, só com chave de tester) guarda no bucket privado `sniper-diagnosticos` (criado, com a regra que apaga ao fim de 30 dias) e devolve um código; a administração trá-lo com `npm run testers -- diagnostico <código>`.
- Páginas Beta, Instalar e Segurança e `docs/DISTRIBUICAO-R2.md` atualizadas.
- Testes novos: `r515-versoes-nightly`, `r515-worker` (9), `r515-publicar-nightly` (6, com o worker.mjs verdadeiro como site), `r515-configurar-nightly`, `r515-enviar-diagnostico` (6), na CLI `r515-enviar-diagnostico`, e mais nos do instalador, do atualizar e dos testers. Mutantes vistos a falhar: escrever o instalador, saltar a assinatura, publicar sem commit novo, gravar o instalador antes dos segredos, não tirar os emails, enviar sem «sim», deixar a query nos URLs.

## Round 514 — os canais stable, beta e nightly e a inscrição dos beta testers (v2.1.0-beta.514)

- **Canais (D419):** o stable continua na raiz e público; o beta e o nightly vivem em `beta/` e `nightly/` no R2. O `latest.json`, o `instalar.sh` e as notas de cada canal são públicos; os zips só saem com a chave de um tester aprovado para esse canal (401/403, sem cache). O `site/worker.mjs` procura a chave na D1 pelo sha256, nunca em claro; a contagem ganha o canal e nunca leva a chave nem o email.
- **Inscrição (D420):** página `/testers` (email, sistema, consentimento, nota de privacidade) e `POST /api/testers`, que guarda o pedido como pendente na D1 `sniper-testers` (criada e com a migração aplicada). Campo-armadilha contra robôs; um email repetido não duplica.
- **`npm run testers`** (só da administração): `listar`, `aprovar <email> [--nightly]` (gera a chave, guarda só o sha256, mostra o comando para mandar ao tester), `revogar`, `apagar`.
- **Instalador:** `bash -s -- --chave <chave> [--canal nightly]`; a chave vai num cabeçalho lido de um ficheiro, nunca na linha de comandos nem na saída, e fica em `~/.config/sniper/acesso.json` (600). Sem argumentos, tudo igual.
- **`sniper atualizar`** segue o canal e a chave desse ficheiro e diz quando a chave deixou de valer; **o aviso de versão nova** lê só o canal. **`npm run lancar`** exige `--canal stable|beta|nightly` e, nos fechados, confere os zips lendo o R2.
- Testes novos: `r514-canais` (13), `r514-testers` (7), `r514-instalar-canal` (6), `r514-atualizar-canal` (4), `r514-versao-nova-canal` (2) e 4 no `r492`; mutantes (a verificação do canal no Worker, o cabeçalho da chave no instalador) deixaram-nos vermelhos.
- **Site publicado** com o contacto `rodrigo@rodrigonascimento.dev` na nota de privacidade e conferido no ar (401 sem chave, 403 com uma falsa, 400 num email inválido, a armadilha não grava nada).

## Round 513 — o endereço oficial das páginas do site (v2.1.0-beta.513)

- **O `canonical` e o `og:url` apontavam para os ficheiros do build** (`…/index.html`, `…/instalar.html`), que o Worker redireciona (307) para `/` e `/instalar`; o `sitemap.txt` já usava os endereços certos. O `Base.astro` tira o `.html` (e o `index`); a página 404 deixa de ter endereço oficial.
- **`site/scripts/verificar.mjs`** confere, em cada página, que o `canonical` e o `og:url` são o endereço servido, e que a 404 não os tem (visto a falhar nas quatro páginas antes da correção). Site publicado e conferido no ar.
- O logo fica como está (experimentaram-se variantes, que não entraram).

## Round 512 — os títulos da CLI em texto normal e a tecla i nos ecrãs do site (v2.1.0-beta.512)

- **As maiúsculas da CLI** ficam só nas etiquetas (o modo, «● SIMULAÇÃO» e «◉ GRAVAÇÃO REAL», e os selos do estado, como «EM POSIÇÃO» e «CONCLUÍDO»). Os títulos das secções, dos painéis, dos ecrãs e do trilho passam a texto normal («Alvos», «Hora H», «Situação», «Registo», «Autopiloto · a propor», «Passo 1 de 4», «Estado › Detalhes»). As linhas do núcleo que a CLI lê (o «PROPOSTA», o «Início do ENSAIO», os modos do registo) não mudam.
- Os testes da CLI que procuravam os títulos em maiúsculas passam a procurá-los em texto normal; onde o texto normal também aparece no corpo (o «Pronto», o «Já no computador»), procuram o título seguido da linha `─`. Teste novo, `cli/test/r512-titulos-em-texto-normal.test.js`: lê os títulos do código e falha se algum estiver em maiúsculas (o mutante «HORA H» visto a falhar).
- **Os ecrãs do site:** o ecrã de estado passa a ter o lançador do iA, como na instalação de quem usa, e o rodapé mostra «i iA»; a versão sai do rodapé, para os ecrãs não envelhecerem a cada release. Gerados outra vez e site publicado.

## Round 511 — o nome sem chocar com as maiúsculas e o cabeçalho do site (v2.1.0-beta.511)

- **O nome e as maiúsculas da CLI** : as maiúsculas ficam nas etiquetas (secções, modo, estado) e o nome é uma marca à parte, nunca dentro de um título. Na primeira linha, um traço vertical (`sniper  │  ● SIMULAÇÃO`) separa o nome do modo. O modo mantém as cores, em vez da cor neutra proposta: o vermelho da GRAVAÇÃO REAL é um aviso e não se apaga. O título das boas-vindas passa a «BEM-VINDO». Testes atualizados e um novo (nenhum título das boas-vindas leva o nome), vistos a falhar antes do código.
- **O cabeçalho do site imita a primeira linha da CLI** (decisão 2): «sniper» em rosa e negrito, as páginas em texto com a atual sublinhada a rosa, uma linha rosa por baixo, fundo sólido. Saem o desfoque, a translucidez e o botão com gradiente.
- **Sem rubber banding** (decisão 3): a página já não estica para lá do topo nem do fundo (`overscroll-behavior: none`). No telemóvel, a página tinha 384 px num ecrã de 375 px porque a coluna única do topo do Início crescia até à largura do conteúdo; passa a `minmax(0, 1fr)`, e o `overflow-x` passa de `hidden` a `clip`.
- **A página Versões comia `<versão>`** dentro do código (o `sniper-<versão>` da entrada da 509 aparecia como `sniper-`): o texto do código passa a ser escapado.
- Os ecrãs da demonstração foram gerados outra vez. Site publicado.

## Round 510 — o lançador exige a versão na página Versões (v2.1.0-beta.510)

- **Nenhuma versão sai sem entrada na página Versões** (a 509 saiu sem ela; acrescentada depois, `fc38187`): o `npm run lancar` lê a primeira entrada de `VERSOES` em `site/src/dados.ts` e, se não for a versão a lançar (ou se o ficheiro não existir), para logo, antes de tocar no git, e diz o que fazer.
- Teste novo em `test/r492-lancar-r2.test.js` (visto a falhar antes do código; o mutante que desliga a verificação fica vermelho). O mundo falso do teste passa a ter o `dados.ts`.

## Round 509 — a demonstração com os ecrãs reais da CLI (v2.1.0-beta.509)

- **A segunda volta da D417**: a secção «Vês tudo, sem adivinhar» do Início deixa a imagem fixa e passa a ter seis ecrãs reais da CLI, pela ordem do percurso: boas-vindas, as UCs lidas pelo iA, as preferências, a proposta com o «sim», o estado pronto para a hora H e o resultado.
- **Gravados do código, não desenhados**: `site/scripts/demo.mjs` (`npm run demo`) desenha os componentes da CLI com o Ink e escreve `public/demo/*.svg`. O iA corre com um lançador falso que escreve as linhas do núcleo, como nos testes da CLI; nada entra no site da universidade. O desenho em SVG passa para `site/scripts/terminal-svg.mjs`; saem o `ecra.mjs` e o `ecra.svg`.
- **Um passador mínimo** (`site/src/scripts/demo.ts`, D362): os nomes dos ecrãs, as setas e as teclas ← →. Não passa sozinho. Sem JavaScript fica o primeiro ecrã, sem botões; no telemóvel ficam só as setas.
- Site publicado.
- **A release parava na verificação de tipos**: o `test/r493-worker-root.test.js` (da R499) tinha dois `match(...)[1]` que podem ser `null`; o `npm run lancar` da 509 parou aí antes de publicar. Passam a `?.[1]`.

## Round 508 — a demonstração do Início outra vez realista (v2.1.0-beta.508)

- **Sem os efeitos da R507** (irrealistas e diferentes do real): sai o relógio da barra do terminal, a borda acesa e a rodar, o clarão na hora H, as linhas desenhadas da esquerda para a direita, o salto dos ✓ e o realce de «inscrições abertas». As linhas aparecem de uma vez, como num terminal.
- **Os tempos depois da hora H são os reais**: cada linha chega com o intervalo dos milissegundos do cenário (por exemplo 254, 440, 587 e 630 ms no primeiro). Antes da hora H o tempo continua encurtado.
- O resto da R507 fica (as secções sem aparecer uma a uma, as capacidades sem cartões, o percurso que se enche, o ecrã da CLI que desliza no telemóvel). Site publicado.

## Round 507 — as animações e o site melhorados (v2.1.0-beta.507)

- **A hora H é o momento forte da página**: a barra do terminal do Início tem a hora; antes da abertura conta os últimos segundos ao milissegundo, a borda acende e roda, e na abertura o terminal dá um clarão rosa e a linha «inscrições abertas» é varrida a cor. As linhas são impressas da esquerda para a direita e os ✓ saltam.
- **Menos movimento genérico**: as secções já não aparecem uma a uma ao descer, a borda do terminal só se mexe na hora H e o brilho do texto ficou mais lento. Sai `site/src/scripts/relogio.ts`, que já não era usado.
- **As capacidades sem cartões**: linhas finas por cima, o símbolo como glifo colorido e uma linha em gradiente ao passar o rato.
- **O percurso enche-se ao descer a página** (onde o browser sabe animar com o scroll; nos outros fica cheio).
- **O ecrã da CLI legível no telemóvel**: desliza na horizontal em vez de encolher.
- **A CLI escreve «sniper» em minúsculas no cabeçalho** e no título das boas-vindas (que continua em maiúsculas: «BEM-VINDO AO sniper»). O mockup do site foi gerado outra vez.
- Site publicado.

## Round 506 — as pastas em minúsculas e o nome sem logo (v2.1.0-beta.506)

- **As pastas de instalação em minúsculas**: o `instalar.sh` instala em `~/sniper` (ou `~/sniper-<versão>` se essa já existir) e o `sniper atualizar` cria `sniper-<versão>` ao lado. As versões antigas que se podem apagar contam com as duas grafias (`Sniper-…` e `sniper-…`). No Mac, uma `~/Sniper` antiga é a mesma pasta que `~/sniper`, por isso o instalador vai para `~/sniper-<versão>` e não escreve por cima. Teste novo em `test/r497-atualizar.test.js` (o mutante sem `/i` visto a falhar).
- **Sem logo**: o cabeçalho do site volta a escrever «sniper» em JetBrains Mono. Saem `public/marca/` e `public/icone.svg`.
- **O ícone é um «s» rosa** (a cor de marca da CLI) no fundo da CLI, em `favicon.ico` (16, 32, 48) e `apple-touch-icon.png`; a imagem de partilha leva o nome em JetBrains Mono. `site/scripts/marca.mjs` gera os três.
- Site publicado. O instalador com a pasta nova só chega a quem instala depois da próxima release.

## Round 505 — sniper em minúsculas, a contagem e a imagem de partilha (v2.1.0-beta.505)

- **«sniper» em minúsculas em todo o lado**: o logo, o site, o README, a CLI (o título da janela, o resumo ao sair, as boas-vindas), os avisos do núcleo (push, email, relatórios), o instalador, o `sniper atualizar` e as docs que vão com a release. Ficam como estavam os nomes das pastas (`~/Sniper`, `Sniper-<versão>`), as marcas que o `npm run comando` escreve no lançador e no `~/.zshrc` (para reconhecer os que já existem) e o histórico (CHANGELOG, ESTADO, ROADMAP, arquivos).
- **O logo em minúsculas**: as mesmas letras pesadas em itálico, agora em caixa baixa; o i é a bala no gradiente e a ponta sobe acima das outras letras. O símbolo é o s com a bala. `site/scripts/marca.mjs` gera tudo outra vez.
- **A contagem dos descarregamentos**: o Worker conta no Analytics Engine (`sniper_descarregamentos`) cada pedido do `instalar.sh`, do `latest.json` e de cada zip, com a versão e a origem (curl, node ou outro). Nunca o IP, o país nem o User-Agent; um erro a contar não estraga o descarregamento. A página Segurança diz o que se conta. Teste novo: `test/r505-contagem.test.js` (dois mutantes vistos a falhar).
- **A imagem de partilha** (`/partilha.png`, 1200×630) com o logo e a frase do início, e as etiquetas `og:` e `twitter:` em todas as páginas.
- O mockup da CLI do site foi gerado outra vez. Publicado.

## Round 504 — o logo oficial (v2.1.0-beta.504)

- **O logo do Sniper**: o nome em letras próprias, pesadas e em itálico, com o traço do N e o I (uma bala) no gradiente da marca. O símbolo para ícones é o S com a bala.
- `site/scripts/marca.mjs` é a única fonte: escreve `public/marca/logo.svg` (para fundo escuro), `public/marca/logo-escuro.svg` (para fundo claro), `public/marca/simbolo.svg`, `public/icone.svg`, `public/favicon.ico` (16, 32 e 48) e `public/apple-touch-icon.png` (180). Corre-se à mão quando o logo muda.
- O cabeçalho do site mostra o logo no lugar da mira e do nome; o `/favicon.ico` deixa de dar 404 e o iPhone tem ícone para o ecrã inicial. Publicado.

## Round 503 — a demonstração do site com cenários inteiros (v2.1.0-beta.503)

- **A demonstração do topo do Início:** a cada volta muda tudo, não só as disciplinas. Sete cenários (`site/src/scripts/sessao.ts`), cada um com a sua hora H (10:00, 14:00, 09:30, 18:00, 11:00, 16:30), as horas da leitura e do «sim» antes dela, o número de UCs e de turmas, as preferências que o iA propõe, os milissegundos da abertura e de cada gravação, as disciplinas e as turmas, e o destino do resultado (telemóvel ou email). As horas calculam-se a partir da hora H; o primeiro cenário é o do HTML (sem JavaScript ou com o movimento reduzido fica esse). Visto no browser em três voltas seguidas e publicado. O mockup volta a gerar-se com a versão desta ronda.

## Round 502 — o Início mais limpo e o mockup novo (v2.1.0-beta.502)

- **Início mais curto:** sai a secção «Uso responsável» do Início (continua no README) e sai a etiqueta «InforEstudante · Universidade de Coimbra» do topo.
- **O mockup do ecrã da CLI estava desatualizado:** o `site/scripts/ecra.mjs` desenhava só o `EcraEstado` e ficava sem o painel do iA, as teclas atuais e a versão no rodapé. Passa a desenhar a app inteira (`App`, em demonstração), como abre no terminal, com a versão do `version.mjs`; escreve `site/public/ecra.svg` (saem o `ecra-espera.svg` e o `ecra-terminou.svg`).
- **A demonstração do topo** grava outras disciplinas a cada volta (sete conjuntos, de cursos diferentes).
- Visto no browser e publicado.

## Round 501 — as linhas do terminal do site sem corte (v2.1.0-beta.501)

- No terminal animado do Início, as linhas passam a ser uma grelha de duas colunas (a hora e o texto): o texto quebra dentro da sua coluna em vez de ser cortado com reticências (o «✓ sim» desaparecia numa janela de largura média). Visto a 1100 px e em telemóvel (nenhuma linha transborda) e publicado.

## Round 500 — o site redesenhado (v2.1.0-beta.500)

- **Visual novo:** o site estava rudimentar e o contador do topo não tinha sentido. Passa a usar a **JetBrains Mono** (`@fontsource-variable/jetbrains-mono`, OFL, servida pelo próprio site), gradientes e animações com as cores do Sniper (a marca `#F0386B`, o laranja do iA `#FF8A3D`, o azul dos dados).
- **O topo do Início:** o relógio sai e entra um terminal animado que conta a história: o iA lê as UCs e propõe o horário, a sessão abre, as verificações passam, as inscrições abrem às 10:00:00,412 e as turmas ficam gravadas, e o resultado vai para o telemóvel. O título acaba num gradiente animado; atrás de tudo, três luzes desfocadas movem-se devagar sobre uma grelha; a moldura do terminal tem uma luz a rodar.
- **A caixa de instalação** mostra o comando inteiro (quebra a linha em ecrãs estreitos, nunca fica tapado) e o botão «Copiar» passa a ser só um ícone, que vira um visto quando copia (com o aviso para leitores de ecrã).
- **O resto:** uma faixa de números (0,7 s, 200 ms, 17 garantias, 0 servidores), as capacidades em seis blocos, o ecrã da CLI com um halo, o percurso com uma linha em gradiente e um apelo final com o comando. As secções aparecem ao entrar no ecrã. Tudo se desliga com o movimento reduzido, e sem JavaScript tudo fica visível.
- **Publicado** com `wrangler deploy`; visto no domínio real, sem erros na consola.

## Round 499 — o site no ar (v2.1.0-beta.499)

- **O site em `https://rodrigonascimento.dev`** (D415 a D418): Astro com saída estática em `site/`, servido pelo Worker que já servia a release (`site/wrangler.json` passa a apontar para `dist/`, com a 404). Quatro páginas e a 404: **Início** (o relógio da hora H a chegar às 10:00:00,665, a mediana medida no ensaio; as três razões; o «Como funciona»; o uso responsável), **Instalar** (o comando, o que o instalador faz, `sniper atualizar`), **Segurança** (o que sai do computador, a chave pública e a impressão digital em HTML simples, como confirmar à mão) e **Versões** (a versão atual lida do `latest.json` e o que mudou em cada versão, escrito para quem usa).
- **Público e indexável** (D415, substitui a D356): `robots.txt` deixa entrar, há `sitemap.txt`. Sem analytics nem recursos de terceiros; os cabeçalhos (`public/_headers`) dão uma CSP sem nada inline, HSTS, `no-referrer` e `frame-ancestors 'none'`.
- **A imagem do ecrã da CLI** (D417) é gerada do código da própria CLI: `site/scripts/ecra.mjs` desenha o `EcraEstado` de demonstração com o Ink e escreve um SVG (`npm --prefix site run ecra`).
- **`site/scripts/verificar.mjs`** corre no fim de cada `npm --prefix site run build`: um só h1, `lang`, título e descrição, nada inline, nada de outro domínio, ligações internas, e a chave, a impressão digital, o número de garantias e o comando conferidos com o repositório (visto a falhar com o número de garantias errado). No `npm run check`, o `test/r493-worker-root.test.js` confere o mesmo sem construir; a página provisória (`site/provisorio/`) sai.
- **Publicar o site:** `npm --prefix site run build` e `npx wrangler deploy` dentro de `site/`. Corrido nesta ronda; as cinco páginas, os ficheiros da release e os cabeçalhos conferidos no domínio real.

## Round 498 — o G-24 fechado (v2.1.0-beta.498)

- **O G-24 está fechado** (a CLI no Terminal.app, num Mac): visto com a v2.1.0-beta.497 instalada pelo `curl`, depois das duas correções da R496 (a versão no rodapé e a margem pintada depois do curl).
- A linha do G-24 no `ESTADO.md` passa a «closed by the owner, 2026-12-16»; o `scripts/beta-estavel.js` deixa de o listar (fica o G-29) e o `docs/BETA-ESTAVEL.md` regista o fecho. O `test/beta-f4-beta-estavel.test.js` exige que o G-24 já não esteja na lista (visto a falhar antes da mudança).

## Round 497 — as atualizações: `sniper atualizar` e o aviso de versão nova (v2.1.0-beta.497)

- **Atualizações:** um processo em condições, com a exceção ao «tudo local» que isso pede (D413, D414).
- **`sniper atualizar`** (`npm run atualizar`, `scripts/atualizar.js`): lê o `latest.json` do site do `instalar.sh`; se houver uma versão mais nova, descarrega-a, confere o sha256 e a assinatura Ed25519 antes de extrair, extrai-a para `Sniper-<versão>.a-instalar` ao lado da instalação atual, copia os teus ficheiros (a conta, a configuração, o estado, a sessão, os perfis, as agendas; sem seguir ligações simbólicas e com as mesmas permissões), instala as dependências e o Chromium e só então lhe dá o nome `Sniper-<versão>`. Depois aponta o comando `sniper` e, se a automação do Mac apontava para a pasta antiga, o LaunchAgent (o agendador volta a arrancar na nova). A anterior fica intacta e a saída diz como voltar a ela; as mais antigas listam-se para as apagares. Recusa no Windows, numa cópia do git, de 3 h antes a 2 h depois de uma abertura, com o agendador a correr fora da automação e com a conta em uso. Se algo falhar antes do fim, a pasta a meio apaga-se e nada muda.
- **O aviso de versão nova** (D414): ao abrir, a CLI pede o `latest.json` (só leitura, 4 s no máximo, qualquer falha é «sem aviso») e o rodapé diz `↑ vX: sniper atualizar`, ou só `↑ vX` se não couber; nunca tira lugar às teclas. `SNIPER_SEM_VERIFICAR_VERSAO=1` desliga-o; o `--demo` não pergunta. `cli/src/versao-nova.js`, `cli/src/app.js`, `cli/src/entrada.js` (o subcomando `atualizar`) e o `--help`.
- **Peças comuns:** `src/releases.js` (`compararVersoes`, `versaoValida`, `lerLatest`, e o `baseUrlDoInstalador` e o `chaveDoInstalador`, que saem do `scripts/lancar-r2.js`).
- **Documentação:** README (uma secção nova, «Sempre na versão mais recente», e 17 garantias), a garantia **G17** em `docs/GARANTIAS.md`, `docs/REFERENCIA.md`, e as decisões D413 e D414 no ROADMAP.
- **Testes:** `test/r497-atualizar.test.js` (21), `cli/test/r497-sniper-atualizar.test.js` (6) e `cli/test/r497-versao-nova.test.js` (6), vistos a falhar antes do código. `src/releases.js` entra na lista estrita de tipos e `cli/src/versao-nova.js` ganha limiar de cobertura (abaixo do medido, porque o Node daqui mede os ramos de outra forma que o do CI; os outros limiares não se mexem). 11 mutantes no `atualizar`: 10 vermelhos; o que tira o `chmod` sobrevive porque o `copyFileSync` já guarda as permissões (o teste dos 0600 continua a passar e a valer). O mutante das ligações simbólicas só ficou vermelho depois de se reforçar o teste. Dois erros dos testes corrigidos antes do código ficar verde (a janela da hora H e um prefixo de caminho).

## Round 496 — G-24: a versão no rodapé e a margem pintada depois do curl (v2.1.0-beta.496)

- **A versão no rodapé** (G-24): o Sniper é todo local e não avisa de versões novas, por isso o rodapé do estado acaba com a versão (`v2.1.0-beta.N`, em texto secundário), para se comparar com a do site. Só aparece quando cabe depois das teclas e nunca lhes tira lugar: a 100 e 120 colunas aparece; a 80×24 não cabe (`sniper -v` dá-a sempre). `cli/src/app.js` (`versaoNoRodape`) e `cli/src/entrada.js`, que passa à app a versão do `principal.js`.
- **A margem por pintar depois do curl** (visto no G-24): o `instalar.sh` abre a CLI com `npm run cli < /dev/tty`, e com o stdin vindo de `/dev/tty` o `tty` responde «/dev/tty» e não «/dev/ttysNNN»; a CLI não achava o separador e não pintava a margem do Terminal.app. Reproduzido num pseudo-terminal. `cli/src/fundo-terminal.js` pergunta então ao `ps` o terminal deste processo (`ps -o tty= -p <pid>`), validado como antes; conferido num pseudo-terminal real com o stdin de `/dev/tty` (o `ps` dá o `/dev/ttysNNN` certo).
- **Testes:** `cli/test/r496-versao-no-rodape.test.js` (4) e `cli/test/r496-fundo-pelo-curl.test.js` (3), vistos a falhar antes do código; 2 de 2 mutantes vermelhos (a versão desenhada mesmo sem lugar; um `ps` não validado).

## Round 495 — o README novo, em tom de venda (v2.1.0-beta.495)

- **`README.md` reescrito**: a promessa no topo, o comando de instalação logo a seguir, e as capacidades em cinco blocos (velocidade, o iA e o horário, a fiabilidade, os avisos, a privacidade), os três passos, o iA, o uso responsável e as ligações. Só diz o que o código faz: cada afirmação foi conferida no código ou nos documentos.
- **A referência técnica** (como funciona, a configuração campo a campo, os comandos, as variáveis de ambiente, o mock, a estrutura, a instalação à mão) passa, sem mudanças no conteúdo, para `docs/REFERENCIA.md`, ligada a partir do README.
- **Testes:** `test/r495-readme.test.js` (5) prende os números do README à fonte (as 16 garantias de `docs/GARANTIAS.md`, a pausa de 200 ms do código, os 0,7 s da última medição de `docs/MEDIR-ABERTURA.md` e a menção ao simulador), exige o aviso de uso responsável e que não se prometa a vaga, e confere as ligações locais do README e da referência. 8 de 8 mutantes vermelhos. O `a9` aceita o título novo da secção do iA, e o `a9` e o `B1` leem a tabela dos comandos e o `warmupMinutos` na referência.

## Round 494 — o CI com o Chromium, para ficar verde (v2.1.0-beta.494)

- O CI falhava nos oito testes que correm o bot contra o mock (o GitHub não tinha o Chromium do Playwright) e, sem eles, nos limiares de cobertura do núcleo, medidos no Mac. Nunca tinha ficado verde: as corridas de dezembro foram recusadas por faturação, e as de hoje foram as primeiras a chegar aos testes.
- `.github/workflows/ci.yml` e `release.yml`: `npx playwright install --with-deps chromium` antes do `npm run check` (D412, substitui a parte da D201 que o proibia). `test/ci-workflow.test.js` e `test/preparar-release.test.js` exigem-no, por esta ordem; vistos vermelhos antes.
- `test/ajudas/browsers.js`: `chromiumInstalado()`. Os oito testes (`beta-c3`, `beta-d5` ×4, `beta-f1`, `beta-f2`, `beta-f4`) saltam-se numa máquina sem o Chromium, em vez de falharem. Simulado aqui com uma pasta de browsers vazia: 1403 passam, 102 saltados, 0 falhas.
- A primeira corrida do CI com o Chromium mostrou uma falha que o Mac esconde: no Linux o Chromium escreve a cache em `~/.cache`, e o `D8` (o relatório de compatibilidade só escreve em `outputs/`) corria com o HOME na pasta do teste. O `XDG_CACHE_HOME` e o `XDG_CONFIG_HOME` desse processo vão para uma pasta à parte; a verificação continua igual.
- A corrida seguinte mostrou um teste de tempo frágil: o R364 (com as inscrições fechadas, o ciclo acaba perto do limite global) media o tempo total com 1000 ms de margem, e no CI o certo demorou 1067 ms. Passa a registar as pausas que o ciclo pede ao `setTimeout` e a exigir que nenhuma passe do limite de 300 ms: determinístico; o mutante que repõe a pausa inteira fica vermelho («pediu uma pausa de 1500 ms»).
- A seguinte passou o `check` e falhou na suite da CLI: com `CI=true` no ambiente (o GitHub define-o), o Ink 8 desliga o modo interativo e não desenha o ecrã. Era também um defeito do produto (quem tivesse `CI=true` na shell via a CLI em branco). `cli/src/entrada.js` passa `interactive: true` ao Ink (só se chega lá num terminal interativo); teste novo em `cli/test/entrada-por-omissao.test.js`, visto vermelho; com `CI=true` aqui, de 8 falhas para 0, e a suite toda e a cobertura da CLI verdes.

## Round 493 — a release e o site servidos do root, rodrigonascimento.dev (v2.1.0-beta.493)

- `site/worker.mjs` e `site/wrangler.json`: um Worker da Cloudflare em `rodrigonascimento.dev` (domínio próprio, sem `workers.dev`). Serve do bucket R2 `sniper-releases` só os nomes de ficheiro da release (`/instalar.sh`, `/latest.json`, `/NOTAS.md`, `sniper-v<versão>.zip`, `.sha256`, `.sig`), com o tipo, a cache e o etag do objeto e `nosniff`; só GET e HEAD (o HEAD não descarrega o objeto); tudo o resto vai aos ficheiros estáticos, por agora a página provisória `site/provisorio/index.html`. O `run_worker_first` impede um ficheiro do site de tapar os da release. Publicado; o registo DNS do root, que apontava para um projeto vazio da Vercel, foi apagado.
- O `BASE_URL` do `instalar.sh` passa a `https://rodrigonascimento.dev`, e com ele o README, o guia de outro computador e os testes. `docs/DISTRIBUICAO-R2.md` e `docs/DESIGN-SITE.md` registam a mudança (D411): o site sai da Vercel e os `rewrites` para o GitHub caem.
- `site/` fica fora do zip dos utilizadores (`/site export-ignore` no `.gitattributes`; o primeiro `site/**` deixava no zip da v493 uma pasta `site/` vazia). O `sniper.rodrigonascimento.dev` foi desligado.
- `test/r493-worker-root.test.js` (8 testes, com o R2 e os ficheiros estáticos falsos); 5 de 5 mutantes do Worker vermelhos, e o teste do `export-ignore` visto vermelho antes da linha.

## Round 492 — o domínio da distribuição e o lançamento num só comando (v2.1.0-beta.492)

- O bucket R2 `sniper-releases` passa a servir-se em `https://sniper.rodrigonascimento.dev` (domínio próprio, D410). O `instalar.sh`, o README, o guia de outro computador e o `docs/DISTRIBUICAO-R2.md` apontam para ele.
- `npm run lancar` (`scripts/lancar-r2.js`): confere o repositório e a sessão do `wrangler`, cria a tag, corre os testes numa cópia limpa (com o `caffeinate` no macOS), constrói e assina, confere a assinatura com a chave do instalador da tag, recusa sobrepor um zip da mesma versão com outros bytes, envia (o `latest.json` por último; os ficheiros com versão imutáveis, os outros sem cache) e confere tudo pelo URL público. `test/r492-lancar-r2.test.js`, com o git, o npm, o wrangler e o R2 falsos; 9 de 9 mutantes vermelhos.
- O `lancar` fica nos excluídos da paleta da CLI (`cli/src/paleta.js`): publica.
- Limpeza: apagadas as tags locais soltas `v2.1.0-beta.481` e `v2.1.0-beta.484` (no GitHub já não existiam).

## Round 491 — o instalador vai buscar a release ao R2, com a assinatura obrigatória (v2.1.0-beta.491)

- `instalar.sh`: lê a versão do `$BASE_URL/latest.json` (o bucket R2 `sniper-releases`), descarrega o zip, o `.sha256` e o `.sig` do mesmo sítio e, antes de extrair, confere o sha256 **e** a assinatura Ed25519 com a `CHAVE_PUBLICA` embutida (a do `docs/DISTRIBUICAO-R2.md`). A assinatura é obrigatória e falha fechado: sem `.sig`, com outra chave, com o zip trocado depois de assinado ou com uma chave ilegível, não instala nada. Um `latest.json` cujo ficheiro não seja `sniper-v<versão>.zip` não passa. Deixou de ir ao GitHub.
- O `curl` do `README.md` e do `docs/INSTALAR-NOUTRO-COMPUTADOR.md` aponta ao R2. O `docs/DISTRIBUICAO-R2.md` regista o envio pelo conector Cloudflare (sem token S3) e a ordem do envio (o `latest.json` por último).
- Testes: `test/ajudas/release-r2.js` (uma release falsa com a forma do R2, assinada com uma chave de teste) e `test/r491-instalar-r2.test.js`; os testes do instalador das R480, R484 e R487 passam a usá-la. 3 de 3 mutantes da verificação vermelhos.

## Round 490 — os valores reais do R2 no repositório (v2.1.0-beta.490)

- `docs/DISTRIBUICAO-R2.md`: grava os valores reais da distribuição — o `BASE_URL` do bucket (`https://pub-b879e03b9ca94c8093a689912c9b3642.r2.dev`), a chave pública Ed25519 (a privada ficou em `/Users/rodrigonascimento/sniper-release.key`, fora do git) e o procedimento ordenado de lançar uma release (construir+assinar → enviar → só então apontar o `curl` ao R2).
- A única coisa que falta para o lançamento ser autónomo é uma credencial de escrita do R2 (um token da API S3 da conta Cloudflare), que só o dono pode criar; o documento diz onde a pôr para o agente a usar sem a ler.
- Nada de código mudou; o `instalar.sh` continua a ir ao GitHub, porque apontá-lo a um R2 vazio partiria a instalação.

## Round 489 — assinatura Ed25519 das releases e o plano do R2 (v2.1.0-beta.489)

- `scripts/assinatura.js` (novo): assinatura Ed25519 em Node puro (`crypto`), sem dependências nem binários — `gerarParDeChaves`, `assinarFicheiro` (base64) e `verificarFicheiro` (falha fechado, D11: qualquer erro dá `false`, nunca exceção). O Node está garantido desde a D407.
- `scripts/preparar-release.js`: assinatura **opcional**. Com `--chave <pem>` (ou `chavePrivada` na API) grava também o `sniper-vX.zip.sig` e o `latest.json` ganha o campo `assinatura`; sem chave, nada muda — os mesmos quatro ficheiros e os mesmos quatro campos, por isso os testes antigos continuam verdes.
- `docs/DISTRIBUICAO-R2.md` (novo): a passagem de testemunho para a sessão nova — o desenho (repositório privado → build assinada local → R2 com URL público → o `curl` confere o sha256 **e** a assinatura), os passos do bucket e do envio por `wrangler`, a mudança exata do `instalar.sh` (o `BASE_URL` e a `CHAVE_PUBLICA` embutida, verificação obrigatória) e os dois valores que faltam do dono.
- `test/r489-assinatura.test.js` (novo): assina/verifica, adulteração → falso, chave errada → falso, lixo → falso, e a release assinada vs. a não assinada.
- O `instalar.sh` não mudou de propósito: a instalação por `curl` continua a ir ao GitHub até o R2 estar pronto.

## Round 488 — os testes que falhavam às vezes no Mac (v2.1.0-beta.488)

- **Para quê:** pedido do dono («procura o teste que falha no check do Mac»). Na primeira corrida do `npm run check` depois de um `npm ci`, ou com o Mac ocupado, um teste falhava sem razão; as corridas seguintes passavam.
- **Encontrado (1):** `test/ler-plataforma.test.js`, «com o mock em modo replay». Ele e mais 10 ficheiros lançavam o mock e esperavam por ele só 2 a 5 s, muitos numa porta ao acaso; se o mock demorasse mais a arrancar, a espera acabava calada e o teste corria sem servidor. Reproduzido numa cópia acabada de clonar no Mac; com o arranque do mock atrasado 6 s de propósito, falhavam 38 testes nesses 11 ficheiros.
- **Encontrado (2):** `test/anonimizar-campos-feed.test.js` exigia que a mensagem de recusa não tivesse «ZQ», mas ela traz o caminho de uma pasta temporária com 6 caracteres sorteados, que às vezes o tinham (cerca de 1 vez em 800).
- **Feito:** `test/ajudas/mock.js` (`arrancarMock`): lança o mock com `MOCK_PORT=0` (a porta que o sistema dá, sem colisões) ou com a porta que o teste pedir, espera pela linha «A correr em», com 30 s de prazo, e falha com o que o mock escreveu se ele sair ou ficar calado. Os 11 ficheiros passam a usá-lo. O teste do anonimizador confere a mensagem sem o caminho, e o caminho traz agora sempre «ZQ» e «Quintela», para a regressão aparecer em todas as corridas. Nenhum ficheiro do produto mudou.
- **Testes:** `test/r488-mock-nos-testes.test.js` (6; vermelho antes da ajuda existir), incluindo um que impede lançar o mock à mão nos testes. Com o arranque do mock atrasado 6 s, os 71 testes dos 11 ficheiros passam. 7 de 7 mutantes vermelhos (3 penduravam a corrida, contados como apanhados).
- **Corrido:** `npm run check` e a suite da `cli/` no Mac.

## Round 487 — o instalador traz o Node.js (v2.1.0-beta.487)

- **Para quê:** pedido do dono («achava que o comando de instalação já instalava o node mais recente junto com a release mais recente do sniper»; D407 aceite com `ok`). Até aqui, sem um Node 22 o `instalar.sh` parava e mandava instalá-lo à mão.
- **Feito:** sem um Node 22 ou superior no PATH, o `instalar.sh` usa um que uma instalação anterior já tenha descarregado, ou descarrega o LTS mais recente de nodejs.org (`index.json`, o `.tar.gz` do sistema e do processador) para `~/.local/share/sniper/node-<versão>-<so>-<arq>`. Confere o SHASUMS256 antes de extrair, confirma que o Node arranca, e só então o põe no sítio e à frente no PATH para o resto da instalação. Não pede administrador nem mexe noutro Node. O `scripts/instalar-comando.js` põe a pasta desse Node no PATH do lançador `sniper`, quando foi esse Node que o correu, para a CLI e o `npm` o encontrarem sem Node no sistema. Com um Node bom no PATH nada muda. O README diz que o comando trata do Node; o `docs/INSTALAR-NOUTRO-COMPUTADOR.md` pedia o Node 18 e passa a pedir o 22.
- **Testes:** `test/r487-node-no-instalador.test.js` (9, contra um nodejs.org falso em `file://`; 6 vermelhos antes do código); o teste do 480 sem Node passa a apontar para um nodejs.org inexistente, para não ir à rede. 10 de 10 mutantes vermelhos (um sobreviveu à primeira e o teste ficou mais exigente).
- **Corrido:** `npm run check` e a suite da `cli/` no Mac; o instalador no Linux (contentor) com um HOME novo, um PATH sem Node, o nodejs.org verdadeiro (v26.15.0) e a release 485: o Node desceu com o sha256 conferido, o `npm install` correu com ele, e o `sniper --version`, sem Node no PATH, deu `2.1.0-beta.485`. Uma corrida do `npm run check` falhou nos testes unitários sem ficar registado qual; as quatro seguintes passaram.
- **Não corrido:** o instalador no macOS com o Node verdadeiro, e o download do Chromium.

## Round 486 — os textos da CLI dizem «sniper» (v2.1.0-beta.486)

- **Para quê:** pedido do dono («muda os textos da CLI para dizer sniper»). Desde a R484 o Sniper abre-se com `sniper`, mas a CLI ainda mandava abrir com `npm run cli`.
- **Feito:** novo `cli/src/como-abrir.js` (`comandoParaAbrir`): `sniper` no macOS e no Linux, `npm run cli` no Windows, onde não há o comando. Usam-no a mensagem de quando faltam as dependências (`carregar-entrada.js`), o `--help` (`Uso: sniper [opções]`, sem o `--` do npm) e o resumo ao sair sem turmas (`resumo-ao-sair.js`). O comentário de `principal.js` também nomeia o `sniper`. Os documentos (README, docs/) não mudaram.
- **Testes:** `cli/test/r486-abrir-com-sniper.test.js` (5; vermelho antes do código), incluindo um que impede `npm run cli` escrito à mão nos textos de `cli/src/`; `beta-e1-proximo-passo` aceita os dois comandos. 6 de 6 mutantes vermelhos. O `cobertura.limiares.json` ganha só a entrada do ficheiro novo (regravar tudo no Mac subia os outros limiares com as contas do Node 26).
- **Corrido:** `npm run check`, a suite da `cli/` e a cobertura da `cli/` no Mac.

## Round 485 — o «comando» fora da paleta, e a suite da cli/ em todas as rondas (v2.1.0-beta.485)

- **Para quê:** a cópia limpa da tag `v2.1.0-beta.484`, antes de publicar, ficou com 1 teste vermelho na suite da `cli/`: o `cli/test/paleta.test.js` (D104) obriga a classificar cada script do `package.json`, e o `comando` da R484 não estava na paleta nem nos excluídos. A R484 não tinha corrido a suite da `cli/` porque a `cli/` não mudara. A pré-release 484 não se publicou.
- **Feito:** o `comando` vai para os excluídos da paleta (escreve fora do projeto: `~/.local/bin/sniper` e o ficheiro do shell). O CLAUDE.md §4 e o AGENTS.md passam a mandar correr a suite da `cli/` em todas as rondas, porque ela também lê a raiz.
- **Testes:** o `cli/test/paleta.test.js` já existente (vermelho antes, verde depois).
- **Corrido:** `npm run check`, a suite da `cli/` e a cobertura da `cli/` no Mac.

## Round 484 — o comando «sniper» no terminal (D405) (v2.1.0-beta.484)

- **Para quê (pedido do dono: «depois de instalado seja possível o utilizador simplesmente escrever "sniper" no terminal e abrir a aplicação»):** até aqui abria-se com `cd ~/Sniper && npm run cli`.
- **Feito:** `scripts/instalar-comando.js` escreve o lançador `~/.local/bin/sniper` (um script de shell que corre a CLI desta pasta com os argumentos todos; a CLI muda sozinha para a raiz do projeto) e, se `~/.local/bin` não estiver no PATH, junta uma linha ao ficheiro do shell: `.zshrc` (o macOS usa o zsh por omissão), `.bash_profile` no macOS ou `.bashrc` no Linux. Nunca escreve por cima de um `sniper` que não seja seu (o seu, atualiza-o para a pasta nova), não repete a linha do PATH, não pede permissões de administrador e não faz nada no Windows. O `instalar.sh` corre-o depois de extrair e no fim diz «escreve: sniper»; se falhar, diz como abrir pela pasta. Numa cópia já instalada: `npm run comando`. O README explica.
- **Testes:** `test/r484-comando-sniper.test.js` (10, numa pasta pessoal falsa, com o instalador de ponta a ponta contra uma release falsa e o lançador a correr uma CLI falsa), vermelhos antes. 9 de 9 mutantes vermelhos (o da linha em branco antes do bloco sobreviveu à primeira e o teste ficou exato).
- **Corrido:** `npm run check` no Mac. **Não corrido:** o comando num terminal novo a sério (no Mac do dono só com o `ok` dele, porque muda o `~/.zshrc`); o instalador contra o GitHub real (depois da release); a suite da `cli/` (não mudou).

## Round 483 — sem o chicla: trabalho no main do Mac, ESTADO.md, release por git archive (D404) (v2.1.0-beta.483)

- **Para quê (pedido do dono: «Trabalha diretamente no main. Abandona o chicla por completo e escreve o CLAUDE.md como quiseres»):** até aqui cada ronda passava por um PR e por atualizar a cópia do Mac à mão, e o chicla geria o ficheiro de estado, o manifesto e as impressões digitais.
- **Feito:** o trabalho faz-se na cópia do dono, no `main`, e cada ronda acaba com push. O chicla saiu: a dependência, o `FILES.manifest`, a `chicla.policy.json`, as impressões digitais do `version.mjs` e do `CHANGELOG.md`, as duas etapas do `npm run check` e o `comandoChicla`. O ficheiro de estado passa a `ESTADO.md` (o histórico fica). A consistência da ronda (a versão, a primeira secção do CHANGELOG e o ESTADO.md dizem a mesma ronda) passa para `test/r479-versao-beta.test.js`. A release constrói o zip com `git archive` da tag (só o que o git segue, na raiz do zip) e recusa construir se o HEAD não for a tag ou se o `version.mjs` ou o CHANGELOG tiverem alterações. O hook de arranque mostra o ramo, o `git status` e o essencial do ESTADO.md. O CLAUDE.md e o AGENTS.md foram reescritos em português. Os testes que olhavam para a pasta («não está na árvore a entregar», o nome antigo do bot) passam a olhar para o que o git segue (`test/ajudas/git.js`): a pasta do dono tem os ficheiros dele, e dois desses testes falhavam lá.
- **Testes:** `test/r483-sem-chicla.test.js` (6), os novos de `test/preparar-release.test.js` (2) e de `test/claude-inicio.test.js`, e o `r479` alargado (2). Vermelhos antes. 9 de 9 mutantes vermelhos.
- **Corrido:** `npm run check` no Mac (macOS, Node 26). **Não corrido:** a suite da `cli/` (só mudou um comentário); o CI (o Actions não arranca jobs).

## Round 482 — o que os testes mostraram no primeiro Mac: a CLI por um atalho, o universo do mock e os browsers (D403) (v2.1.0-beta.482)

- **Para quê:** ao construir a release `v2.1.0-beta.481` numa cópia limpa no Mac do dono (Node 26), 7 testes da raiz ficaram vermelhos (a suite da `cli/` passou, 1491). Foi a primeira vez que a suite correu num Mac.
- **Feito:** (1) `cli/src/principal.js` compara o caminho real do argv com o do módulo: aberta por um caminho com um atalho (o `/tmp` e o `/var` do macOS são atalhos para `/private/…`), a CLI saía calada com 0. O `npm run cli` e o instalador não eram afetados (o npm entra na pasta real). (2) `mock/universo.js` baralha com Fisher-Yates e o gerador da semente, em vez de `sort(() => r() - 0.5)`, que dependia do algoritmo de ordenação do V8 (a mesma semente dava outro universo no Node 26). Os testes do D7 passam da semente 68 para a 327, a única de 1 a 400 com 4 UCs e uma sobreposição inevitável. (3) `test/ajudas/browsers.js`: os testes que correm o bot com outro HOME passam-lhe a pasta dos browsers do HOME verdadeiro (no Mac, `~/Library/Caches/ms-playwright`).
- **Testes:** `test/r482-macos.test.js` (4): a CLI abre por um atalho, o universo não muda com outra ordenação, a semente 327 tem sempre o mesmo hash, e a pasta dos browsers (macOS, Linux, Windows, a variável). Vermelhos antes da correção (o do atalho também no Linux). 7 de 7 mutantes vermelhos.
- **Corrido:** `npm run check` e a suite da `cli/` aqui (Linux, Node 22). **Não corrido ainda:** a suite no Mac com a correção (corre-se na cópia limpa da release); o Windows.

## Round 481 — a cópia do dono fica limpa: tudo o que é escrito fica fora do git (D402) (v2.1.0-beta.481)

- **Para quê (pedido do dono: «limpa a minha cópia local e arranja maneira de se manter limpa. Tudo o que for escrito não entra no git»):** a cópia do Mac tinha duas alterações que não eram do dono a trabalhar: o `package-lock.json` (o npm acrescenta `"hasInstallScript": true`, porque a raiz tem um `postinstall`, e o lock no git não o tinha) e a linha da D311 em `docs/DESIGN-CLI.md` (corrigida pelo dono à mão; a D311 foi aceite na R326). Os ficheiros por seguir (`agendador.log`, `otimizacao-*.json`) já eram ignorados.
- **Feito:** o `package-lock.json` passa a ser o que o npm 10 escreve (só a linha `hasInstallScript`); a linha da D311 entra como o dono a escreveu; o `.gitignore` ganha o `FILES.baseline.json` (escrito pelo `chicla make-delivery`, que já não se usa, mas sujou a pasta na R480).
- **Testes:** `test/r481-copia-limpa.test.js` (4): um exemplo de cada ficheiro escrito em tempo de execução (estado, locks, logs e os rodados, config e cópias, credenciais, `debug/`, `capturas/`, `retratos/`, `calendarios/`, `outputs/`, a release, os zips, o `FILES.baseline.json`, `node_modules/`, `.DS_Store`) é ignorado; nenhum ficheiro seguido é apanhado pelo `.gitignore` e o lock, o manifesto e o `.env.example` não são ignorados; cada `package-lock.json` bate com o seu `package.json` (nome, versão, dependências, `hasInstallScript`). Vermelhos antes da correção; 7 de 7 mutantes vermelhos.
- **Corrido:** `npm run check`. **Não corrido:** a suite da `cli/` (não mudou); o npm do Mac (12) contra o lock novo (vê-se depois do merge, com o `git status`).

## Round 480 — instalar a beta com um só comando: `instalar.sh` (D401) (v2.1.0-beta.480)

- **Para quê (pedido do dono: uma release para um colega testar a beta no computador dele, «com o mínimo de trabalho possível»):** até aqui instalar pedia git, `npm install`, `npx playwright install chromium` e saber onde correr cada coisa.
- **Feito:** `instalar.sh` na raiz (bash, compatível com o bash 3.2 do macOS). Com o Node.js 22 ou superior, `curl -fsSL https://raw.githubusercontent.com/n4sc1m3nt0/Sniper/main/instalar.sh | bash`: confere o Node (sem ele, ou com uma versão antiga, diz onde o instalar e não descarrega nada), escolhe a release mais recente do GitHub (pré-releases incluídas; `SNIPER_VERSAO` fixa outra), descarrega o zip e o `.sha256` e confere-o ANTES de extrair, extrai para uma pasta temporária e só depois a põe em `~/Sniper` (ou `~/Sniper-<versão>` se essa existir; se as duas existirem, para: nunca escreve por cima), corre `npm install` e `npx playwright install chromium`, e abre a CLI pelo terminal (`npm run cli < /dev/tty`, porque o stdin é o `curl`). Só descarrega do repositório do projeto no GitHub. O README dá o comando primeiro e mantém a instalação à mão (com o URL real do repositório, agora público).
- **Visto pelo caminho:** construir o zip da release na pasta de trabalho (`chicla make-delivery`) escreve um `FILES.baseline.json` e muda o `FILES.manifest`; foi desfeito. A release faz-se a partir de uma cópia limpa, como no CI. O GitHub Actions não arranca jobs neste repositório desde a criação (falha de pagamento ou limite de gastos; 0 de 66 corridas); o dono tornou o repositório público na R480.
- **Testes:** `test/r480-instalar.test.js` (10, contra uma release falsa em `file://`: instala e confere o sha256, `SNIPER_VERSAO`, sha256 errado não extrai nada, nunca escreve por cima, Node 18/20 recusados e 24 aceite, um zip que falha a meio não deixa pasta, só URLs do projeto, o README tem o comando), vermelhos antes do script. 8 de 8 mutantes vermelhos; o da extração direta para a pasta final sobreviveu à primeira e ganhou o teste do zip que falha a meio.
- **Corrido:** `npm run check`. **Não corrido:** o `instalar.sh` contra o GitHub real (a release ainda não existe; corre-se depois de publicada), no macOS e no Windows (não suportado: no Windows fica a instalação à mão), a suite da `cli/` (não mudou).

## Round 479 — a versão passa a chamar-se 2.1.0-beta.N (D400) (v2.1.0-beta.479)

- **Para quê (pedido do dono: «dá o novo nome da versão beta»):** a beta do C7 está completa desde a R470 e o nome da versão era tarefa do dono (`docs/BETA-ESTAVEL.md`, sugestão `2.1.0-beta`).
- **Decidido (D400):** `2.1.0-beta.N`, com N a ronda. O número da ronda fica no nome porque cada ronda muda a versão (Instructions, item 9) e a versão tem de bater com a ronda (item 7); um `2.1.0-beta` fixo quebrava as duas regras. Em semver, `2.1.0-beta.479` vem depois de `2.0.478` e antes de `2.1.0`.
- **Feito:** `APP_VERSION = "2.1.0-beta.479"`. `scripts/preparar-release.js` aceita `X.Y.Z` e `X.Y.Z-beta.N` e recusa outros sufixos (`-rc.1`, `-beta` sem número); a tag continua a ter de ser `v` + a versão exata, e o filtro `v*.*.*` do `release.yml` já a apanha. `scripts/beta-estavel.js` deixa de listar o nome da versão como tarefa do dono, e `docs/BETA-ESTAVEL.md` regista a decisão. A linha «Current version» do ficheiro de estado (parada na v2.0.428) volta a dizer a versão atual.
- **Testes:** `test/r479-versao-beta.test.js` (4: a versão é `2.1.0-beta.<ronda>`, a linha «Current version» bate, a release aceita só este formato, o dono já não tem esta tarefa), vermelhos antes; `test/preparar-release.test.js` aceita o formato novo. 3 de 3 mutantes vermelhos.
- **Corrido:** `npm run check`. **Não corrido:** `npm --prefix cli test` (a `cli/` não mudou; `--version` escreve a `APP_VERSION`, seja qual for), o CI, uma release (publicar é do dono).

## Round 478 — garantia G16: a CLI não esconde um agendador vivo e avisa quando ele corre uma versão antiga (D399, item 5) (v2.0.478)

- **Para quê (D399, item 5, aceite com `ok`):** o que a R472 e a R475 corrigiram (a CLI dizia «sem corrida em curso» com um agendador antigo a escrever no log, e nada avisava de uma versão antiga) fica como promessa em `docs/GARANTIAS.md`, protegida no `npm run check`.
- **Feito:** a G16 em `docs/GARANTIAS.md`, com duas provas em `test/r478-garantia-agendador-vivo.test.js`. O verificador das garantias só aceita testes da raiz (os de `cli/test/` correm noutra suite), por isso o teste importa o módulo da CLI (`cli/src/dados-reais.js`) diretamente.
- **Item 6 da D399:** a cópia `~/Documents/turmaNaLista.local.js` foi apagada no Mac do dono (vista antes: 735 bytes, a versão antiga sem `codigosNoTexto`; a do projeto tem-no). Fora do repositório; nada a fazer no git.
- **Verificado:** com um título de prova errado, `node scripts/garantias.js` diz «1 problema(s)». A prova não pode falhar antes do código porque o código já existia (R472 e R475): em vez disso, 3 de 3 mutantes no código da CLI ficam vermelhos (o log recente não conta, o lock vivo não conta, a versão não se compara).
- **Corrido:** `npm run check`. **Não corrido:** `npm --prefix cli test` (a `cli/` não mudou), o CI.

## Round 477 — sem estado do agendador, a CLI mostra a hora H do `config.json` (D399, item 3) (v2.0.477)

- **Para quê (D399, item 3, aceite com `ok`):** na captura do dono o ecrã dizia «hoje · --:--» e «sem hora H» com o dia e a hora escritos no `config.json`: a primeira pergunta de quem abre a CLI ficava sem resposta.
- **Feito:** `lerDadosReais` (`cli/src/dados-reais.js`), só quando não há estado legível, lê o `config.json` da pasta onde a CLI corre (como o `agendador.log`) com o leitor que já existia (`lerAlvo`, D173: só o dia e a hora) e passa a hora H a `estadoReal`. Se ainda não passou, o ecrã mostra o dia («hoje» ou «15/02»), a hora, a contagem «T-…», a linha de situação «hora H lida do config.json» e o subtítulo «A hora H do config.json é 15/02 às 11:00, mas o agendador ainda não escreveu o estado.» O selo continua «SEM DADOS». Com um agendador a correr sem estado (R472), a hora H do config também aparece. Com estado, a hora H é a do estado e o config não conta; uma hora H no passado é ignorada.
- **Testes:** `cli/test/r477-hora-h-do-config.test.js` (7; o do tópico ntfy confirma que do config só saem o dia e a hora), vermelhos antes do código. 9 de 9 mutantes vermelhos; o do caminho por omissão sobreviveu à primeira e ganhou um teste.
- **Corrido:** `npm run check`, `npm --prefix cli test` (1491), `node scripts/cobertura.js --cli` (54 OK). **Não corrido:** o CI, a CLI no Mac do dono com o `config.json` dele.

## Round 476 — com o iA, a CLI manda as turmas para o `i` e não para o `c` (D399, item 2) (v2.0.476)

- **Para quê (D399, item 2, aceite com `ok`):** desde a decisão 23 (R465) as turmas escolhem-se pelo iA, na tecla `i`. Mas, na captura do dono, o painel do iA dizia «Há turmas por escolher: carrega em c e abre as Turmas», e o cartão POR CONFIGURAR «Turmas c › Turmas», mesmo com a tecla `i`: a CLI contradizia o caminho único.
- **Feito:** `porConfigurar` (`cli/src/onboarding.js`) recebe `comIA`: com o iA, o detalhe das Turmas é «carrega em i»; sem ele, continua «c › Turmas» (é então o único caminho, como a decisão 23 diz). `proximaAjuda` (`cli/src/proxima-ajuda.js`) diz «Há turmas por escolher: carrega em i para as escolher.» com o iA, e a frase de antes sem ele. A `app.js` passa ao cartão o mesmo critério que já passava ao painel (`Boolean(lancarAutopiloto)`). A Conta continua no `c`.
- **Apanhado pela suite:** a primeira frase escrevia a palavra «iA» sem passar pela peça que a pinta a laranja (`u13b3-ia-sempre-a-laranja`); a frase deixou de precisar da palavra.
- **Testes:** `cli/test/r476-turmas-pelo-ia.test.js` (6), vermelhos antes do código; 6 de 6 mutantes vermelhos.
- **Corrido:** `npm run check`, `npm --prefix cli test` (1484), `node scripts/cobertura.js --cli` (54 OK). **Não corrido:** o CI, a CLI no Terminal do dono (G-24).

## Round 475 — o agendador avisa quando o código no disco mudou depois de arrancar (D399, item 1) (v2.0.475)

- **Para quê (D399, item 1, aceite com `ok`):** no Mac do dono corria um agendador arrancado com código antigo. À hora H ele lança o `inscrever.js` que está no disco: se o projeto foi atualizado entretanto, as duas versões misturam-se, e ninguém era avisado.
- **Feito (núcleo):** `src/versaoNoDisco.js` lê o `APP_VERSION` do texto do `version.mjs` (um `import` ficaria em cache) e cria a vigia da versão. O `agendar.js` guarda a versão do arranque, escreve «Versão X.» a seguir à linha do lock e põe `versaoApp` no estado do agendador; em cada ponto de controlo (T-60, T-10, T-2) compara-a com a do disco. Se mudou: uma linha no registo por ponto, `versaoNoDisco` no estado e um só push («o agendador corre uma versão antiga: para e arranca de novo»). Só avisa: não muda o veredicto do ponto, não recusa, e um push que falha não rebenta o ponto. A lista branca de `src/estadoAgendador.js` aceita os dois campos.
- **Feito (CLI):** `cli/src/dados-reais.js` compara o `versaoApp` do estado com a versão instalada (lida do disco da mesma maneira). Com o agendador à espera (arranque, espera, pontos) e outra versão instalada, o ecrã diz «VERSÃO ANTIGA», as duas versões e «para-o e arranca-o de novo antes da hora H». Uma verificação falhada (vermelho) ganha ao aviso; a inscrever, terminado ou parado, nada muda; um agendador anterior à R475 (sem `versaoApp`) não dá aviso.
- **Item 4 da D399 (rodar o log):** já existia desde a C4.1 (`src/rotacaoLog.js`, no arranque do agendador, acima de 5 MB); com a R473 um agendador à espera escreve ~48 linhas por dia. Nada a fazer; registado na D399.
- **Testes:** `test/r475-versao-no-disco.test.js` (8) e `cli/test/r475-versao-antiga.test.js` (5), vermelhos antes do código. 15 de 15 mutantes vermelhos (comparar sem a versão, push a cada ponto, push que rebenta, estado sem a versão do disco, ler o grupo errado, tirar o campo da lista branca, não chamar a vigia no ponto, CLI sem comparar, aviso a tapar o vermelho, CLI sem a versão do disco por omissão, entre outros).
- **Corrido:** `npm run check`, `npm --prefix cli test` (1478), `node scripts/cobertura.js --cli` (54 ficheiros OK). **Não corrido:** o CI, um agendador a sério (a vigia só corre nos pontos de controlo, perto da hora H), o Mac do dono.

## Round 474 — revisão das regras: a regra 2 fecha só as credenciais (D396 a D398) (v2.0.474)

- **Para quê (pedido do dono, «vamos ver a regra 2 e as outras regras do projeto que vinham do chicla»; aceite com `ok`):** a regra 2 fechava ao agente os logs, os estados, o `config.json` e as capturas, e travou o diagnóstico do agendador antigo na R472 sem proteger nada que fechar as credenciais não proteja.
- **Feito:** a guarda (`scripts/claude-guarda.js`) passa a travar só o `.env`, qualquer `.env.*` menos o `.env.example` (antes não apanhava o `.env.local`), e o `auth.json`; a lista `deny` de `.claude/settings.json` fica com os mesmos dois ficheiros. No `CLAUDE.md`: a regra 2 reescrita (ler os ficheiros de diagnóstico para diagnosticar, citar só o necessário, nunca no git nem nos zips; a regra de privacidade do produto, citada no código como «regra 2», não muda); a regra 5 perde a nota histórica das R194/R195; o §1 diz que uma tarefa sem decisões abertas começa logo. A regra 1, o chicla e as «Instructions» do ficheiro de estado ficam como estão (D397). No ROADMAP: D396 a D398 e a D399 (as seis melhorias aceites antes, uma por ronda a partir da R475).
- **Testes:** `test/claude-guarda.test.js` (credenciais travadas, diagnóstico livre, `.env.local` travado, `.env.example` livre) e `test/claude-inicio.test.js` (a lista `deny` é exatamente as duas credenciais); vermelhos antes do código. 6 de 6 mutantes vermelhos (tirar o `auth.json`, tirar o `.env`, esquecer o `.env.*`, travar o `.env.example`, voltar a travar os logs, voltar a travar as capturas).
- **Corrido:** `npm run check`. **Não corrido:** `npm --prefix cli test` (a `cli/` não mudou), o CI. A cópia do projeto no Mac do dono continua com a regra antiga até ser atualizada.

## Round 473 — com a hora H longe, a linha «Faltam» escreve-se de 30 em 30 minutos (decisão 3 da R471) (v2.0.473)

- **Para quê (decisão 3, aceite com `ok`):** à espera da hora H, o agendador escrevia «Faltam N minutos. A verificar de novo em 30s...» de 30 em 30 segundos. Com a hora H a 62 dias eram cerca de 2900 linhas por dia sem nada de novo, e o `agendador.log` do dono já tinha 650 KB.
- **Feito:** em `esperarAte` (`src/agendar.js`), com a hora H a mais de uma hora, a linha só se escreve na primeira volta e depois a cada 30 minutos (`INTERVALO_DA_CONTAGEM_LONGE_MS`, medido no relógio monótono). A verificação continua de 30 em 30 segundos, e por isso o salto do relógio continua a ser apanhado na volta seguinte. A menos de uma hora nada muda: uma linha a cada 30 segundos e, no último minuto, segundo a segundo. Para o teste, `esperarAte` aceita `dormir` (por omissão o `setTimeout` de sempre). Com a hora H a 62 dias passam a ser 48 linhas por dia.
- **Nota:** a regra da R472 que conta como vivo um log escrito há menos de 2 minutos só se usa quando não há estado (agendadores antigos, que escrevem de 30 em 30 segundos); um agendador desta versão escreve o estado e não depende dela.
- **Testes:** `test/r473-contagem-espacada.test.js` (4; antes do código, sem a espera injetável, o teste ficava à espera a sério e não acabava). 8 de 8 mutantes vermelhos, entre eles voltar a escrever a cada volta.
- **Corrido:** `npm run check` (1405). **Não corrido:** `npm --prefix cli test` e a cobertura da `cli/` (a `cli/` não mudou), o CI, um agendador a sério no Mac, o site real.

## Round 472 — a CLI deixa de dizer «sem corrida em curso» com um agendador vivo sem estado (decisão 2 da R471); o agendador antigo do dono parado (decisão 1) (v2.0.472)

- **O que o dono viu:** no Mac, o ecrã principal dizia «SEM DADOS» e «sem corrida em curso», e a CONSOLA, logo por baixo, mostrava duas linhas «Faltam … minutos» a chegar.
- **A causa:** um agendador arrancado a 29 de novembro na pasta `inforestudante-bot` (que depois mudou de nome para `Sniper`), com o código desse dia em memória. Escrevia o `agendador.log` de 30 em 30 segundos, mas a CLI não encontrava um `agendador.estado.json` legível, e sem estado dizia sempre que não havia corrida.
- **Decisões (o dono disse `ok`):** **1 feita:** o agendador antigo (PID 25271, e o `caffeinate` 25279) foi parado com SIGTERM no Mac do dono; nenhum dos dois ficou a correr. **2 feita:** esta ronda. **3:** a próxima ronda.
- **Feito (decisão 2):** sem estado legível mas com um agendador vivo, o ecrã diz «SEM ESTADO · Há um agendador a correr sem estado», e o subtítulo diz que é de uma versão antiga e que deve ser parado e arrancado de novo. O REGISTO mostra as linhas do log em vez de «sem corrida em curso», e a tecla q diz «sair (o bot continua)». Um agendador conta como vivo quando o lock tem um PID a correr (`agendadorAtivo` do núcleo, só leitura; o subtítulo diz o PID) ou quando a última linha datada do log tem menos de 2 minutos (`REGISTO_VIVO_MS`); uma data no futuro não conta. Sem nenhum dos dois, fica «SEM DADOS» como antes. `lerDadosReais` ganha `caminhoLock`.
- **Testes:** `cli/test/r472-agendador-sem-estado.test.js` (6; 5 vistos a falhar antes do código, o 6.º, a data no futuro, já passava). 10 de 10 mutantes vermelhos (um sobrevivia e ganhou caso: a última linha do log sem data).
- **Corrido:** `npm --prefix cli test` (1473), `node scripts/cobertura.js --cli` (54 no limiar), `npm run check` (1401). **Não corrido:** o CI, a CLI no Terminal.app do dono com esta versão, o site real.

## Round 471 — decisões 29 e 30 aceites; a ajuda («?») só promete «o bot continua» com o bot a correr (v2.0.471)

- **Decisões (o dono disse `ok`):** **29 aceite e feita**; **30 aceite**: o iA não escreve `vagasVistas` por agora (antes da abertura a página quase nunca mostra as vagas).
- **29, o problema:** o ecrã da ajuda dizia «q sair (o bot continua)» mesmo sem bot a correr. Foi notado na R463; a Beta E1 tinha corrigido só o rodapé.
- **Feito:** `teclasDaAjuda`, `EcraAjuda` e o painel largo recebem `botACorrer` (por omissão `true`, como antes: as demonstrações sem o campo mostram um bot a correr). A App passa-lhe o mesmo `botACorrerDe(estado)` do rodapé. Sem bot, a tecla q diz «sair».
- **Testes:** `cli/test/r471-ajuda-sem-bot.test.js` (3: a função, o ecrã a 80×24 e a 140×40, e a App com o «?»; vistos a falhar antes do código). 5 de 5 mutantes vermelhos.
- **Corrido:** `npm run check` (1401), `npm --prefix cli test` (1467), `node scripts/cobertura.js --cli` (54 no limiar). **Não corrido:** o CI, um terminal real, um Mac, o site real.

## Round 470 — beta F4: o critério de «beta estável» e o percurso do aluno novo numa pasta vazia (decisão 25); fase F feita (v2.0.470)

- **Para quê (decisão 25):** saber quando parar e passar ao site, por critérios que se verificam e não por impressão.
- **O percurso do aluno novo (critério 6):** `test/beta-f4-aluno-novo.test.js`, no `npm run check`. Numa pasta temporária vazia: as credenciais pela função do ecrã das credenciais (`escreverCredenciais`, a partir do `.env.example`); o iA contra o mock com os três passos que a CLI lança (`--listar`, `--ucs … --preferencias …`, `--aplicar --hora-h …`), que escreve o `config.json`; o plano do ecrã «Dia D» fora do macOS, que manda `npm run inscrever-agora`; e esse comando, resolvido pelo `package.json`, em simulação até as 5 UCs ficarem prontas a gravar. As credenciais dos filhos vêm do `.env` escrito, não do ambiente; o teste confere que a raiz do projeto fica igual (`git status`). Fica de fora o `npm ci` e o desenho dos ecrãs. O código do percurso já existia: o teste passou à primeira, e a prova de que morde são 4 de 4 mutantes vermelhos (o Dia D a mandar `npm run agendar`, o bot sem `dotenv`, as credenciais sem utilizador, e um ficheiro escrito na raiz do projeto).
- **O critério (secção 6):** `docs/BETA-ESTAVEL.md` e `node scripts/beta-estavel.js`, que diz «cumpre»/«FALTA» por critério (1 as fases A a F no C7; 2 o check, a suite e a cobertura da `cli/`; 3 o `ensaio-caos`, com o ensaio de mudanças e o universo sintético já no check; 4 o antes e depois de `docs/MEDIR-ABERTURA.md`; 5 as garantias; 6 o percurso do aluno novo), lista sempre G-24, G-29 e o nome da versão como «do dono», e corre os comandos com `DRY_RUN=true`. `test/beta-f4-beta-estavel.test.js` (4, das partes puras): o código foi escrito antes do teste, por isso a prova são 10 de 10 mutantes vermelhos (um sobrevivia e ganhou caso). README aponta para os dois documentos; o script entrou no `tsc` estrito.
- **Fase F feita:** ROADMAP C7 com «F4 ✅ R470 (fase F feita)».
- **Corrido:** `node scripts/beta-estavel.js` (os 6 critérios verificáveis cumprem-se: check 1401, `cli/` 1464, cobertura da `cli/` 54 no limiar, ensaio-caos com 4 UCs; os 3 do dono ficam por fazer), que inclui `npm run check`, `npm --prefix cli test`, `node scripts/cobertura.js --cli` e `npm run ensaio-caos`. **Não corrido:** o CI, um Mac (G-24, G-29), Windows, um terminal real, o site real.

## Round 469 — beta F3: `docs/GARANTIAS.md`, cada promessa com o seu teste, verificado no check (decisão 12) (v2.0.469)

- **Para quê (decisão 12):** ter a garantia que se pode mostrar: o que o Sniper promete, e a prova de cada promessa, sem que uma promessa fique esquecida quando um teste muda de nome ou é desligado.
- **Feito:** `docs/GARANTIAS.md` com 15 promessas (G1 a G15): por omissão nada se grava; nem o agente nem o CI gravam a sério; incerto não é falhado e nunca se regrava às cegas; só se grava com uma turma marcada; uma conta, uma sessão, um agendador; o confirmado não se repete; a configuração só muda com o «sim» e fica cópia; NO-GO sem condições seguras; segredos mascarados e ficheiros privados a 0600; nada teu vai para o git ou um zip; páginas reais só anonimizadas; o iA não inventa nem favorece a ordem da página; alerta «faz à mão» quando o site muda; a ordem das UCs é tua; ensaio e medição sem site real. Cada uma aponta para 1 a 4 testes já existentes, pelo título exato. O documento diz também o que não promete (a vaga; o site real no dia D).
- **A verificação:** `scripts/garantias.js` (`lerGarantias`, `testesDoFicheiro`, `problemasDasGarantias`; à mão, `node scripts/garantias.js`) e `test/beta-f3-garantias.test.js`, que corre no `npm run check` e falha com uma promessa sem prova, um ficheiro ou título que não existe, um teste com `skip`/`todo`, um número repetido, ou uma prova da `cli/` (que o check não corre). README (Segurança) aponta para o documento; o script entrou no `tsc` estrito.
- **Testes:** 5 (vistos a falhar sem o módulo). 15 de 15 mutantes vermelhos, entre eles desligar um teste a sério (`sequencial.test.js`), mudar o nome de outro (`capturar.test.js`) e encurtar um título no documento (dois sobreviviam e ganharam casos: aspas escapadas e título exato).
- **Corrido:** `npm run check` (1396). **Não corrido:** `npm --prefix cli test` e a cobertura da `cli/` (não mudaram), o CI, o site real.

## Round 468 — beta F2: ordem das UCs por escassez, como opção (decisão 4) (v2.0.468)

- **Para quê (decisão 4, P14 em `docs/DESIGN-iA.md`):** poder tentar primeiro as UCs com mais risco de esgotar, sem tirar ao aluno a ordem da lista, que pode ser a sua prioridade.
- **Feito:** `src/ordemDasUCs.js` (`ordenarUCs`, `sinalDeEscassez`, `linhaDaOrdem`). Com `"ordemDasUCs": "escassez"` no `config.json` o bot tenta primeiro as UCs com menos `vagasVistas` (um inteiro opcional em cada UC) e, sem esse número, as que têm menos turmas aceites (numa UC com perfis, o tipo com menos); empates mantêm a ordem da lista. Por omissão (ou com `"lista"`, ou com um valor desconhecido) nada muda. A ordem das turmas dentro de cada UC nunca muda. O `inscrever.js` ordena antes do round-robin e escreve no registo «Ordem por escassez (ordemDasUCs): …». O `validarConfig` aceita só `lista` e `escassez`, e `vagasVistas` só como inteiro ≥ 0. README, `config.example.json` (`"ordemDasUCs": "lista"`) e P14 atualizados.
- **Não feito, de propósito:** o iA não escreve `vagasVistas`. Tentei: partia 10 testes que fixam a config da proposta, e antes da abertura a página quase nunca mostra as vagas (estado «sem-coluna»), por isso o número raramente existiria. Capacidade e histórico local (P18) ficam por fazer.
- **Testes:** `test/beta-f2-ordem-por-escassez.test.js` (7; vistos a falhar sem o módulo). Um deles corre o mock e o bot a sério, em simulação, e verifica que a primeira UC visitada é a de menos vagas (a primeira pronta depende de quando o mock abre, no meio da volta, e não serve de prova). 12 de 12 mutantes vermelhos (dois sobreviviam e ganharam casos). `correrUmaVez` (F1) aceita `maisConfig` e `porUC`. O módulo entrou no `tsc` estrito.
- **Corrido:** `npm run check` (1391). **Não corrido:** `npm --prefix cli test` e a cobertura da `cli/` (a `cli/` e o `package.json` não mudaram), o CI, o site real.

## Round 467 — beta F1: `npm run medir-abertura`, só contra o mock (decisão 5); limiar de `ecra-dia-d.js` (decisão 28) (v2.0.467)

- **Decisão 28 (aceite pelo dono com `ok`):** o limiar de ramos cobertos de `cli/src/ecra-dia-d.js` desce de 28 para 24 (o ficheiro só tem 26 ramos desde a R466). Com isso a cobertura da `cli/` volta a verde.
- **Para quê (decisão 5):** ter o ganho da fase B em números, e uma forma de o repetir em cada versão.
- **Feito:** `npm run medir-abertura [--vezes N]` (`src/medir-abertura.js`, `src/medir-abertura-cli.js`). Arranca o mock numa porta livre de 127.0.0.1 e o `inscrever.js` a sério numa pasta temporária com uma configuração própria (as três UCs do mock com TP1), e mede, pelo registo do bot, quando cada UC foi detetada e quando ficou pronta a gravar (a checkbox marcada e o «[DRY RUN] Não cliquei»), em ms depois da abertura; com várias corridas dá a mediana. Escreve o resumo no ecrã e em `outputs/medir-abertura-<dia>.txt`.
- **Garantias:** o filho corre com um ambiente mínimo (não herda o teu `DRY_RUN`, as credenciais nem o ntfy) com `DRY_RUN=true`, `HEADLESS=true`, o mock em 127.0.0.1 e credenciais falsas; o estado e os locks ficam na pasta temporária, que não tem `.env` e é apagada no fim; nada novo aparece na raiz do projeto.
- **Medido (depois), 3 corridas, mediana:** a 1.ª UC pronta a gravar a +665 ms da abertura, as três a +1814 ms. O «antes» é a medição à mão da R440 (0,25 a 1,5 s até a 1.ª ser detetada, com 2 s perdidos numa pausa fixa). Ficou em `docs/MEDIR-ABERTURA.md`, com o aviso de que o mock não é o site.
- **Testes:** `test/beta-f1-medir-abertura.test.js` (7; vistos a falhar sem o módulo), um deles corre o mock e o bot a sério. 12 de 12 mutantes vermelhos (dois sobreviviam e ganharam casos). O script entrou nos `EXCLUIDOS` da paleta (D104) e os dois ficheiros no `tsc` estrito.
- **Corrido:** `npm run check` (1384), `npm --prefix cli test` (1464), `node scripts/cobertura.js --cli` (54 no limiar), `npm run medir-abertura` (3 corridas, mock). **Não corrido:** o CI, o site real (a medição é só do mock, de propósito).

## Round 466 — corrige a R464: fora do macOS o dia D é o `inscrever-agora`, não o `agendar` (v2.0.466)

- **O erro da R464:** o guia «Como vai correr no dia D» mandava correr `npm run agendar` fora do macOS. Mas o agendador só corre no macOS: `src/hostGuard.js` só tem o adaptador `darwin` e nos outros sistemas dá «NO-GO: host sem condições seguras» e não inscreve (`docs/PLANO-VARIOS-SISTEMAS.md`, S4 e S5 por fazer). Um aluno em Linux ou Windows que seguisse o guia ficava sem inscrição. Também dizia se «o agendador está a correr», o que fora do macOS diria sempre «não». Encontrado ao preparar a fase F (o teste C5.4h1 diz «no Linux recusa sempre»).
- **Corrigido:** o guia manda arrancar a inscrição à mão com `npm run inscrever-agora` (entra e espera pela abertura até `timeoutEsperaMinutos`, 20 por omissão), numa janela de 15 a 5 minutos antes da abertura do próximo alvo (com o dia; a janela pode passar a meia-noite), e diz que sem o agendador não há os pontos de controlo de antes da hora e que convém um ensaio uns dias antes. A linha «o agendador está a correr» saiu (o `inscrever-agora` não escreve o estado que a CLI lê).
- **Também corrigido (vinha de antes):** o fim do iA, com a gravação real armada e sem a automação, dizia «corre npm run agendar bem antes da hora H». Esse caso só acontece sem a automação oferecida (fora do macOS, ou sem alvo válido), e agora aponta para o guia: «Configurações › Automação diz como arrancar a inscrição no dia D».
- **Testes:** `cli/test/beta-e4-dia-d-fora-do-mac.test.js` reescrito para o comando, a janela, a meia-noite e o guia sem verificação (5 vistos a falhar antes do código); um teste da A6d (`a6d-resultado-de-armar-e-textos`) passou a pedir o guia em vez do `agendar`. 17 de 17 mutantes vermelhos.
- **Correção da R465:** o texto novo da entrada Turmas em `cli/src/mapa-ecras.js` escrevia «iA» sem a peça (regra U13b3) e partia um teste da `cli/`; foi mudado depois de a suite ter corrido e a R465 fechou sem o ver. Reescrito sem a palavra (o mesmo em `docs/DESIGN-CLI.md`).
- **Cobertura da `cli/` VERMELHA num ficheiro:** `cli/src/ecra-dia-d.js` tem agora 26 ramos (saíram os da verificação) e o limiar escrito na R464 pede 28 cobertos; cobre 24. Baixar um limiar é mudar uma regra e pede o `ok` do dono: não o baixei (decisão 28).
- **Corrido:** `npm run check` (1377), `npm --prefix cli test` (1464), `node scripts/cobertura.js --cli` (**vermelho só em `ecra-dia-d.js`, 24 < 28**). **Não corrido:** o CI, Linux e Windows a sério (o `inscrever-agora` fora do macOS não foi corrido aqui contra o site), o site real.

## Round 465 — beta E5: um só caminho para as turmas, o iA (decisão 23, U7) (v2.0.465)

- **Para quê:** havia dois caminhos para as turmas. Configurações › Turmas abria a escolha da proposta do `configurar` antigo (que propõe `PREENCHER` para o aluno completar e, sem proposta, mandava correr o `configurar`), e o iA (`i`) propõe as turmas já escolhidas. Para um aluno novo eram dois botões para a mesma coisa, com resultados diferentes.
- **Feito:** com o iA, a linha Turmas das Configurações diz «propor com o iA» (o iA na peça laranja) e o Enter abre o iA (o aviso com o «sim»; abrir não lança nada). O painel diz «Enter abre o iA: lê as tuas UCs e propõe as turmas.» e «À mão (avançado): npm run configurar, fora desta CLI.» Sem o iA, perto da hora H, ou vindo do próprio iA (o controlo manual da A7, onde abrir o iA outra vez andaria em círculo), fica como antes. O README marca o `npm run configurar` como avançado.
- **Mapa de ecrãs:** a entrada Turmas de `cli/src/mapa-ecras.js` e de `docs/DESIGN-CLI.md` diz quando a linha abre o iA.
- **Testes:** `cli/test/beta-e5-turmas-pelo-ia.test.js` (6; os 4 primeiros vistos a falhar antes do código). Mudado de propósito: a segunda metade de um teste da C5.5g-2c (`c55g2c-trilho-do-ia`), que esperava «ESTADO › TURMAS» pelas Configurações e agora espera o iA. 10 de 10 mutantes vermelhos (com os testes da A7 e da C5.5g-2c).
- **A fase E está feita** (decisões 24, 22 e 23).
- **Corrido:** `npm run check` (1377), `npm --prefix cli test` (1464), `node scripts/cobertura.js --cli` (54 ficheiros no limiar). **Não corrido:** o CI, terminais reais, o site real.

## Round 464 — beta E4: «Como vai correr no dia D» fora do macOS (decisão 22, U6) (v2.0.464)

- **Para quê:** fora do macOS as Configurações diziam «Automação · indisponível» e «Não há agente neste sistema» (jargão), e só no fim do iA aparecia «corre npm run agendar bem antes da hora H». O aluno não sabia que tem de deixar um terminal aberto com o computador acordado, nem quando começar.
- **Feito:** um ecrã novo, «Como vai correr no dia D» (`cli/src/ecra-dia-d.js`), que abre com Enter na linha Automação das Configurações quando não há o agente do macOS (a linha diz «como vai correr no dia D»). Diz o comando (`npm run agendar` num terminal na pasta do Sniper), até quando o correr (uma hora antes da abertura do próximo alvo que ainda não passou, com o dia; à meia-noite e meia é na véspera; sem alvos, «pelo menos uma hora antes»; com todos passados, que já passou), a corrente e a suspensão (com o sítio certo em Windows), que não se fecha o terminal, e se o agendador já está a correr (o `botACorrer` da E1). Só leitura: não instala, não lança nem escreve nada. Esc volta às Configurações e `q` sai. No macOS fica a Automação de sempre; no `--demo`, «indisponível».
- **Entrada:** fora do macOS a App recebe só os alvos (dia e hora, D173) para o guia, e não a automação.
- **Mapa de ecrãs:** o «Dia D» entrou em `cli/src/mapa-ecras.js`, no quadro de `docs/DESIGN-CLI.md` e no teste dos títulos da janela (D196).
- **Testes:** `cli/test/beta-e4-dia-d-fora-do-mac.test.js` (11; vistos a falhar sem o módulo). 15 de 15 mutantes vermelhos (um sobrevivia, a ordem dos alvos, e ganhou o caso). O limiar de cobertura do ficheiro novo entrou em `cobertura.limiares.json`; só esse (o `--escrever` subiria 54 de uma vez, e não é desta ronda).
- **Corrido:** `npm run check` (1377), `npm --prefix cli test` (1458), `node scripts/cobertura.js --cli` (54 ficheiros no limiar). **Não corrido:** o CI, Linux e Windows a sério (o guia foi visto só em testes), o site real. A automação para Linux e Windows (`docs/PLANO-VARIOS-SISTEMAS.md`) continua para depois do site.

## Round 463 — beta E3: a 80×24 sem frases cortadas e com o «c» quando cabe (decisão 24, U11) (v2.0.463)

- **Para quê:** a 80×24, a medida mais comum, a ajuda cortava duas frases a meio («quando o bot verifica o que precis…», «nunca conta…») e o rodapé do estado nunca mostrava «c configurações» (R181, D188: não cabia ao lado de «q sair (o bot continua)»).
- **Feito:** as duas frases da ajuda cabem nas 78 colunas («T-60, T-10 e T-2: os minutos antes da hora H em que o bot verifica tudo.» e «· sem dados, por verificar (nunca conta como certo)»). O rodapé do estado põe a `c` sempre que cabe: sem lugar saem primeiro o `↑↓` e depois a `c` (a ajuda diz as duas), e a saída nunca se corta. Desde a E1 o «q» só diz «(o bot continua)» com o bot a correr, por isso um aluno novo, sem bot, vê «c configurações» a 80 colunas.
- **Testes:** `cli/test/beta-e3-80x24.test.js` (4; vistos a falhar antes do código): a ajuda a 80×24 sem nenhum «…», o rodapé com e sem bot, e nenhuma combinação de largura, compacto, bot e alvos passa da largura nem perde o «q». 6 de 6 mutantes vermelhos.
- **Visto e não mexido:** a lista de teclas da ajuda ainda diz «q sair (o bot continua)» mesmo sem bot; fica para a próxima ronda da fase E.
- **Corrido:** `npm run check`, `npm --prefix cli test` (1447), `node scripts/cobertura.js --cli` (53 ficheiros no limiar). **Não corrido:** o CI, terminais reais (Terminal.app, iTerm, Windows), o site real.

## Round 462 — beta E2: as boas-vindas dizem o que é preciso e o ensaio sem jargão nem sem turmas (decisão 24, U12 e U13) (v2.0.462)

- **Para quê:** as boas-vindas diziam «Escolhes as turmas, por ordem de preferência», mas quem as propõe é o Sniper, e não diziam o essencial do dia D (U12). O aviso do ensaio falava de ficheiros (`auth.json`, `teste-fluxo-….log`, «lê o config.json (que esta CLI não lê)») e o ensaio abria-se sem turmas nenhumas, onde falharia (U13).
- **Feito (U12):** «Como funciona» diz «1. O Sniper lê as tuas UCs e propõe as turmas; tu confirmas com «sim».»; «O que vais precisar» junta o computador ligado e acordado à hora de abertura e a app ntfy no telemóvel (opcional). As páginas de texto continuam sem o nome do iA (D313), e cabem a 80×24.
- **Feito (U13):** o aviso do ensaio diz «com a tua conta» (sem o `.env`) e «Ensaia as tuas turmas e guarda nesta pasta um registo e capturas de ecrã»; sem turmas (o «há UCs?» da E1 é falso) o ensaio fica bloqueado com o caminho: Esc e i (com o iA) ou Esc e t (sem ele). Com turmas, ou sem saber, o bloqueio é o de antes.
- **Correção da E1:** o «há turmas?» só se lia no arranque, por isso depois de o iA escrever as turmas o painel continuava a pedir o i. A App recebe agora também o leitor (`lerTemTurmas`) e relê-o a cada mudança de ecrã e no `e`.
- **Testes:** `cli/test/beta-e2-boas-vindas-e-ensaio.test.js` (12; 8 vistos a falhar antes do código, e um que passava sem medir nada, porque o Esc no estado fecha a app, foi corrigido para passar pelo ensaio e voltar); mais um na E1 (a entrada passa o leitor). 13 de 13 mutantes vermelhos. Mudados: o teste C5.5j-3b (o ensaio já não tem nenhuma frase com os nomes dos ficheiros; antes tinha a a3) e o `navegacao-ctrl-c` (injeta `lerTemTurmas`, para o ensaio não depender da configuração da máquina onde corre).
- **Corrido:** `npm run check` (1377), `npm --prefix cli test` (1443), `node scripts/cobertura.js --cli` (53 ficheiros no limiar). **Não corrido:** o CI, macOS/Windows, o site real.

## Round 461 — beta E1: o próximo passo depois das boas-vindas e o «q» honesto (decisão 24, U4 e U10) (v2.0.461)

- **Para quê:** um aluno novo que fecha as boas-vindas fica no ecrã principal sem saber o que fazer (U4), e o rodapé dizia «q sair (o bot continua)» mesmo sem bot nenhum a correr (U10).
- **Feito (U4):** a CLI vê, só pela existência de UCs na configuração (`lerTemUCs` em `cli/src/automacao.js`: ausente conta como «sem turmas», ilegível como «não sei» e não se diz nada), se o aluno ainda não tem turmas. Nesse caso a ajuda do ecrã principal diz «Próximo passo: carrega em i para ler as tuas UCs e propor as turmas.» (`proximaAjuda`, com `semTurmas`; nunca em demonstração), e o resumo ao sair aponta o mesmo caminho em vez de um passo genérico (`proximaAcao` em `cli/src/resumo-ao-sair.js`).
- **Feito (U10):** o estado real ganha `botACorrer` (fase ativa e não parado; sem dados é falso) e o rodapé diz só «q sair» quando não há bot; com bot (ou sem a informação, por segurança) mantém «q sair (o bot continua)».
- **Correção da R460:** a R460 disse «Não corrido: a `cli/` (não mudou)», mas o script novo `compatibilidade` no `package.json` partia o teste da paleta (D104: todo o script tem de estar classificado). Ficou nos `EXCLUIDOS` de `cli/src/paleta.js` (lê a conta real, como `autopiloto` e `ler-plataforma`). Daqui em diante, mudar o `package.json` corre também a suite da `cli/`.
- **Testes:** `cli/test/beta-e1-proximo-passo.test.js` (8; vistos a falhar antes do código). 15 de 15 mutantes vermelhos. A frase não diz «iA» por extenso porque o teste U13b3 pede a peça laranja para isso; o painel já se chama iA.
- **Corrido:** `npm run check` (1377), `npm --prefix cli test` (1430), `node scripts/cobertura.js --cli` (53 ficheiros no limiar). **Não corrido:** o CI, macOS/Windows, o site real.

## Round 460 — beta D8: relatório de compatibilidade anonimizado (decisão 16) (v2.0.460)

- **Para quê:** aprender formas novas do site com os alunos da beta sem quebrar a regra 3 (dados reais só entram anonimizados).
- **Feito:** `npm run compatibilidade` (`src/compatibilidade-cli.js`) lê a conta como o iA (só leitura; recusa se o agendador estiver ativo; nunca escreve a proposta nem a configuração) e escreve `outputs/compatibilidade-<dia>.txt`. O relatório (`src/compatibilidade.js`) diz, por UC numerada («UC 1», pela ordem da lista): se a página se leu, quantas turmas, a forma dos códigos (`TPN`, `T/TPN`: maiúsculas até 4 seguidas, números como `N`, minúsculas como `a`, o resto como `?`, no máximo 24 caracteres), os estados, quantas têm id e horário; depois as formas que o Sniper não conhece, os avisos do leitor, o estado da proposta e as UCs de fora com o motivo. Não leva nomes, códigos de UC, docentes, ids nem horários.
- **Falha fechado:** antes de escrever, um guarda procura no texto todos os nomes e códigos de UC, docentes e ids do retrato, números com 5 ou mais dígitos e emails; se achar algum, não escreve nada e diz só o tipo do problema.
- **Documentação:** o README ganha a D8 e também a D7, que tinha ficado de fora na R459 (a sobreposição inevitável e o `--aceitar-sobreposicoes`); `docs/OUTRO-ALUNO.md` diz quando correr o relatório e a quem o enviar.
- **Testes:** `test/beta-d8-compatibilidade.test.js` (6; vistos a falhar sem o módulo): contra as fixtures reais (regra 3), uma propriedade sobre 150 universos sintéticos (conta todas as turmas, nenhum valor do universo no texto) e o guarda. Um e2e contra o mock em `test/beta-d5-ia-contra-o-mock.test.js` (o comando só escreve em `outputs/`). 18 de 18 mutantes vermelhos.
- **Corrido:** `npm run check`. **Não corrido:** a `cli/` (não mudou), o CI, o site real (o relatório de um aluno real é do dono).

## Round 459 — beta D7: propor com sobreposição inevitável, com um «sim» próprio (decisão 14) (v2.0.459)

- **Antes:** quando nenhuma combinação de turmas evitava sobreposições (comum com UCs de dois anos), o iA recusava a proposta e não havia caminho; nos 150 universos sintéticos, 7 ficavam assim.
- **Feito:** `propostaDeTurmas` ganha `aceitarSobreposicoes`. A sobreposição é **inevitável** quando a procura foi completa (o otimizador põe as sobreposições antes de tudo, por isso são o mínimo possível) e é só entre turmas da proposta: uma sobreposição com uma hora indisponível, com o `.ics` ou com uma turma já inscrita nunca se aceita. Sem o «sim» próprio nada muda: recusa e não escreve, mas a proposta traz `inevitavel` e o texto diz «Não há nenhuma combinação sem sobreposições: procurei todas.», que se pode aceitar com um «sim» só para isso, e que aulas sobrepostas podem ir contra as regras da faculdade. Com o «sim» (`npm run autopiloto -- --aceitar-sobreposicoes`), a proposta escreve-se e lista cada «Sobreposição aceite», com «confirma com a tua faculdade que é permitido».
- **CLI:** quando o núcleo diz que é inevitável, o ecrã da proposta pede «Escreve sim e carrega em Enter para aceitar estas sobreposições», com o rodapé «Enter aceita (só com sim) · Esc volta sem escrever». Com «sim» propõe outra vez (as mesmas UCs e preferências, mais `--aceitar-sobreposicoes`) e segue para o «sim» da configuração, que continua à parte. Outra resposta não faz nada. As frases cabem em 80 colunas (a primeira versão cortava o aviso a 110).
- **Testes:** `test/beta-d7-sobreposicao-inevitavel.test.js` (8, um deles de propriedade: nos universos sem horário possível, a proposta aceite tem o mínimo de sobreposições de uma força bruta independente), `cli/test/beta-d7-sobreposicao-inevitavel.test.js` (6) e um e2e no mock com `MOCK_UNIVERSO=68` (`test/beta-d5-ia-contra-o-mock.test.js`). Vistos a falhar antes, menos os que protegem o que não muda. `cli/test/autopiloto.test.js` conta o campo novo do resumo. 17 de 17 mutantes vermelhos.
- **Corrido:** `npm run check`, `npm --prefix cli test` e a cobertura da CLI. **Não corrido:** o CI, o site real.

## Round 458 — beta D6: o formato de turma «T/TP» (decisão 17) (v2.0.458)

- **Decisão 17 (só o que o universo mostrar):** o formato novo é o «T/TP» da fixture real 08-estatistica (T/TP1 a T/TP4). O universo sintético (`mock/universo.js`) passa a mostrá-lo: metade das UCs que sorteiam T e TP juntam-nos num só tipo «T/TP», sozinho ou com PL e OT, e nunca ao lado de T ou TP, como no site real.
- **O que o universo apanhou:** uma UC com T/TP e outro tipo ficava de fora do iA («tipo-sem-perfil»); os perfis do `config.json` recusavam o tipo «T/TP»; o `configurar` avisava que não cabia. E um defeito do dia D, fora do iA: a lista de inscrições lia «T/TP1» como «TP1» (`[A-Z]+\d+`), por isso numa UC só de T/TP com a turma já gravada o bot via «TP1» fora das opções e desistia da UC (`inscrever.js`, reconciliação antes da primeira gravação), e `codigoDoPerfilNaLista` dava «TP1» ao perfil TP.
- **Feito:** `src/turmaNaLista.js` guarda o formato num sítio só: `TIPO_DE_TURMA` (letras maiúsculas, às vezes juntas por «/») e `codigosNoTexto` (códigos inteiros). Usam-nos `proposta.js`, `config.js` (perfis), `configurar.js` (aviso) e `inscrever.js` (lista). A regra D26 (uma turma fora das opções na lista trava a gravação) fica igual. Fora do âmbito (o universo não o mostra): uma UC com T/TP e TP ao mesmo tempo; `regexTextoIsolado` aceitaria «TP1» dentro de «T/TP1».
- **Testes:** `test/beta-d6-formatos-de-turma.test.js` (8; 7 vistos a falhar antes, o 8.º protege a regra D26), com a fixture real 08 lida pelo leitor da página (regra 3). Três testes antigos fixavam o comportamento de antes e passam a usar um formato ainda desconhecido («T-P1») para o caso recusado (`proposta.test.js`, `configurar.test.js`, `aplicar-proposta.test.js`); o e2e do mock com `MOCK_UNIVERSO=12` aceita as linhas «T/TP». 13 de 13 mutantes vermelhos.
- **Corrido:** `npm run check` (1361 testes da raiz, e2e do mock, `tsc`, chicla). **Não corrido:** a `cli/` (não mudou), o CI, o site real.

## Round 457 — decisão 27: turmas «Sem vagas» na proposta do iA (v2.0.457)

- **O dono aceitou a decisão 27 com `ok`.** Antes, as vagas nunca decidiam: nos 150 universos sintéticos a proposta escolheu 209 turmas «Sem vagas», 106 delas com uma alternativa com vagas.
- **Feito:** em `src/proposta.js`, uma turma que a página marca «Sem vagas» (estado `sem-vagas`, só existe com a coluna «Inscrever», ou seja, com as inscrições abertas) leva um custo de 1 000 000 e o motivo «sem vagas: as outras sobrepõem-se». As sobreposições continuam a contar primeiro, por isso a turma só fica se nenhuma outra couber; entre duas «Sem vagas», as preferências voltam a decidir. Antes da abertura (`sem-coluna`) nada muda. O `src/otimizador.js` ganha `custoExtra` e `motivoExtra` por opção (nos dois caminhos: o da proposta e o oráculo). O comentário do topo da proposta deixa de dizer que as vagas nunca decidem.
- **Teste:** `test/beta-d27-sem-vagas.test.js` (5): 3 vistos a falhar antes; os outros 2 protegem o que não muda (entre duas sem vagas decidem as preferências; antes da abertura nada muda). A propriedade sobre os 150 universos: uma escolha «Sem vagas» nunca tem uma alternativa com vagas que caiba (agora há 44 dessas escolhas, todas forçadas). 5 de 5 mutantes vermelhos (um sobreviveu na primeira passagem, penalizar também antes da abertura; matou-se exigindo que o motivo não diga «sem vagas»).
- **Corrido:** `npm run check` (1353 testes da raiz, e2e do mock, `tsc`, chicla). **Não corrido:** a `cli/` (não mudou), o CI, o site real.

## Round 456 — beta, fase D5 (2.ª parte, decisão 15): o universo sintético e os testes de propriedades (v2.0.456)

- **Feito:** `mock/universo.js` gera, a partir de uma seed (determinístico), um universo de cursos: de 3 a 7 UCs, cada uma com 1 a 3 tipos de turma (T, TP, PL, OT), 1 a 6 turmas por tipo com códigos às vezes salteados, horários semanais de 1 a 3 horas de segunda a sexta, e ~15% de turmas sem vagas. Dá as UCs no formato do mock (`MOCK_UNIVERSO=<seed>` serve-as em `mock/servidor.js`) e a lista, as páginas e o feed na forma do site real, em memória.
- **Testes de propriedades** (`test/beta-d5-universo-sintetico.test.js`, 5, sobre 150 seeds): o universo é determinístico e variado; o leitor do iA (`montarRetrato`) lê tudo, sem avisos, com ids e aulas em todas as turmas; quando existe um horário sem sobreposições (verificado por força bruta, independente do otimizador; 140 de 150), a proposta acha um, com uma turma por UC e tipo, que existe, sem sobreposições; quando não existe (10 de 150), a proposta recusa e diz quais, sem config. Mais um teste em `test/beta-d5-ia-contra-o-mock.test.js`: o mock com `MOCK_UNIVERSO=12` (4 UCs, 10 tipos) e o autopiloto de ponta a ponta. As propriedades passaram à primeira (o código testado já existia), por isso foram provadas com mutantes: 7 de 8 vermelhos; o que sobreviveu muda a procura exaustiva de `otimizar()`, que é só o oráculo dos testes da P2b e a proposta não usa (o mesmo mutante no caminho que ela usa deu vermelho).
- **Achado (decisão 27, aberta):** nos 140 universos com proposta, a proposta escolheu 209 turmas que a página marca «Sem vagas», e em 106 havia uma alternativa com vagas. É o que a regra escrita diz (`src/proposta.js`: as vagas só se mostram, nunca decidem), mas na hora H uma turma «Sem vagas» falha. Não mudei nada; vai para o dono.
- **Corrido:** `npm run check` (1348 testes da raiz, e2e do mock, `tsc`, chicla; o `tsc` pediu um cast no `MOCK_UNIVERSO` do mock). **Não corrido:** `npm --prefix cli test` (a `cli/` não mudou), o CI, o site real.

## Round 455 — beta, fase D5 (1.ª parte, U14): o iA de ponta a ponta contra o mock (v2.0.455)

- **U14:** o mock gerado não tinha a forma que o leitor do iA espera; contra ele a proposta saía sempre vazia («a página da UC não abriu» em todas as UCs, que se via desde a D3). Faltavam o cabeçalho `td.subtitle` «Nome - código», a coluna «Vagas», a caixa «Ver Horário» com `name="visibilidade"` e o id da turma, e no feed o id da turma e o código da UC na descrição (era «0100» mais o tamanho do slug).
- **Feito (`mock/servidor.js`):** cada turma tem um id numérico, como no site real: é o valor da caixa do horário, da caixa «Inscrever» da mesma linha e o `id` dos eventos do feed; o «Gravar» recebe ids e o mock guarda os códigos (o resto do mock, `MOCK_INSCRITAS` incluído, continua em códigos). O cabeçalho «Nome - código» e a coluna «Vagas» (0 nas turmas sem vagas) estão como no HTML real. As aulas do feed deixam de ter datas fixas (23/11/2026 a 31/01/2027, que um dia passavam) e vão de 3 semanas antes desta segunda-feira a 12 depois.
- **Feito (D3):** «sem-pagina» diz agora «não consegui ler a página da UC» (a página pode ter aberto e não se ter lido), e o conselho acompanha.
- **Teste:** `test/beta-d5-ia-contra-o-mock.test.js` (1), visto a falhar antes: numa pasta temporária, com DRY_RUN=true, corre o `src/autopiloto-cli.js` contra o mock como a CLI o corre (`--listar`, `--ucs … --preferencias …`, `--aplicar --hora-h …`) e confere 5 UCs, 6 escolhas com horário (Tecnologias tem PL e TP), nenhuma turma sem vagas, o diff, a hora H e as preferências no config escrito. 8 de 8 mutantes vermelhos (sem o cabeçalho, sem a caixa do horário, sem «Vagas», feed sem o id ou sem o código, feed com as datas fixas antigas, «Gravar» sem traduzir ids, caixa com o código). O e2e do bot contra o mock (`perfis`, `capturar`, `mock-replay`), a vigia diária e o `configurar` contra o mock continuam verdes com as caixas por id.
- **Fica para a R456:** o universo sintético de cursos (decisão 15) e os testes de propriedades.
- **Corrido:** `npm run check` (1342 testes da raiz, e2e do mock, `tsc`, chicla). **Não corrido:** `npm --prefix cli test` (a `cli/` não mudou), o CI, macOS/Windows, o site real.

## Round 454 — beta, fase D4: a hora H na CLI quando a lista não a traz (v2.0.454)

- **Decisão 21 (U5):** a lista do 2.º semestre vem sem datas; o iA não propunha hora H e o aluno tinha de editar o config à mão.
- **Feito (núcleo):** `src/horaHManual.js` lê «AAAA-MM-DD HH:MM» (falha fechado: formato errado, dia que não existe, hora impossível ou momento já passado são recusados com a razão). `src/autopiloto-cli.js` aceita `--aplicar --hora-h "…"` (com espaço ou `=`) e valida antes de escrever; `aplicarPropostaEscrita` (`src/autopiloto.js`) põe-na no par global só quando a proposta não traz hora nenhuma (nem global nem por UC): quando a lista a traz, a lista ganha e diz «a hora H que escreveste não conta». O resultado diz «Hora H escrita: …». Uma proposta igual ao config com uma hora H nova escreve-se (só a hora muda).
- **Feito (CLI):** na proposta, sem «Hora H:» da lista, o iA diz «A lista ainda não diz quando abrem as inscrições.» e pede a hora H num campo (`cli/src/ecra-autopiloto.js`, a mesma regra do núcleo via `createRequire`); uma resposta má mostra a razão e fica no campo; Enter vazio deixa a hora como está. Depois vem o «sim» de sempre, que lança `--aplicar --hora-h …`; com o diff igual e uma hora nova, o «sim» aparece com «só a hora H». A hora H que o núcleo confirmou passa à proposta, e é essa que o pedido de armar mostra. `resumoDoAplicar` (`cli/src/autopiloto.js`) lê a linha «Hora H escrita». As Configurações dizem que o modo e a hora H mudam no iA, só quando o iA existe; sem ele, «à mão» como antes.
- **Testes:** `test/beta-d4-hora-h-na-cli.test.js` (7) e `cli/test/beta-d4-hora-h-na-cli.test.js` (9). Vistos a falhar antes do código: os da raiz (módulo em falta) e 5 dos 8 primeiros da CLI; os outros 3 da CLI protegem o que já existia (Enter vazio, hora da lista, Esc e `q`), e o 9.º (Configurações) foi visto vermelho com o mutante. 22 de 22 mutantes vermelhos. Os testes da CLI cujas propostas não trazem «Hora H:» passam a carregar um Enter vazio depois da proposta; o `resumoDoAplicar` ganha `horaH: null` nas expectativas; a contagem das frases «detalhes técnicos (d no Estado)» passa de 5 a 6 (a nota tem as duas versões). README: a hora H no iA.
- **Corrido:** `npm run check` (1341 testes da raiz, e2e, `tsc` e `tsc` estrito com `src/horaHManual.js`, chicla) e `npm --prefix cli test` (1416 de 1416); `node scripts/cobertura.js --cli` cumpre os limiares. **Não corrido:** o CI, macOS/Windows, o site real, uma corrida `--aplicar` à mão (o teste usa uma pasta temporária, nunca o config real).

## Round 453 — beta, fase D3: a proposta vazia diz porquê; as UCs vêm marcadas (v2.0.453)

- **Decisão 24, U3:** uma proposta vazia dizia só «Nenhuma UC com turmas e horário para propor». O motivo de cada UC existia (`proposta.excluidas`) mas `linhasDaProposta` devolvia antes de o mostrar. **Feito:** em `src/autopiloto.js` cada UC de fora diz porquê, em português (`MOTIVOS_DE_FORA`: a página não abriu; ainda não tem turmas; as turmas ainda não têm horário publicado; códigos num formato que o Sniper não conhece), e o fim diz «O que fazer:», um conselho por motivo, sem repetir. Um motivo novo aparece como «motivo desconhecido (código)», nunca some. Se só ficaram de fora UCs não pedidas (códigos de `--ucs` que a lista não tem), diz isso. Numa proposta com turmas, a linha «UC(s) de fora» usa as mesmas frases e deixa de listar as UCs que o aluno não marcou (eram ruído: o teste `test/autopiloto.test.js` que a esperava passa a esperar que não apareça).
- **Decisão 24, U9:** «Escolher UCs» começava com 0 marcadas; a lista é a do próprio aluno. **Feito:** `cli/src/ecra-autopiloto.js` marca todas ao chegar a lista; Espaço desmarca uma, `a` desmarca e volta a marcar todas. O README diz-o.
- **Testes:** `test/beta-d3-proposta-vazia-diz-porque.test.js` (5) e `cli/test/beta-d3-ucs-marcadas.test.js` (2), vistos a falhar antes do código. 9 de 9 mutantes vermelhos. Os testes da CLI que marcavam a única UC com Espaço passam a carregar só Enter; os de `ecra-autopiloto.test.js` e o do D2 que queriam só a primeira UC desmarcam todas com `a` e marcam a primeira.
- **Correção à R452:** o CHANGELOG da R452 diz 9 testes em `test/beta-d2-preferencias-no-ia.test.js`; são 8 (as duas asserções novas entraram num teste que já existia).
- **Corrido:** `npm run check` e `npm --prefix cli test` (1407 de 1407). **Não corrido:** o CI, macOS/Windows, o site real, o autopiloto contra o mock (o mock não tem horários; é a D5).

## Round 452 — beta, fase D2: as preferências no iA (v2.0.452)

- **Decisão 20 (U2):** o iA propunha sem perguntar nada ao aluno; as preferências só existiam no config, escrito à mão. Um aluno novo nunca as via.
- **Feito (CLI):** um passo novo, «AS TUAS PREFERÊNCIAS», entre a escolha das UCs e a proposta (`cli/src/preferencias-do-ia.js`, puro, e a fase `preferencias` em `cli/src/ecra-autopiloto.js`). Quatro perguntas com valores por omissão: dias sem aulas (nenhum), aulas de manhã/à tarde/tanto faz (tanto faz), almoço livre (sim) e evitar buracos de mais de 1h30 (sim). ↑↓ pergunta, ←→ muda, Espaço marca, Enter propõe, Esc volta às UCs (com as marcas e as respostas), `q` sai. O Enter lança o autopiloto com `--preferencias livres=…;periodo=…;almoco=…;buracos=…`.
- **Feito (núcleo):** `src/preferenciasSimples.js` lê esse texto (falha fechado: chave desconhecida, repetida ou em falta, dia, período ou sim/não mal escritos são recusados com a razão) e traduz para `preferenciasHorario` (manhã 08:00–13:00, tarde 13:00–20:00, almoço 12:00–14:30 com 60 min, buraco máximo 90 min). As respostas substituem esses quatro campos; o resto das preferências do config fica. `src/autopiloto-cli.js` aceita `--preferencias` (com espaço ou `=`); `src/autopiloto.js` põe as preferências na proposta escrita só quando o passo as deu, e o diff mostra «DIFF ~ Preferências: de -> para»; `src/aplicarProposta.js` compara-as e guarda-as com o mesmo «sim».
- **Testes:** `test/beta-d2-preferencias-no-ia.test.js` (9) e `cli/test/beta-d2-preferencias-no-ia.test.js` (6). Os testes 6 e 7 da raiz foram vistos a falhar antes do código; os outros da raiz e os da CLI foram escritos com o módulo, por isso foram verificados com mutantes: 30 de 30 vermelhos (2 sobreviventes na primeira passagem, a chave repetida e a chave em falta, mataram-se com asserções mais precisas). Oito testes da CLI que iam das UCs diretamente à proposta passam a carregar mais um Enter (o passo novo); o de `ecra-autopiloto.test.js` que via o lançamento passa a ver o passo e o argumento `--preferencias`. O texto do passo diz «configuração» e o rodapé «Esc volta» (os testes das frases privadas e das palavras do Esc). Limiar de cobertura novo para `cli/src/preferencias-do-ia.js` (linhas 100, ramos 97,5).
- **Corrido:** `npm run check` verde (1329 testes da raiz, e2e do mock, `tsc` e `tsc` estrito com `src/preferenciasSimples.js`, chicla); `npm --prefix cli test` 1405 de 1405; `node scripts/cobertura.js --cli` cumpre os limiares. **Não corrido:** o CI, macOS/Windows, o site real.

## Round 451 — beta, fase D1: sem viés da ordem da página no iA (v2.0.451)

- **Decisão 13:** a proposta do iA usava o peso `ordemOpcoes` (1 ponto por posição) como se a ordem da página fosse uma preferência do aluno. A 7.ª turma pagava 6 pontos, mais do que uma aula fora da janela preferida (5): o TP1 ganhava ao TP7 sem razão, e o motivo dizia «1.ª opção».
- **Feito:** em `propostaDeTurmas` (`src/proposta.js`) o peso da ordem é sempre 0 (mesmo que as preferências tragam outro); no `src/otimizador.js` o motivo «n.ª opção» só aparece quando esse peso conta. Uma escolha (ou alternativa) sem nenhuma preferência que pese diz «nenhuma preferência pesou nesta escolha», em vez de ficar sem motivo. No config do aluno (`npm run otimizar`), a ordem é dele e continua a pesar como antes.
- **Fica igual:** os empates continuam a decidir-se pela ordem da página (é precisa uma regra fixa); agora só decide quando nada mais distingue as turmas.
- **Teste:** `test/beta-d1-sem-vies-da-ordem.test.js` (5), visto a falhar antes (3 de 4; o 4.º mostra o viés com números: no otimizador do config o TP1 custa 5 e o TP7 6). 5 de 5 mutantes vermelhos. `npm --prefix cli test` não corrido (a `cli/` não mudou; os seus testes usam textos fixos da proposta).

## Round 450 — beta, fase C4: o plano manual nos pushes (v2.0.450)

- **Decisão 11:** quando o bot pode falhar, ou já falhou, o push tem de dizer o que fazer à mão, sem abrir o computador.
- **Feito:** o plano manual (cada UC com as turmas por ordem, `planoManual` da B2) vai agora em: o push de **T-2**, mesmo verde (o último antes da hora: «se o bot falhar à hora H, faz à mão, por esta ordem»); **qualquer ponto vermelho** (T-60, T-10, T-2: «faz à mão à hora H»); o **«VERMELHO, não vai inscrever»** do arranque; o **«confirma à mão — UC»** (o motivo e o plano só dessa UC); e um push novo, **«o bot parou — faz à mão já»**, quando o agendador desiste depois das tentativas do `inscrever` (antes só ficava no registo). O «site pode ter mudado» já o levava (B2). Os pontos verdes antes de T-2 ficam como estavam.
- `verificarComPush` (`src/pontosControlo.js`) recebe `ucs`; o agendador passa as UCs do ciclo (`ucsDoCiclo`). Sem UCs, o texto é o de antes.
- **Teste:** `test/beta-c4-plano-manual.test.js` (5), visto a falhar antes (4 de 5; o 5.º guarda o texto antigo). 7 de 7 mutantes vermelhos (o «plano de todas as UCs» só depois de o teste passar a ter duas UCs, uma ainda pendente).

## Round 449 — beta, fase C3: a vigia diária do site desde D-14 (v2.0.449)

- **Decisão 10:** uma mudança do site que o bot não entende só se descobria nos pontos de controlo (T-60) ou à hora H; a ideia é saber com dias de folga.
- **Feito:** `src/vigiaDiaria.js` (novo). `verificarContratoDaUC` verifica, numa página de UC, o que o bot precisa: cada turma do config aparece uma só vez pelo caminho principal (senão: não encontrada, ambígua, ou só pela coluna «Turma»); com as inscrições abertas, a linha tem uma só caixa «inscrever» (senão: só pela coluna, caixas a mais, sem caixa nem «Sem vagas») com o id da caixa do horário. `esperarComVigiaDiaria` corre a leitura uma vez por dia de D-14 até 2 h antes de T-65 (a 1.ª logo que possível) e avisa por push só os problemas novos; uma leitura que falha (login, rede) não apaga o que se sabia. `vigiarComBrowser` faz o login, a lista e as páginas das UCs do ciclo, uma de cada vez, só de leitura. O push não leva o nome da UC (D256), só a posição no config, a turma e o motivo; o nome fica no registo.
- **No agendador:** depois do arranque e antes dos pontos de controlo, em cada ciclo; no mesmo processo e na mesma sessão da conta (regra 5). `VIGIA_DIARIA=false` desliga-a (README: a variável e uma nota no dia D, incluindo que cada leitura faz login e uma sessão noutro dispositivo cai).
- **Teste:** `test/beta-c3-vigia-diaria.test.js` (13: o contrato com as páginas reais 01, 06 e 09 e com mudanças; o push sem o nome; o ciclo diário com relógio falso: D-14, 24 h, margem, só o novo, leitura que falha; o agendador chama-a no sítio certo) e `test/beta-c3-vigia-mock.test.js` (1: de ponta a ponta contra o mock). Vistos a falhar antes (módulo em falta); 10 de 10 mutantes vermelhos.
- **Correção de um teste da R445:** `test/beta-b3-ritmo-na-abertura.test.js` tinha um limite de tempo absoluto que falhou uma vez com a máquina carregada (3 voltas em vez de no máximo 2); passou a relativo (na janela, pelo menos mais 3 voltas do que sem H), e continua vermelho sem a pausa de 200 ms. Foi no commit da R448, sem nota no CHANGELOG dessa ronda.
- `tsconfig.estrito.json` passa a incluir `src/vigiaDiaria.js`.

## Round 448 — beta, fase C2: um segundo caminho para cada peça (v2.0.448)

- **Decisão 9:** «cada peça por mais de um caminho, só age se concordarem; reforça só o que a 8 mostrar que parte». O ensaio da R447 mostrou duas peças que partem com mudanças pequenas: o código da turma fora da 1.ª coluna e a caixa com outro nome.
- **Feito:** `src/segundoCaminho.js` (novo): a linha da turma pela coluna cujo cabeçalho é «Turma» e a caixa pela coluna «Inscrever»; e `idsDaLinha`, que compara o `value` da caixa com o da caixa do horário da mesma linha (no HTML real, o mesmo id de turma): «concordam», «discordam» ou «sem-termo». Em `selecionarTurma` (`src/inscrever.js`), o segundo caminho só se usa quando o principal não acha nada, e o que vem por ele só se marca se os ids **concordarem**; sem termo de comparação, para. Com a caixa achada pela coluna, a verificação «só uma marcada» conta as marcadas nessa coluna da tabela. Quando o segundo caminho é usado, o registo diz «[site mudou?]».
- **No ensaio:** «a caixa muda de nome» e «o código sai da 1.ª coluna» passam de «para» a **inscreve**; mais 5 mudanças (sem caixa do horário, nada com que confirmar → para; caixa com outro nome e de outra turma → para; outra turma já marcada na coluna → para; as duas mudanças juntas → inscreve). 26 mudanças, 130 casos.
- **Teste:** o ensaio com as novas expectativas, visto a falhar (3) antes do código; `test/beta-c2-segundo-caminho.test.js` (4: o acordo dos ids, sem termo não é acordo, erro não é acordo, duplos sem browser). 7 de 7 mutantes vermelhos (o 6.º só depois do teste unitário, escrito por ter sobrevivido).
- `tsconfig.estrito.json` passa a incluir `src/segundoCaminho.js`.

## Round 447 — beta, fase C1: o ensaio de mudanças do site (v2.0.447)

- **Decisão 8:** saber o que o bot faz quando o site muda um pouco, com as páginas reais e não só com o mock.
- **Feito:** `test/beta-c1-ensaio-de-mudancas.test.js` abre as cinco páginas reais com a coluna «Inscrever» (`test/fixtures/real/01` a `05`), põe todas as turmas com vagas, aplica 21 mudanças (20 + o controlo) e corre a escolha da turma do bot (`selecionarTurma`) em cada uma: 105 casos. Cada mudança tem o resultado esperado escrito: **inscreve** em 8 (linhas por outra ordem, colunas trocadas, cabeçalho renomeado, código em minúsculas, dentro de `<span>` ou com espaços inquebráveis, radio em vez de checkbox, mais uma tabela de layout) e **para** em 13 (caixa com outro nome, código fora da 1.ª coluna, nota em texto, código noutro formato, linha ou tabela repetida, caixa desativada, sem vagas, caixa noutra linha, outra turma já marcada, duas caixas «inscrever» na linha, caixa de outra turma na linha, página sem tabela). Marcar outra turma (ou outra caixa) falha sempre o teste. Sem rede, sem o JavaScript da página, com as notificações trocadas por um dublê.
- **O ensaio encontrou dois erros, corrigidos em `src/inscrever.js`:** (1) com duas caixas «inscrever» na mesma linha, o bot marcava a primeira (no ensaio, a do horário); agora para. (2) Com a caixa de outra turma na linha certa, o bot marcava-a e dizia que estava certo; agora compara o `value` da caixa com o da caixa do horário da mesma linha (no HTML real são o mesmo id de turma) e para se discordarem. Sem caixa do horário não há com que comparar, e fica como antes.
- `selecionarTurma` passa a ser exportada (para o ensaio).
- **Teste:** o ensaio, visto a falhar (2 mudanças, nas 5 páginas) antes da correção; 6 de 6 mutantes vermelhos (as duas correções, a comparação, a verificação das marcadas, a caixa desativada e a linha ambígua). Demora cerca de 17 s.
- **Notado:** o mock gera a caixa do horário sem `name="visibilidade"` nem valor, ao contrário do site real; a comparação de ids não corre no mock (fica para a D, com o universo sintético).

## Round 446 — beta, fase B4: o relógio ao milissegundo (v2.0.446)

- **Decisão 3:** o desvio do relógio vinha de um só pedido HEAD, e o cabeçalho `Date` só tem resolução de 1 s: o desvio ficava errado entre 0 e 1 s (por baixo, em média 0,5 s).
- **Feito:** `sincronizarRelogioServidor` (`src/relogio.js`) faz várias amostras HEAD seguidas (20 ms entre elas, até 1,5 s) e para quando o cabeçalho muda de segundo. Cada amostra limita o desvio a [Date − fim, Date + 1000 − início]; o desvio é o meio da interseção e `incertezaMs` é metade da largura. Uma amostra seguinte que falha não estraga as anteriores; uma incoerente (Date que salta, outro servidor) é ignorada. O agendador e o `preflight` escrevem «offset X ms ± Y ms». Com uma só amostra, o desvio passa a ser o meio do intervalo (antes era o extremo de baixo).
- **Medido contra um servidor HTTP local com desvio de 4321 ms:** erro de 0 a 20 ms, incerteza 7 a 27 ms, cerca de 1 s por sincronização (antes: erro até 1 s).
- **Teste:** `test/beta-b4-relogio-ao-milissegundo.test.js` (7: fases do segundo de 0 a 999 ms com erro ≤ 40 ms, desvio negativo, para depois do tique, sem tique no orçamento, amostra que falha, amostra incoerente, o agendador mostra a incerteza); `time-sync-warmup` passa a esperar o meio do intervalo (1450 ms ± 550). Vistos a falhar antes; 6 de 6 mutantes vermelhos.

## Round 445 — beta, fase B3: o ritmo na abertura (v2.0.445)

- **Decisão 2:** a pausa de 1,5 s entre voltas aplicava-se sempre, também na abertura e depois de uma volta que tinha encontrado inscrições abertas; e as rondas só começavam à hora H estimada.
- **Feito:** `pausaDaRonda` em `src/pausaEntreRondas.js`: sem pausa depois de uma volta que encontrou inscrições abertas; 200 ms na janela de H-3 s a H+60 s (na hora do servidor); 1,5 s fora dela. `cicloDeInscricao.js` recebe `alvoMs` e `offsetMs` e usa-a; `inscrever.js` acaba o aquecimento 3 s antes de H (as rondas começam aí, para cobrir o erro do relógio) e passa a hora H ao ciclo.
- **Medido no mock (simulação, 4 UCs, 5 corridas, mesma medição da R440):** da abertura à 1.ª UC detetada, **0,16 a 0,25 s** (antes 0,25 a 1,5 s); à 4.ª UC pronta para «Gravar», **1,7 a 1,9 s** (antes 1,8 a 3,4 s). A espera de 2 s a meio já não aparece.
- **Teste:** `test/beta-b3-ritmo-na-abertura.test.js` (6: os valores, sem pausa depois de abertas, a janela e os limites, sem H, e no ciclo: mais voltas na janela e sem pausa depois de abertas); `c54h3b-inscrever-ramos` passa a exigir o aquecimento até H-3 s e a hora H no ciclo. Vistos a falhar antes; 7 de 7 mutantes vermelhos.

## Round 444 — beta, fase B2: o alerta rápido do dia D quando o site não deixa avançar (v2.0.444)

- **Decisão 7:** uma mudança do site no dia D (página que o bot não reconhece, UC que não aparece na lista, turma ou «Gravar» que não encontra, erro em cada tentativa) só se avisava no fim do tempo limite (20 min por omissão).
- **Feito:** `src/alertaDoSite.js` (novo, puro): cada UC deixa em cada ronda uma observação (`progresso`, `neutro` ou `site`); passados 30 s do início das rondas, sem progresso nenhum e com todas as pendentes presas por `site`, há um só alerta. `planoManual(ucs)` escreve as turmas de cada UC por ordem (opções e perfis). `cicloDeInscricao.js` observa cada UC (as páginas que o bot entende e onde espera, como «inscrições fechadas», sessão expirada, 503 e outra aba, são `neutro`) e, no fim da ronda, envia o push «Bot: o site pode ter mudado — faz à mão já» com o plano manual; o bot continua a tentar.
- **Teste:** `test/beta-b2-alerta-do-site.test.js` (8): o vigia (limite, uma só vez, progresso, estados neutros, UC por observar), o plano manual, e o ciclo com página desconhecida, «fechadas» (sem alerta), UC que sai da lista e erro em cada tentativa. Visto a falhar antes; 6 de 6 mutantes vermelhos (dois testes passavam pela razão errada até os dublês do `nucleo` serem instalados antes de carregar o ciclo; corrigido).

## Round 443 — beta, fase B1: o aquecimento passa a 5 minutos por omissão, como o README dizia (v2.0.443)

- **Decisão 1:** `agendar.js` fazia `Number(config.warmupMinutos || 0)`. Um config sem `warmupMinutos` (o que o iA escreve de raiz) desligava o aquecimento e o browser só abria e fazia o login **depois** da hora H, com o servidor mais carregado. O README dizia «por omissão, 5 min».
- **Feito:** `minutosDeAquecimento(config)` e `AQUECIMENTO_POR_OMISSAO_MIN = 5` em `src/agendar.js`; sem a chave, 5 min; um valor escrito conta (o `validarConfig` já recusava 0 e negativos).
- **Teste:** `test/beta-b1-aquecimento.test.js` (3): o valor por omissão, o valor escrito e o README preso ao código. Visto a falhar antes; 2 de 2 mutantes vermelhos.
- Nota da R442: a secção do guia para outro aluno chama-se «Configurar, com o iA» (e não «Preparar»), porque o teste antigo do guia exige a secção «Configurar»; o commit de correção foi o `20fbf7f`.

## Round 442 — beta, fase A2: o guia para outro aluno passa pela CLI e pelo iA (v2.0.442)

- **Decisão 18 (U8):** `docs/OUTRO-ALUNO.md` pedia o Node 18, ensinava a configurar à mão com «PREENCHER» e não falava da CLI nem do iA.
- **Feito:** as secções «Instalar», «Preparar, com o iA» e «Testar sem risco» foram reescritas: `npm install` (que já traz a CLI) → `npm run cli` → conta → iA (só lê; a lista de inscrições já é a do aluno, por isso encontra as UCs sem curso nem ano) → o «sim» de cada escrita. Os comandos de terminal ficam como avançados.
- **Teste:** `test/s2-readme-node.test.js` ganha um caso: o guia pede o Node do `engines`, fala de `npm run cli` e do iA, e já não manda preencher «PREENCHER» nem `cd cli`. Visto a falhar antes.
- **Visto e deixado para a fase E (decisão 23):** o `docs/RUNBOOK-DIA-D.md` (passo 3 de D-7) ainda manda gerar a proposta com `npm run configurar` e preencher «PREENCHER» à mão.

## Round 441 — beta, fase A1: o `npm install` da raiz instala a CLI, e a CLI explica quando faltam as dependências (v2.0.441)

- O dono respondeu `ok` às decisões 1 a 26 da R440 (todas aceites com a sugestão; a 14 também) e pediu a beta pela ordem das fases, em trabalho autónomo. Cartão **C7** aceite.
- **Decisão 19 (U1, alta):** quem seguia o README (`npm install`) e abria `npm run cli` via `ERR_MODULE_NOT_FOUND` e um rasto de pilha em inglês.
- **Feito:** `package.json` ganha `postinstall: npm --prefix cli ci --no-audit --no-fund` (sem dependências novas; a paleta classifica o script como excluído). `cli/src/carregar-entrada.js` (novo) carrega o ecrã e, sem as dependências, escreve «Faltam as dependências da CLI. Na pasta do projeto, corre `npm install`…» e a CLI sai com 1. README: a instalação diz que a CLI vem incluída.
- **Testes:** `test/beta-a1-instalar-e-abrir.test.js` (2: o postinstall existe; a CLI numa cópia sem `node_modules` explica e sai com 1, sem rasto de pilha) e `cli/test/beta-a1-carregar-entrada.test.js` (3). Vistos a falhar antes; 3 de 3 mutantes vermelhos. O `postinstall` foi corrido numa pasta vazia e instalou o Ink e o React.

## Round 440 — auditoria final à CLI e à UX, e o plano da beta estável (C7, por aceitar) (v2.0.440)

- Pedido do dono: olhar para o Sniper «com novos olhos» (velocidade e resistência no dia D, o iA para qualquer aluno) e uma última auditoria à CLI para fechar o plano antes do site. Só leitura e docs; nenhum código mudou.
- **Medido (mock, simulado):** da abertura à 1.ª UC detetada, 0,25 a 1,5 s; à 4.ª UC pronta para «Gravar», 1,8 a 3,4 s; numa corrida perderam-se 2 s pela pausa fixa entre voltas.
- **Encontrado no código:** o aquecimento vem desligado por omissão (`agendar.js:233`, contra o README); o relógio usa um só cabeçalho `Date`, com resolução de 1 s; uma mudança do site no dia D só se avisa no fim do tempo limite; cada peça crítica é encontrada de uma só maneira; no iA, a ordem da página pesa na escolha; uma sobreposição inevitável faz recusar tudo.
- **Auditoria à CLI** (`docs/AUDIT-CLI-UX-RONDA-440.md`, percorrida num terminal simulado e com o iA contra o mock): 1 alta (U1, seguir o README deixa a CLI a rebentar sem as dependências da `cli/`), 7 médias (preferências fora do iA, proposta vazia sem motivos, sem próximo passo, hora H só à mão, dia D fora do macOS, dois caminhos para as turmas, guia para outro aluno desatualizado), 6 baixas.
- **Plano:** cartão **C7** (beta estável antes do site) no ROADMAP, em seis fases, e as decisões 1 a 26 na secção 5 do relatório, por aceitar.

## Round 439 — S2 da auditoria de seguimento: o README pede o Node 22, como o `engines` (v2.0.439)

- Ronda autónoma (R432). Achado S2 de `docs/AUDIT-SEGUIMENTO-RONDA-437.md`: os pré-requisitos do README diziam «Node.js 18 ou superior» e o `engines` da raiz e da `cli/` exige `>=22`.
- **Feito:** `README.md` passa a «22 ou superior».
- **Teste:** `test/s2-readme-node.test.js` (1) lê o mínimo do `engines` da raiz e da `cli/`, exige que sejam iguais e que o README peça esse. Visto a falhar antes (18 contra 22).
- Com esta ronda a auditoria de seguimento não deixa nada por fazer antes do site; a próxima é a R5a, que precisa do G-24 (do dono).

## Round 438 — S1 da auditoria de seguimento: o `capturar` escreve as capturas a 0600 em pastas a 0700 (v2.0.438)

- Ronda autónoma (R432). Achado S1 de `docs/AUDIT-SEGUIMENTO-RONDA-437.md`: as páginas, os PNG, os feeds, o `LEIA-ME.txt` e o `MANIFESTO.json` em `capturas/<carimbo>/` (nome e número de aluno) saíam com a máscara do sistema.
- **Feito:** `src/capturar.js` usa `garantirPastaPrivada` na pasta base e na da captura (fecha a 0700 uma `capturas/` antiga a 755) e `escreverPrivado` em todos os ficheiros; os PNG passam a vir em bytes de `page.screenshot()` sem `path`.
- **Teste:** o e2e do `capturar` contra o mock cria antes uma `capturas/` a 755 e verifica as duas pastas a 0700 e todos os ficheiros a 0600 (fora do Windows). Visto a falhar antes; 5 de 5 mutantes vermelhos (o primeiro sobreviveu até o teste criar a pasta antiga a 755).

## Round 437 — C5.6: a auditoria de seguimento, só leitura; 0 altas, 1 média, 1 baixa (v2.0.437)

- Ronda autónoma (R432). Relatório em `docs/AUDIT-SEGUIMENTO-RONDA-437.md`.
- **Lido linha a linha, sem defeitos:** `ciclos`, `cicloDeInscricao`, `otimizador`, `leitorIcs`, `anonimizar`. **Lidos os 11 ecrãs da CLI** à procura do que escreve, arma ou corre processos: a fase de armar só chega a `DRY_RUN=false` com o `sim` exato e `armarGravacao` não recebe valor nenhum.
- **Corrido:** `npm run ensaio-caos` (mock, `DRY_RUN=true`): 15 falhas 503 injetadas, 4 de 4 UCs recuperadas. `npm --prefix cli test`: 1396 de 1396.
- **Achados:** **S1** (média) o `capturar` escreve as páginas inteiras (nome, número de aluno) com a máscara do sistema; o M2 da R369 passou-lhe ao lado. **S2** (baixa) o README pede Node 18, o `engines` exige 22. Duas notas sem ação (N1, N2).
- Sem código mudado. ROADMAP: a C5.6 fica feita.

## Round 436 — C5.4l: o ficheiro de estado arquivado, de 892 KB a 42 KB; a AN-B8 fica fechada (v2.0.436)

- Ronda autónoma (R432). A D373 (arquivar o estado, mudança de regra) foi aceite na R371; o `ok` à parte veio na R432.
- **Porque não só o `chicla archive`:** 858 KB dos 892 KB eram entradas «Last updated» antigas, que ele não move (só move rondas do CHANGELOG, linhas do Snapshot, blocos «Previous» e as duas frases rolantes).
- **Feito:** `scripts/arquivar-estado.js` move as entradas «Last updated» antigas sem mudar uma letra (ficam as 10 mais recentes e uma linha de índice) e recusa escrever se o corte não bater com o original; 589 entradas para `docs/archive/status/status-archive-last-updated-75-425.md`. O parágrafo do «Next up» parado na R402 foi para `docs/archive/status/status-archive-next-up-r402.md` e o «Next up» diz o estado de agora. `chicla archive --keep 10` (CHANGELOG 77 KB → 14 KB, rondas 394–425) e `--snapshot` (linhas 366–378). A instrução 6 do ficheiro de estado diz como arquivar.
- **Teste:** `test/c54l-estado-arquivado.test.js` (6): a partição não perde nem inventa texto, uma linha com espaços no fim arquiva-se como está, uma entrada de várias linhas é recusada, e o ficheiro de estado do projeto tem menos de 200 KB e no máximo 30 entradas. Visto a falhar antes; 4 de 4 mutantes vermelhos. A verificação do próprio script apanhou, no ficheiro real, três linhas da R81 com espaços no fim (corrigida com um teste). Uma verificação independente (outro código, a partir do git) confirmou as 679 linhas do original.
- **Corrido:** `npm run check` (raiz 1238/1238, mock 36/36, `tsc`). **Não corrido:** a `cli/`, o CI.

## Round 435 — C5.4j-15: `inscrever.js` entra no `tsc` estrito; a C5.4j e a AN-M4 ficam fechadas (v2.0.435)

- Ronda autónoma (R432).
- **Feito:** `inscrever.js` (57 erros a 0, só JSDoc; nenhuma linha de código mudou). Typedefs novos `UC` e `Log`; o `Ciclo` passa a declarar `leiturasPrimeira` (que o código já usava); o `ResultadoInscricao` passa a ter `uc` obrigatório (o `tsc` prova que todos os `return` de `executarInscricao` o trazem).
- **Teste:** `test/c54j-tipos-estritos.test.js` exige o `inscrever.js` e que **todos** os ficheiros de `src/` estejam na lista estrita (um ficheiro novo entra nela ou o teste falha); visto a falhar antes. 8 de 8 mutantes vermelhos.
- **Corrido:** `npm run check` inteiro verde (raiz 1232/1232, mock 36/36, `tsc` normal e estrito; o limiar de cobertura cumpre-se). **Não corrido:** a `cli/` (não mexida), o CI, o macOS, o Windows.
- **ROADMAP:** a C5.4j marcada como fechada.

## Round 434 — C5.4j-14: `inscricaoPorPerfis.js`, `capturar.js` e `anonimizar.js` entram no `tsc` estrito (v2.0.434)

- Ronda autónoma (R432).
- **Feito:** `inscricaoPorPerfis.js` (12), `capturar.js` (16) e `anonimizar.js` (25) a 0 erros. Só JSDoc, com uma exceção equivalente: em `procurarResiduos` (`anonimizar.js`) o `add(tipo, quem)` ganhou `quem = undefined`, porque é chamado com um só argumento (o valor era já `undefined`). Em `inscricaoPorPerfis.js` a lista `faltam` é `(string | null)[]`: o perfil é `null` numa UC só com `opcoes`.
- **Teste:** `test/c54j-tipos-estritos.test.js` exige os três; visto a falhar antes. 8 de 8 mutantes vermelhos.
- **Corrido:** `npm run check` inteiro verde (raiz 1231/1231, mock 36/36, `tsc` normal e estrito). **Não corrido:** a `cli/` (não mexida), o CI, o macOS, o Windows.
- **Notado, para a C5.6:** `capturar.js` escreve as páginas, o feed e as capturas de ecrã (dados pessoais) com `fs.writeFileSync` e `page.screenshot({ path })`, com o modo da máscara (a C5.4b e a C5.4c trataram o `nucleo.js`, não este).
- **Fica por limpar:** só `inscrever.js` (57 erros).

## Round 433 — C5.4j-13: os cinco de 10 erros entram no `tsc` estrito (v2.0.433)

- Ronda autónoma (o dono, na R432: «faz tudo autonomamente até não haver nada para fazer antes do site»).
- **Feito:** `agendar.js`, `ensaioCaos.js`, `estadoAgendador.js`, `latencia.js` e `telemetria.js` (50 erros a 0, só JSDoc; nenhuma linha de código mudou) em `tsconfig.estrito.json`.
- **Teste:** `test/c54j-tipos-estritos.test.js` exige os cinco; visto a falhar antes. 6 de 7 mutantes vermelhos à primeira; o sétimo (o tipo do `Set` em `telemetria.js`) era redundante e foi retirado.
- **Corrido:** `npm run check` inteiro verde (raiz 1230/1230, mock 36/36, `tsc` normal e estrito). **Não corrido:** a `cli/` (não mexida), o CI, o macOS, o Windows.
- **Ficam por limpar** (4 ficheiros, 110 erros): `inscrever.js` (57), `anonimizar.js` (25), `capturar.js` (16), `inscricaoPorPerfis.js` (12).

## Round 432 — D-2: a guarda do Claude Code deixa passar `console.log(...)` (v2.0.432)

- O dono disse «sim, corrige a guarda e ignora os limites de tarefas por ronda. Faz tudo autonomamente até não haver nada para fazer antes do site»: **D-2 aceite** (mexer na guarda, pedido à parte) e o resto da Fase 9 a seguir, sem parar entre rondas.
- **Feito:** `scripts/claude-guarda.js`: uma palavra seguida de `(` é uma chamada de função (`console.log(...)` num `node -e`), não um ficheiro; `cat agendador.log` continua travado.
- **Teste:** `test/claude-guarda.test.js` ganha um caso (visto a falhar antes); 2 de 2 mutantes vermelhos (sem o filtro da chamada; sem o espaço antes do parêntese).
- **Corrido:** `npm run check` inteiro verde (raiz 1229/1229, mock 36/36). **Não corrido:** a `cli/`, o CI.

## Round 431 — C5.4j-12: sete ficheiros de 6 a 8 erros e `prontidao-cli.js` entram no `tsc` estrito (v2.0.431)

- O dono disse `ok` (sem decisões abertas na R430; CLAUDE.md §1b): a tarefa do «Next up», a **C5.4j-12**. Primeira ronda sem o limite de tamanho (R429): os sete de uma vez em vez de fatias de três.
- **Feito:** `cicloDeInscricao.js` (6), `preflight.js` (6), `hostGuard.js` (7), `inscricaoPorOpcoes.js` (7), `pontosControlo.js` (8), `testarFluxoSemelhante.js` (8) e `verificar.js` (8) a 0 erros, só JSDoc; nenhum importa um ficheiro sujo. `prontidao-cli.js` ficou limpo com eles (importa o `hostGuard.js`) e entra também.
- **Cuidado:** as credenciais de `recuperarSessaoSeNecessario` ficam `string | undefined` (o `inscrever.js` passa-as do ambiente; o login diz o que falta). Em `verificar.js` os tipos ficam na mesma linha das declarações: em linhas próprias, dentro do `main()` sem testes, baixavam a cobertura de linhas de 24,8 % para 24,4 % (o limiar não se baixou).
- **Teste:** `test/c54j-tipos-estritos.test.js` exige os oito; visto a falhar antes. 9 de 9 mutantes vermelhos (uma anotação tirada de cada um dos sete, a de `dados` em `verificar.js` depois de mudar de linha, e `hostGuard.js` tirado da lista).
- **Corrido:** `npm run check` inteiro verde (raiz 1228/1228, mock 36/36, `tsc` normal e estrito). **Não corrido:** a `cli/` (não mexida), o CI, o macOS, o Windows.
- **Ficam por limpar** (9 ficheiros, 160 erros): `inscrever.js` (57), `anonimizar.js` (25), `capturar.js` (16), `inscricaoPorPerfis.js` (12) e `agendar.js`, `ensaioCaos.js`, `estadoAgendador.js`, `latencia.js` e `telemetria.js` (10 cada).
- **Notado:** a guarda do Claude Code travou duas vezes um `console.log(` num comando (o nome acaba em `.log`). A correção (uma palavra seguida de `(` é uma chamada, não um ficheiro) foi recusada pelo controlo de permissões do Claude Code, por mexer na guarda; fica para o dono (D-2).

## Round 430 — sai o `FILES.baseline.json` (v2.0.430)

- O dono disse «sim, apaga o FILES.baseline.json» (a D-1 da R429; apagar é do dono, pedido à parte).
- **Feito:** `git rm FILES.baseline.json` (117 KB). Só o `make-delivery` o escrevia e lia; desde a R429 a entrega é o git. O `check-manifest --write` e o `bump-round` não o recriam (lido no código do chicla 0.4.0).
- **Corrido:** `npm run check`. **Não corrido:** a `cli/` (não mexida), o CI.
- **Notado, não mexido:** `docs/DESIGN-SITE-E-RELEASE.md` ainda o lista entre o que fica fora do zip da release (inofensivo).

## Round 429 — o chicla adaptado ao Claude Code; `src/turmaNaLista.js` reposto (v2.0.429)

- O dono pediu a adaptação ao Claude Code e largou o limite de tamanho das tarefas e as entregas em zip (mudança de regra, pedida por ele); depois disse `ok` a fechar a ronda.
- **Feito:** `.claude/settings.json` com o hook SessionStart (`scripts/claude-inicio.js`: instala as dependências se faltar o chicla, corre `bump-round --verify` e `check-manifest`, mostra o início do ficheiro de estado) e o PreToolUse (`scripts/claude-guarda.js`: trava o modo real e os ficheiros privados, regras 1 e 2 do §5), e `permissions.deny` para o Read nos mesmos ficheiros.
- **Regras:** `CLAUDE.md` e `AGENTS.md` sem o limite de três ficheiros e 200 linhas; a entrega é um commit no ramo da sessão; nunca `bump-round` sobre um ficheiro LOST. Itens 8 e 12 das instruções do ficheiro de estado.
- **Reposto:** `src/turmaNaLista.js` (R362), em falta desde a R379; dado pelo dono, bate com o manifesto. Os 43 testes vermelhos voltaram a verde.
- **Teste:** `test/claude-guarda.test.js` (8) e `test/claude-inicio.test.js` (5), vistos a falhar antes; mutantes vermelhos (dois sobreviventes fechados).
- **Corrido:** `npm run check` (raiz 1227/1227, mock 36/36, `tsc` normal e estrito). **Não corrido:** a `cli/`, o CI, o macOS, o hook numa sessão nova.

## Round 428 — C5.4j-11: `proposta.js` e quatro dependentes entram no `tsc` estrito (v2.0.428)

- O dono disse `avança` (sem decisões abertas na R427; CLAUDE.md §1b): a tarefa do «Next up», a **C5.4j-11**.
- **Feito:** `proposta.js` (5 erros a 0: o resultado do `otimizarOpcoes`, agora tipado, passou a ser `Resultado` nos callbacks) e, por já não dependerem de nenhum ficheiro sujo, entram também `autopiloto.js`, `autopiloto-cli.js`, `vigiaLeituras.js` e `vigia-plataforma-cli.js` (só a lista). Só JSDoc; nenhuma linha de código mudou. **São cinco ficheiros na lista, só um com código tocado** (a regra diz «cerca de três»).
- **Teste:** `test/c54j-tipos-estritos.test.js` exige os cinco; visto a falhar antes. 3 de 3 mutantes vermelhos (o tipo do `filter` e o do `map` tirados de `proposta.js`; `autopiloto.js` tirado da lista). Um quarto mutante (a anotação de `const r`) sobreviveu: era desnecessária e foi retirada.
- **Corrido:** `tsc` normal e estrito (0 erros), raiz completa. **Não corrido:** a `cli/`, o CI, o macOS, o Windows.
- **Ficam por limpar** (17 ficheiros, 236 erros): `inscrever.js` (57), `anonimizar.js` (25), `capturar.js` (16), `agendar.js` e `inscricaoPorPerfis.js` (12) e mais 12 com 6 a 10 cada.

## Round 427 — C5.4j-10: `deriva.js`, `otimizar.js` e `shutdown.js` entram no `tsc` estrito (v2.0.427)

- O dono disse `avança` (sem decisões abertas na R426; CLAUDE.md §1b): a tarefa do «Next up», a **C5.4j-10**.
- **Imprevisto:** a pasta de trabalho da sessão desapareceu antes de começar; refiz-a a partir de `sniper-round426-2026-12-13.zip` (`npm ci`, `bump-round --verify` e `check-manifest` limpos) e continuei daí.
- **Feito:** `noImplicitAny` nos três ficheiros (13 erros a 0, só JSDoc; nenhuma linha de código mudou). Em `otimizar.js` os eventos de `obterEventos` com `comDocentes` são tipados com o campo `docentes` opcional, que o JSDoc de `horarios.js` não declara. Em `shutdown.js` o `emitter` aceita qualquer objeto com `on` e `removeListener` (os testes passam duplos).
- **Teste:** `test/c54j-tipos-estritos.test.js` exige os três na lista; visto a falhar antes. 3 de 3 mutantes vermelhos.
- **Corrido:** `tsc` normal e estrito (0 erros), raiz completa. **Não corrido:** a `cli/`, o CI, o macOS, o Windows.

## Round 426 — C5.4j-9: `vigia.js`, `vigiaCore.js`, `exportarPagina.js` e `notificacoes.js` entram no `tsc` estrito (v2.0.426)

- O dono disse `avança` (sem decisões abertas na R425; CLAUDE.md §1b): a tarefa do «Next up», a **C5.4j-9**.
- **Feito:** `noImplicitAny` nos três ficheiros previstos e em `src/notificacoes.js`, que o `vigia.js` importa (21 erros a 0, só JSDoc; nenhuma linha de código mudou). **São quatro ficheiros, não três** (a regra diz «cerca de três»): sem a `notificacoes.js` o `vigia.js` não passa, porque o `tsc` verifica o que se importa. O `fetch` injetável tem o tipo mínimo `FetchMinimo` (o que o código usa dele: `ok` e `status`), porque os testes injetam duplos; `src/email.js` muda uma linha de JSDoc para o aceitar.
- **Teste:** `test/c54j-tipos-estritos.test.js` exige os quatro na lista; visto a falhar antes. 3 de 3 mutantes vermelhos (um `@param` tirado de `vigiaCore.js` e outro de `notificacoes.js`; `notificacoes.js` tirado da lista).
- **Corrido:** `tsc` normal e estrito (0 erros), raiz completa. **Não corrido:** a `cli/`, o CI, o macOS, o Windows.

