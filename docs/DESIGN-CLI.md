# Aspeto da CLI guiada (C3.8)

> **Nota (R144, D157):** a direção visual mudou. O mockup HTML antigo é arquivo e o modelo da CLI é agora o aspeto atual, em React Ink de raiz (`docs/modelo/LEIA-ME.md`). Onde este documento (paleta lilás/salmão, degradé do nome, «o mockup manda») e o modelo novo diferirem, **manda o modelo novo**; a revisão deste texto faz-se quando o ecrã de estado novo existir (D158). Os princípios e as regras de comportamento (honesta antes de bonita, a CLI só mostra) não mudam.

Estado: fechado na ronda 100 (D90 a D94 aceites; D95 aceite na ronda 102) e revisto na ronda 101 (D96). Direção visual revista na ronda 119 (D118, D119, D122, D123; ver a secção «Direção visual revista»). É a referência da 1.ª fatia da C3.8 (D88). Se o aspeto real num terminal não bater com isto, muda-se este documento primeiro e o código depois. Não há código nesta ronda.

**Mockup do novo aspeto (R130):** `docs/mockup/ASPETO-DA-CLI.html` (19 ecrãs, tal como o dono o fez) e a 2.ª versão `docs/mockup/ASPETO-DA-CLI-v2.html` (R133, 20 ecrãs, corrigida onde o núcleo o obriga) e `docs/mockup/LEIA-ME.md` (o confronto com o núcleo e as decisões D132 a D141). É o alvo visual da reescrita; o plano de design novo está em `docs/PLANO-CLI-NOVA.md` (R131, revisto na R132; decisões D132 a D142 aceites; a D142 revoga o «sem fundo pintado» da D122 e o mockup manda em tudo o que o núcleo permite), e até cada parte entrar o que está abaixo continua a ser o que o código faz.

## Direção visual revista (R119: D118, D119, D122, D123)

**Estado:** aceite pelo dono na ronda 119 e implementada por partes (ordem da D120, aceite na R120). **Feito na R120:** cores por profundidade e por terminal, `--tema`, `--cores`, `NO_COLOR` e sem fundo pintado. **Feito na R122:** etiqueta do modo como ponto de cor, linha fina por baixo do cabeçalho e barra `━`/`╌`. **Feito na R123:** título e contador dentro da linha do painel e borda por estado. **Feito na R124:** `▎` nos avisos curtos (`AvisoCurto`), barra partida em verde e amarelo com incertas (com a nota ao lado do número) e a hora ao lado do modo, à direita do cabeçalho (a do último registo, não o relógio). **Feito na R125:** a barra do ecrã de estado é verde (D129) (o modo em fluxo do JetBrains, D124, foi retirado na R142 pela D154). **Feito na R126 e R127:** onboarding (boas-vindas e sequência guiada). **Feito na R128:** animações (arco e brilho no «a trabalhar» do ensaio, `--no-motion`; D131 aceite na R129). **Feito na R129:** o spinner de pontos saiu do código. **Feito na R160 (D177):** o spinner de pontos voltou e o arco saiu (o dono prefere-o por se enquadrar com a estética); o brilho fica. **Falta:** o G-10 (do dono). Onde houver diferença, esta secção é o alvo e as outras são o que o código faz hoje; cada ronda que implementa uma parte atualiza a secção correspondente. **Feito na R143:** a galeria `--mockup` (D153; ver `docs/mockup/LEIA-ME.md`). **Feito na R136:** tema com todos os tons do mockup (tons claros novos) e os fundos de realce, nas quatro profundidades (D142).

**Porquê:** o dono viu a CLI no Mac e achou o aspeto fraco. Medido: o Terminal do macOS anuncia `COLORTERM=truecolor` e o terminal do JetBrains não (`COLORTERM` vazio, `TERMINAL_EMULATOR=JetBrains-JediTerm`); sem `COLORTERM` o Ink arredonda as cores para 256 (ou 16), sem controlo nosso, por isso os dois terminais mostram tons diferentes. A CLI entra no ecrã alternativo; o scroll com a CLI aberta no JetBrains não ficou explicado. **R142 (D154):** o JetBrains deixou de ser suportado; esta passagem fica como histórico.

**Tom.** Sóbria, profissional e amigável, como o Claude Code: o fundo geral e a cor de texto são os do terminal (só os fundos de realce são pintados, D142), quase tudo em texto normal ou apagado, e a cor só entra com um papel. Português de Portugal, tratamento por «tu», frases curtas. Nome na interface: **Sniper** (nome dado na R135, D143). Marca: `✦`. Sem mascote, sem tema espacial, sem faíscas nem outros ornamentos (rejeitados na D123).

**Paleta, sete papéis.** O texto normal é a cor por omissão do terminal.

| Papel | Para quê | Escuro | Claro |
| --- | --- | --- | --- |
| Identidade | marca, título dos painéis, painel em foco, passo atual, rotação | `#B9B4F2` | `#5B4FB8` |
| Destaque | números e teclas de atalho | `#F2B49C` | `#A34B33` |
| Dados | horas, códigos de turma, prazos, nomes de ficheiros | `#9CC5EE` | `#245C9C` |
| Sucesso | confirmado `✔`, barra de progresso | `#A9D8A0` | `#2F6F36` |
| Aviso | simulação, incerto `⚠` | `#EBCB86` | `#7D5508` |
| Erro | falhas, gravação real | `#EE9CA0` | `#A3343F` |
| Secundário | linhas, rótulos | `#8F8D95` | `#6E695F` |

Estes são os valores de 24 bits. Os de 256 e 16 cores são escolhidos à mão (R120), porque o arredondamento automático juntava papéis diferentes no mesmo tom:

| Papel | Escuro, 256 | Escuro, 16 | Claro, 256 | Claro, 16 |
| --- | --- | --- | --- | --- |
| Identidade | 147 | `magentaBright` | 61 | `magenta` |
| Destaque | 216 | `yellowBright` | 130 | `blue` |
| Dados | 153 | `blueBright` | 25 | `cyan` |
| Sucesso | 151 | `greenBright` | 22 | `green` |
| Aviso | 222 | `yellow` | 94 | `yellow` |
| Erro | 217 | `redBright` | 124 | `red` |
| Secundário | 246 | `gray` | 59 | `gray` |

**Fundos de realce e linhas (D142, R136).** São os do mockup; o fundo geral e o texto continuam a ser os do terminal. No claro, `faixaSucesso`, `faixaErro` e `faixaInfo` não existem no mockup e são tons propostos na R136 (D147).

| Fundo | Onde | Escuro | Claro | Escuro, 256 | Claro, 256 | 16 cores |
| --- | --- | --- | --- | --- | --- | --- |
| `linha` | linhas e bordas | `#3A3943` | `#CFCABF` | 237 | 187 | `gray` |
| `selecao` | linha selecionada, pílula | `#25242E` | `#EFEBE0` | 235 | 254 | sem fundo |
| `blocoConsola` | bloco da consola | `#101015` | `#F1EEE5` | 233 | 255 | sem fundo |
| `faixaSucesso` | faixa de veredicto, feito | `#1D2A20` | `#E6F1DF` (proposto) | sem fundo | 194 | sem fundo |
| `faixaAviso` | faixa de veredicto, aviso | `#2D2819` | `#F6EBCF` | sem fundo | 230 | sem fundo |
| `faixaErro` | faixa de veredicto, erro | `#2F1F22` | `#FAE7E7` (proposto) | sem fundo | 224 | sem fundo |
| `faixaInfo` | faixa de veredicto, informação | `#1B2633` | `#E3EDF8` (proposto) | sem fundo | 195 | sem fundo |

«Sem fundo» é `undefined` no tema: não se pinta nada e a faixa lê-se só pela `▎` na cor do estado e pelo texto, como sem cor. No escuro a 256 cores o cubo não tem tons escuros com tinta que deixem o secundário legível (o verde 22 e o oliva 58 dão cerca de 2,6 e 2,2:1), por isso as faixas ficam sem fundo. O contraste é medido em `cli/test/tema-fundos.test.js` (WCAG): papéis sobre o fundo do terminal, e texto, dados e a cor da faixa sobre cada fundo, com mínimo de 4,5 a 24 bits e de 4,4 a 256 cores (o cubo tem seis níveis por canal), e 4,4 para o secundário sobre os fundos (o `--wb` escuro do mockup dá 4,49).

Com `NO_COLOR` não há cor e o estado vê-se só pelos símbolos. Em terminal claro usam-se os tons mais fundos, porque os pastéis perdem contraste em fundo branco. Sem cor por UC (D125, aceite na R120).

**Painéis com linhas.** Linha fina, cantos redondos (`╭─╮│╰╯`) e o título dentro da linha de cima, com o contador a destaque (por exemplo «Inscrições · 5/5»). A borda diz o estado: cinzenta por omissão, lilás no painel em foco, rosa no que pede ação ou é erro, amarela no aviso. Avisos curtos usam só uma barra à esquerda (`▎`). Cabeçalho: marca, nome e versão à esquerda; à direita o modo, o ponto `●` e a hora; por baixo uma linha `━━━━` lilás seguida de `─` cinzenta. No painel de estado, lado a lado: «Inscrições» (barra de progresso, uma linha por UC com o código da turma a azul) à esquerda; «Agora» (a rodar, próxima ronda, modo) e «Controlo» (T-60, T-10, T-2) à direita; «Registo» (hora a azul) em toda a largura; teclas no fim (tecla a destaque, rótulo apagado). Os limites de tamanho atuais mantêm-se (a revisão é na R122).

**Modo e risco.** `simulação` com ponto amarelo; `gravação real` com ponto rosa. Em gravação real, em estados incertos e em erros não há decoração: texto sóbrio e o que fazer (por exemplo, «Não voltes a gravar. Abre a lista no site e vê a coluna «Turmas».»).

**Símbolos.** `✔ ✖ ⚠ ○ ◉ ❯` mantêm-se. A barra passa a `━` (cheia, na cor do estado; parte-se em verde e amarelo quando há uma incerta) e `╌` (vazia). A rotação é o spinner de pontos, `⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏` (trocado pelo arco `◜◝◞◟` na R160, D177), e o texto de «a trabalhar» tem um brilho que o atravessa. Deixa de se usar a barra `█░`.

**Movimento.** Só numa linha (o spinner de pontos e o brilho; D177); sem campo de estrelas nem mascote. Mantém-se o limite de 10 atualizações por segundo, em qualquer modo (D176: a 1 por segundo no dia D o movimento soluçava), e nenhum movimento fora de um terminal interativo ou com `--no-motion`. O gráfico da ligação e a demonstração têm um relógio próprio, de 30 imagens por segundo no máximo, que abranda quando o computador não acompanha (R578, D512). Durante o ciclo da demonstração mudam os dados, e os painéis desenham-nos como no uso real, sem brilhos (R581, D516).

**Janelas pequenas (R575, D509).** O ecrã principal funciona de 1×1 ao ecrã inteiro. Uma peça que não cabe inteira sai; nunca se corta. O horário é a grelha quando todos os nomes cabem inteiros, e senão uma lista por dia (dia, horas, turma, sala ou choque). Abaixo de 80 colunas os painéis ficam uns por baixo dos outros, por esta ordem de importância: a hora H, os alvos, a semana, a prontidão, o registo, a ligação e os controlos. Abaixo de 40 colunas ou de 9 linhas ficam linhas simples (`ecra-minimo.js`). Os outros ecrãs pedem 80×24.

**Arranque (R592, D528).** Ao abrir, a corrente chega a um painel de cada vez (0,1 a 0,8 s), os ponteiros vão ao fim da escala (até 1,6 s) e tudo assenta no ecrã verdadeiro (3,2 s), como num carro antigo. Só mudam as luzes e os ponteiros; o cabeçalho diz «AQUECIMENTO».

**Janela (R572, D506).** A grelha do estado depende da janela: 80×24 (os algarismos e os alvos), 100×30 (sete painéis), mais alta (mais as vagas e a sequência) e 160 colunas ou mais (três colunas alinhadas, com a sequência por baixo). São nove painéis: o registo mostra também a consola, e a «Sequência» mostra ao longo do tempo o que se prevê de cada cadeira e, durante e depois da corrida, o que aconteceu (R594, D532). **Painel ampliado (R594, D534):** não é o mesmo painel em grande: mostra secções com tudo o que se sabe do assunto, em uma, duas ou três colunas. O ecrã principal fica resumido, e os dados de fundo só se leem com um painel ampliado. O que não cabe percorre-se com ↑↓ ou com a roda, e o título diz quantas linhas faltam; nada se aperta nem se corta. Cada dado aparece uma vez em cada painel, ampliar é imediato, e o horário fica ao comprido, com duas linhas por hora (R595, D536, D538). **Contagens longas (R594, D533):** a mais de um dia, os algarismos são os dias, e ao lado ficam as horas, o equivalente em semanas ou meses e a data. Os algarismos têm sempre pontos com pelo menos o dobro das colunas em relação às linhas; quando não cabem, tiram-se os segundos, nunca a largura. Os algarismos crescem até encher o painel, e as linhas livres de uma janela alta vão primeiro para eles (R593, D529). As barras das vagas medem-se pelo maior número de vagas já lido, e não pelo de agora (R593, D530). O gráfico da ligação são barras, uma por resposta, só com células pintadas e em linhas inteiras (R592, D527), com a escala em ms à esquerda e cada barra na cor do tempo que mostra, do verde (100 ms) ao vermelho (2000 ms) (R574, D508); a escala começa no zero (R573, D507), e cada resposta nova empurra as outras um lugar, sem lhes mudar a altura nem a cor (R592, D528); antes da R592 a curva deslizava cerca de 0,7 s quando entra uma resposta (até 10 desenhos por segundo; parado com `--no-motion`).

**Ecrãs abertos (R573, D507).** Numa janela com pelo menos 100×46, um ecrã aberto ocupa em baixo só as linhas de que precisa e os painéis ao vivo ficam por cima, sem números nos títulos (`cli/src/faixa.js`). Os dias da semana têm todos a mesma largura; o que sobra fica do lado das horas. Nenhum painel grande fica com mais de duas linhas por encher.

**Terminais.** Híbrido (D122): o onboarding corre em fluxo, no terminal normal; o painel de estado ocupa o ecrã. O JetBrains deixou de ser suportado (D154, R142): a CLI pede sempre o ecrã alternativo e a D124 (painel em fluxo) está revogada.

**Onboarding (R123, D121 aceite na R120).** Boas-vindas e quatro passos, «Conta · Turmas · Ensaio · Pronto», com «Passo n de 4» e uma caixa por passo; só no primeiro arranque (sem `.env` completo ou sem proposta) e salta-se com uma tecla. Junta num só fio o que já existe (credenciais, escolha de turmas, ensaio); não acrescenta ações novas no site real. **Feito na R126 (1.ª fatia):** o ecrã de boas-vindas («Passo n de 4», Enter começa, `s` salta); **Feito na R127 (D130):** a sequência guiada (credenciais, turmas se faltam grupos, ensaio, estado). **R156/R157:** no macOS a sequência acaba na automação e a barra tem cinco passos, «Conta · Turmas · Ensaio · Automação · Pronto» («Passo n de 5»); fora do macOS ficam os quatro.

**Como se verifica.** Testes de componentes como abaixo, mais: a paleta por profundidade de cor (24 bits, 256, 16 e `NO_COLOR`), o fundo do terminal intacto, e o painel por tamanho. As cores, os símbolos e a fonte (que é do terminal, não nossa) só se confirmam no G-10, no Terminal do Mac (Windows e Linux só depois de a CLI estar terminada no Mac, D155).

## Princípios

1. **Convidativa e completa.** Ecrãs bem preenchidos, com toda a informação útil, barras de progresso e estados, e mesmo assim arrumados: um título por painel, uma hierarquia clara, o essencial em destaque.
2. **Dois públicos.** Quem usa pela primeira vez é guiado, passo a passo, sem jargão; quem sabe tem atalhos, detalhes técnicos e comandos (D95).
3. **Nunca necessária.** A CLI é uma camada fina por cima do núcleo (princípio 7). Tudo o que faz tem um comando equivalente que corre sem interface, e no dia D o bot corre na mesma sem ela.
4. **Honesta.** Mostra sempre o modo (D90) e nunca esconde uma incerteza: «incerto» é amarelo e manda confirmar à mão.

## Estrutura de cada ecrã

- **Cabeçalho:** nome, versão, modo (D90), contexto do ecrã (por exemplo «iA · a propor»), hora e desvio do relógio do servidor quando for relevante.
- **Corpo:** painéis com borda arredondada e um título; no máximo duas colunas.
- **Ajuda:** no modo guiado, um painel «Porquê isto?» com uma ou duas frases.
- **Barra de estado:** as teclas do ecrã e `? ajuda · d detalhes · / comandos`.
- **Tamanhos:** a partir de 100 colunas, duas colunas; entre 70 e 99, uma coluna; abaixo de 70 ou 20 linhas, modo compacto (sem painel de ajuda, mensagem a pedir mais espaço se nem assim couber). Redesenha ao redimensionar.

## Modo (D90)

> Revisto na R119 (ver «Direção visual revista»): o código ainda segue este texto (a ordem está no ROADMAP, D120 e D127).

Em todos os ecrãs, no cabeçalho: `simulação ●` com o ponto amarelo, ou `gravação real ●` com o ponto rosa (R122; antes eram blocos de cor). O rosa só existe aqui e nos erros. Sem cor (`NO_COLOR`) o modo lê-se pelo texto.

## Terminal (D96)

Pressupõe-se um terminal com UTF-8 (Windows Terminal, iTerm2, o Terminal do macOS, GNOME Terminal, Kitty, WezTerm, VS Code). As cores adaptam-se à profundidade do terminal: 24 bits, 256 ou 16 cores, ou nenhuma (R120, D119; ver «Cores»). Não há alternativa em ASCII: o que não tiver UTF-8 não é suportado, e o G-10 mostra-o se acontecer.

- **Ecrã alternativo** (`alternateScreen` do Ink): a CLI ocupa o terminal inteiro, sem pintar fundo (usa o do terminal, R120); ao sair, o terminal volta ao que era. Lá dentro não há histórico de rolagem, por isso o registo ao vivo vive no ficheiro de registo e, ao sair, a CLI escreve no ecrã normal um resumo (estado por UC, hora e caminho do registo).
- **Limpeza segura:** ao sair, seja por Ctrl+C, SIGTERM ou erro, o terminal fica restaurado (cursor, modos e ecrã normal), com os sinais da S3.
- **Sem terminal interativo** (launchd, redirecionamento, CI): a interface não arranca; há texto simples e o registo, como hoje (princípio 7). Não é compatibilidade com terminais antigos, é o caminho do dia D.

## Cores (D91, D94, D96; revisto na R120: D119, D122)

Fundo geral e cor de texto são os do terminal; só os fundos de realce são pintados (D142, R136). Sete papéis de cor (tabela em «Direção visual revista») em dois temas, escuro e claro, com um tom escolhido para cada profundidade.

- **Profundidade** (a primeira regra que se aplica): `--cores 24|256|16|0`; `NO_COLOR` (sem cor); `FORCE_COLOR` (0, 1, 2, 3); `COLORTERM=truecolor` ou `24bit`, ou Windows Terminal (`WT_SESSION`): 24 bits; `TERM=dumb`: sem cor; `TERM_PROGRAM=Apple_Terminal` (Terminal.app): 24 bits, sem `--cores` (U2, R199); `TERM` com `256color`: 256 cores; o resto: 16 cores. O ponto de arranque (`principal.js`) escolhe-a antes de carregar o Ink e alinha o `FORCE_COLOR` com ela, porque o chalk do Ink só o lê ao carregar.
- **Tema:** `--tema claro|escuro`; sem ele, o fundo de `COLORFGBG` (7 e 15 são claros); na dúvida, escuro. **Desde a R173 (T7, D182) a opção `--tema` já não existe: o ecrã tem um só tema escuro.**
- **Sem cor** (`NO_COLOR` ou `--cores 0`): o estado vê-se só pelos símbolos e pelo texto.
- Verde, amarelo e rosa só significam estado; a identidade é a cor do foco e dos títulos.
- **Laranja (R264, D265, por aceitar): só significa iA.** Ver «Cor do iA, controlos e rato» no fim deste documento. Nem o amarelo do aviso, nem o rosa da marca e do modo real, nem o vermelho do erro passam a querer dizer iA.
- Nomes antigos que o código ainda usa: `atenuado` e `borda` são o secundário, `info` são os dados; `fundo`, `barraEstado` e `texto` não têm cor (a do terminal). A etiqueta do modo (R122) é texto com um ponto de cor; `tintaSobreCor` já não é usada por ela.

## Símbolos (D92, D96)

> Revisto na R119 (ver «Direção visual revista»): o código ainda segue este texto (a ordem está no ROADMAP, D120 e D127).

Só Unicode: feito `✔`, falhou `✖`, incerto `⚠`, por fazer `○`, escolhido `◉`, cursor `❯`, a trabalhar o spinner de pontos `⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏` (do `movimento.js`; na R129 tinha saído e o arco `◜◝◞◟` ocupou o lugar; voltou na R160, D177), barra `━` e `╌` (R122; o ponto do modo é `●`), gráfico de linha `▁▂▃▄▅▆▇█`.

## Peças comuns

Barra de progresso (com número ao lado), lista de estados, lista de escolha, campo de texto, campo escondido (palavra-passe, com asteriscos), tabela simples, painel com título, etiqueta de modo, caixa de aviso, relógio de contagem decrescente, gráfico de linha pequeno (latência) e registo ao vivo (as últimas linhas do registo em ficheiro).

## Ecrãs

1. **Arranque e credenciais** (utilizador, palavra-passe escondida, onde fica guardada).
2. **Escolher turmas**, uma UC de cada vez, com vagas, sobreposições e a ordem das opções.
3. **Ensaio** em simulação: etapas com estado, tempos e o resultado.
4. **Automação:** o que vai mudar no computador e um «sim» (só nos sistemas com guarda provada). Feito na R155 (tecla `a`, `cli/src/ecra-automacao.js`): instala o agente do launchd, agenda o despertar do Mac 90 minutos antes da hora H e remove tudo com «remover»; só macOS (D173 a D175).
5. **Dia D:** contagem e go/no-go em destaque; o computador; as inscrições com barra por UC; pedidos e latência; registo ao vivo. Completo, mas hierárquico (D93): só o indicador de progresso se move, e a mesma informação vai sempre para o registo em ficheiro.
6. **Estado e relatório:** o que a D76 passou para aqui (estado por UC, linha do tempo, latências).
7. **Ajuda** (`?`).

## Para quem sabe (D95)

Modo guiado por omissão: explicações curtas por passo e o painel «Porquê isto?». Em qualquer ecrã: `?` ajuda, `d` painel de detalhes técnicos (pedidos, códigos, registo), `/` paleta de comandos com pesquisa (corre qualquer ação sem passar pelos menus) `--compact` para tirar a ajuda, `--tema claro|escuro` e `--cores 24|256|16|0` para as cores. Cada ação tem o seu comando sem interface (`npm run …`, `--json` onde fizer sentido). Nada existe só na CLI.

## Texto

Português de Portugal, frases curtas, verbos de ação. Um erro diz o que aconteceu e o que fazer, sem códigos crus (esses vão para `d`). Sem pontuação final em títulos e etiquetas.

## Movimento

> Revisto na R119 (ver «Direção visual revista»): o código ainda segue este texto (a ordem está no ROADMAP, D120 e D127).

Desde a R583 (D518), o ecrã principal tem quatro animações (saíram a da Sequência na R594 e a das teclas na R597, D540), cada uma ligada a um acontecimento e com menos de um segundo (`cli/src/animacoes.js`): contagem, vagas, verificações e ligação (o ponto do título, a única coisa que pisca). Um bloco do horário muda de cor inteiro e no mesmo instante, nunca linha a linha (R593, D529). Sem reflexos nos painéis. O que está em curso mostra o spinner, ou `◌` com `--no-motion`. Antes disso: Atualização ao vivo no máximo 10 vezes por segundo, em qualquer modo (D176); desde a R578 (D512), o gráfico da ligação e a demonstração vão até 30. Sem movimento fora de um terminal interativo ou com `--no-motion`. **Feito na R128:** `cli/src/movimento.js` (na R128 o arco `◜◝◞◟`, hoje o spinner de pontos, e o brilho em negrito, para se ver sem cor); só o ensaio a correr tem «a trabalhar». **R160 (D177):** o arco dá lugar ao spinner de pontos, o brilho fica. **R159 (D176):** o ritmo é de 10 por segundo em qualquer modo (a D131, 1 por segundo no dia D, caiu).

## Como se verifica

Testes de componentes com `ink-testing-library`, vistos falhar primeiro: o quadro (sem cor) por tamanho de terminal (60×20, 80×24, 120×30), o ecrã a ocupar o terminal sem pintar fundo, e o arranque e a saída do ecrã alternativo (o terminal fica restaurado também com Ctrl+C e com um erro). O aspeto real, as cores e o teclado verificam-se no G-10, com capturas de ecrã do dono num Mac e num Windows.

## Ecrã no Terminal.app (R148, D168 e D169)

- **Moldura (Terminal.app, R149, D170):** a CLI põe o fundo do separador em `#191A1C` por AppleScript e repõe a cor original à saída (se o processo for morto à força, fecha o separador para repor). **Nos outros terminais** (D169) o ecrã pinta todas as células, mas a margem interior da janela do Terminal.app é da cor de fundo do perfil e não se pode pintar a partir da app. Cria um perfil só para o Sniper (Ajustes › Perfis) e põe a cor de fundo em `#191A1C` (Texto › Cor de fundo); a margem fica igual ao ecrã.
- **24 bits:** o Terminal.app não anuncia `COLORTERM=truecolor`, mas desde a R199 (U2, D190) a CLI reconhece-o por `TERM_PROGRAM=Apple_Terminal` e arranca em 24 bits sem `--cores 24` (visto a funcionar no Mac do dono com `--cores 24`, 2026-12-01; **sem a opção ainda por ver**, gate do dono). Noutros terminais sem `COLORTERM` mantém-se o aviso e `--cores 24`.
- **Dados reais (R152):** a CLI lê `agendador.estado.json`, `estado.json` e o fim do `agendador.log` a cada segundo (só leitura); `--demo` mostra os dez estados fixos do modelo (← →). Uma verificação que o núcleo não escreveu aparece como `·` «sem dados», nunca como certa. Desde a R154 o núcleo escreve Sessão, Horários e Página (D135) em `prontidao` a cada ponto de controlo, antes disso ficavam sempre «sem dados».
- **Roda do rato:** a CLI liga o modo de rato para a roda não rolar o histórico do shell por cima do ecrã. Com ele ligado, selecionar texto pede a tecla Option.
- **Migração para o aspeto atual (R162, D178, D179):** o estilo antigo vai desaparecer; o plano e a ordem (T1 a T8) estão no ROADMAP, «C3.8b». **Hoje:** o primeiro arranque (boas-vindas com a barra de passos e o estado das credenciais; Enter continua, `s` salta nas boas-vindas, `q` fecha; o fluxo que escreve as credenciais ainda não existe, T3b), o estado, a ajuda (`?`), os detalhes (`d`) e a paleta de comandos (`:`, só mostra o comando). Com um ecrã aberto o Esc fecha-o em vez de sair e não se abre outro por cima; `q` sai sempre, menos na paleta, onde escreve na pesquisa. O rodapé só mostra as teclas que fazem algo (`TECLAS_VIVAS` em `app.js`), e cada passo acrescenta a sua. O resto (consola `l`, fluxo das credenciais, credenciais, turmas, ensaio, automação) continua no estilo antigo, que é o de `npm run cli` até ao T7.

## Navegação e cor da marca (R176: D184, D185 e D186)

O dono viu a CLI no Terminal (gates R170 a R175) e disse: não dá para navegar pelas turmas nem pelas configurações livremente; a moldura não tem a cor do fundo; a UI parece por terminar, falta cor no nome e nos acentos. Esta secção fixa o que se quer; o código vem nas rondas R177 e R178.

### Mapa de ecrãs e teclas (como está no código na R182; o quadro de dados é `cli/src/mapa-ecras.js` e `cli/test/mapa-ecras.test.js` compara os dois)

| Ecrã | Como se abre | Como se sai | Quando não abre |
| --- | --- | --- | --- |
| Estado | é o ecrã de base | `Ctrl+C`, duas vezes, fecha a app (de qualquer ecrã; R569, D503) | — |
| Ajuda | `?` no estado e nos detalhes | `?` ou Esc | — |
| Detalhes | `d` no estado e na ajuda | `d` ou Esc | — |
| Paleta | `/` no estado, na ajuda e nos detalhes (até à R557, `:`) | Esc | — |
| Comando | Enter na paleta, ou começar a caça às vagas (R558, D486) | Esc volta à paleta (da caça, ao estado); a correr, pergunta e o segundo Esc pára o comando | no `--demo` nada corre |
| Turmas | Enter na linha Turmas das Configurações quando não há a tecla `i`, ou vindo do controlo manual dela (havendo, a linha abre o ecrã da tecla `i`: beta, decisão 23); sem tecla própria desde a R325 | Esc volta sem gravar; com respostas por gravar ambos perguntam antes (Enter sai, `n` fica) | sem proposta legível, ou perto da hora H (D160) |
| Configurar | Enter nas turmas, sem proposta ou com ela ilegível | Esc volta às turmas (e pára o processo) | sem lançador, ou perto da hora H |
| Ensaio | `e` no estado, na ajuda e nos detalhes | Esc volta (e pára o processo) | sem lançador, ou perto da hora H |
| iA | `i` no estado, na ajuda e nos detalhes; Enter no estado (R334, A1, D316) | Esc volta (e pára o processo) | sem lançador, ou perto da hora H |
| Automação | Enter na linha Automação das Configurações (sem tecla própria desde a R325) | Esc volta (menos a meio da ação) | sem o agente do launchd |
| Dia D | Enter na linha Automação das Configurações, fora do macOS (beta, decisão 22) | Esc volta às Configurações | no macOS (aí abre a Automação) |
| Resultado | `r` no estado, na ajuda e nos detalhes | Esc volta | no `--demo` |
| Caça às vagas | `v` no resultado | Esc volta ao resultado | perto da hora H |
| Configurações | `c` no estado, na ajuda e nos detalhes | Esc volta; Enter abre as credenciais ou a automação e o Esc daí volta às Configurações | no `--demo` (sem leitor das credenciais) |
| Vagas depois da hora H | Enter na linha Vagas das Configurações (R549, D478) | Esc volta às Configurações sem mudar nada | sem configuração, ou perto da hora H |
| Limpar configurações | Enter na linha Limpeza das Configurações, ou `/limpar-configuracoes` (R591, D526) | Esc volta sem limpar; depois da limpeza, Enter reabre o sniper | no `--demo`, ou perto da hora H |
| Credenciais | `c` no arranque; Enter nas Configurações | Esc cancela (nas Configurações volta a elas) | só no primeiro arranque ou a partir das Configurações |
| Boas-vindas | no primeiro arranque | quatro páginas (R326, U14a): Enter e → avançam, ← e Esc recuam; o Enter da última continua; `s` salta | — |
| Arranque | depois das boas-vindas (ou com `--arranque`) | Enter continua, Esc volta às boas-vindas (com `--arranque` não faz nada) | — |

### O que falha hoje (lido no código, `acaoDaTecla` em `app.js`)

1. Todas as teclas de abrir (`t`, `e`, `a`, `d`, `?`, `:`) só funcionam **a partir do estado**: de dentro de um ecrã é preciso fechar primeiro.
2. **Não há ecrã de configurações.** O que o dono quer mudar (credenciais, modo, hora H, automação) está espalhado ou só no `.env` e no `config.json`.
3. As setas ← → no estado só mudam alguma coisa no `--demo`.
4. Nos ecrãs com campo de texto o `q` escreve-se; a saída é o Esc, e nada garante uma saída que valha sempre.
5. Quando `t` e `e` não abrem (sem proposta, ou na janela da hora H), o rodapé não diz porquê.

### D184: regras de navegação

1. **Esc volta sempre um nível** e nenhum ecrã o ignora. No estado, Esc fecha a app.
2. **`Ctrl+C` sai sempre, de qualquer ecrã** (desde a R569, à segunda vez: D503), também com um campo de texto aberto. Verificado na R177: o Ink já sai com `Ctrl+C` de todos os ecrãs (`exitOnCtrlC`), com o ensaio a correr incluído (o processo pára uma só vez); fixado em `cli/test/navegacao-ctrl-c.test.js`.
3. **O rodapé diz sempre como voltar e como sair**, e quando uma tecla não abre diz porquê (sem proposta, janela da hora H, sem agente).
4. **Qualquer ecrã se abre e se fecha a qualquer momento, sem efeitos.** Nada grava, corre ou instala sem confirmação escrita; fechar nunca confirma nada.
5. **Os ecrãs principais abrem-se de qualquer outro ecrã sem campo de texto aberto**, por tecla visível no rodapé, sem fechar primeiro.
6. **Turmas:** ← → entre grupos (incluindo voltar a um já respondido), ↑↓ entre turmas, e sair a meio sem gravar. Feito na R180 (`reduzirTurmas`): a → só passa por grupos já respondidos, por isso a lista de escolhas nunca tem buracos.
7. **Configurações:** um ecrã próprio, aberto pela `c` do estado (feito na R181). Credenciais e automação abrem-se com Enter; o modo e a hora H só se mostram (D187 proposta); o Enter neles não abre nada e diz «só para ver» e onde se muda (R309, U11b-2, achado A4 da auditoria da R306), até à tecla seguinte.
8. **Este mapa é um quadro único**, o de cima, e um teste falha se um ecrã novo não tiver entrada e saída nele. Feito na R182: `cli/src/mapa-ecras.js` guarda o quadro; o teste confere-o com o `acaoDaTecla` (cada tecla abre o que diz, a partir dos ecrãs que diz, e de mais nenhum; o Esc faz o que diz) e com esta tabela (mesmos ecrãs, pela mesma ordem, com as mesmas teclas). Para um ecrã novo: acrescenta a linha aqui e a entrada no ficheiro.

**Decidido (R177, `avança`):** o que há em Configurações: credenciais, modo (simulação ou gravação real), hora H e automação, cada um aberto no mesmo ecrã que já existe e só a partir daí. Nada que grave sem confirmação.

### D185: cor da marca

- O nome «SNIPER» no cabeçalho e os acentos (a marca da linha selecionada, o selo, os títulos) usam uma **cor de marca** vermelha.
- É um vermelho **diferente do vermelho de erro**, para um erro não parecer só mais um acento. O de erro continua a ser o único que quer dizer «falhou» (D150).
- Contraste mínimo de 4,5:1 com o fundo `#191A1C` (R236; era `#141416`), medido em teste, como na D163. **Fixada na R184: `#F0386B`** (`ASPETO.marca`; 4,8:1 com o fundo, ΔE 21 do vermelho de erro `#FF5F5F`, ambos medidos em `cli/test/cor-de-marca.test.js`). Marca o nome «SNIPER», a linha `━` do cabeçalho, a marca da linha selecionada (`▌` no estado e na paleta, `❯` nas Configurações e nas turmas, e a turma selecionada) e o nome de cada título de secção (a contagem fica na cor do texto). **O dono aceitou o framboesa na R186.** Feito na R184 e R186.
- Escolhida a opção A (marca distinta do erro) por defeito; o dono pode mudar para B (o mesmo vermelho) até à R178.

### D186: moldura

- O critério é medido: **a margem do terminal tem de ter exactamente o `#191A1C`** do fundo do Sniper.
- **Causa (R185):** o dono mediu em sRGB (Digital Color Meter, 2026-12-03) `26 26 29` na margem e `20 20 22` nas células. O `background color` do Terminal.app lê-se no perfil Generic RGB (gama 1,8) e o ecrã mostra-se em sRGB: com a gama 1,8 o `#141416` «cru» vê-se exatamente `26 26 29`. **Correção:** o AppleScript recebe agora `corParaOTerminal` (`#141416` → `4161, 4161, 4490`), que se vê `20 20 22`; a cor original repõe-se tal como foi lida. Por confirmar no Mac: o dono volta a medir a margem (deve dar `20 20 22`).
- A causa por descobrir na R178 (o código já pinta o fundo ao abrir e repõe-no ao sair, mas a cor vista não bate). O dono dá o valor real da moldura, por captura de ecrã ou pelo Digital Color Meter do macOS em sRGB.
- Nada do que fica combinado aqui depende de um perfil do Terminal.app feito à mão (D168): a CLI tem de ficar certa sozinha.


## Experiência da CLI: achados e regras propostas (R188: D190 a D195)

O dono disse (2026-12-03) que a CLI ainda parece crua e primitiva: falta cor, a navegação não é clara, não deixa colar e a saída é confusa (`q` e `Ctrl+C`). A ronda 188 (só docs) reproduziu-o numa CLI a sério dentro de um terminal simulado; os 20 achados, o que não se viu e as perguntas ao dono estão em `docs/AUDIT-UX-CLI-RONDA-188.md`. **Nada desta secção está feito**: são as regras que as rondas U1 a U6 (ROADMAP, C3.8c) passam a cumprir depois de o dono aceitar as decisões D190 a D195 (aceites com `ok` na R189; a D196, o título da janela, aceite com `ok` na R190). O mapa de ecrãs e teclas acima descreve o código de hoje e continua a ser conferido pelo teste.

### Saída e voltar (D191; feito na R204 menos o aviso das turmas, U4b)

- `Esc` volta um nível, em **todos** os ecrãs, incluindo as boas-vindas e o arranque (R204, D225): do arranque volta às boas-vindas; nas boas-vindas, ou no arranque aberto com `--arranque`, fecha a app como no estado (D184, regra 1, não muda).
- **R569 (D503), em vigor:** só o `Ctrl+C` sai, em todos os ecrãs, e à segunda vez em três segundos (`cli/src/saida.js`). A primeira diz, no lugar do rodapé, o que se interrompe ou perde. As duas regras seguintes são as de antes.
- `q` sai da app **só onde não se escreve texto**; nos campos de texto escreve uma letra e o rodapé diz-o pela ausência do `q`.
- `Ctrl+C` sai sempre. O rodapé só o escreve onde o `q` não serve (campos de texto); nos outros, `q sair`.
- Uma só palavra: **sair** (hoje há `fechar`, `sai` e `sair`).
- Sair das turmas com respostas por gravar **pergunta antes**; sair sem respostas novas não pergunta.

### Palavras do Esc (D304, R310)

Os rodapés dizem o que o Esc faz com uma destas palavras, e só estas. Cada uma quer dizer uma coisa, e o teste `cli/test/d304-palavras-do-esc.test.js` falha com uma palavra nova ou com uma que já ninguém usa.

| Palavra no rodapé | O que o Esc faz |
|---|---|
| `volta` | sai do ecrã para o anterior; não muda nem escreve nada |
| `volta sem escrever` | o mesmo, quando há uma proposta por escrever: fica por escrever |
| `cancela e volta` | pára o processo que está a correr (ensaio, `configurar`, leitura do autopiloto) e volta |
| `pára` | pergunta e, com um segundo Esc, pára o comando que está a correr; o ecrã fica, com o que ele escreveu (R558) |
| `cancela` | abandona o campo que se estava a preencher (credenciais): nunca guarda o que se escreveu |
| `mantém` | numa confirmação, fica com o que já existe (credenciais já preenchidas): não substitui |
| `fecha` | fecha a ajuda e volta ao ecrã por baixo |
| `fechar` | o mesmo, no rodapé curto das peças comuns (`pecas.js`) |

Nenhuma destas palavras guarda ou grava: guardar e gravar são sempre o Enter (ou o `g`), com a palavra própria no rodapé («guarda», «substitui», «escreve», «grava»).

### Colar e escrever (D193, proposta)

- Todos os campos usam o `usePaste` do Ink 8 (modo de colagem do terminal); o texto colado chega inteiro e não passa pelo teclado.
- Utilizador: sem mudanças de linha nem controlos, sem espaços nas pontas. Palavra-passe: só se tira a mudança de linha do fim (espaços contam, são da palavra-passe).
- `Ctrl+U` limpa o campo, `Ctrl+W` apaga uma palavra, ← → movem o cursor.
- A palavra-passe mostra um asterisco por carácter, escrito ou colado, até à largura do campo (R580, D513, revê a D107); o texto nunca se desenha nem entra no estado do React. Ao colar aparece também «✓ colado».
- O erro de escrita do `.env` diz o motivo («a palavra-passe tem uma mudança de linha», «está vazia»), nunca só `valor-invalido`.
- Com um campo de texto aberto o modo de rato desliga-se (colar com o rato e selecionar passam a ser do terminal); volta a ligar-se nos outros ecrãs (D168).

### Navegação (D192, proposta)

- O rodapé das turmas diz `↑↓ move`, `Espaço marca`, `Enter confirma`, `s salta`, `←→ grupos`, `Esc volta`; o que não faz algo diz porquê («marca pelo menos uma turma, ou salta com s»).
- Visão geral dos grupos em cada passo (`● ● ○ ○ ○`) e trilho «ESTADO › TURMAS» no cabeçalho de todos os ecrãs abertos por cima do estado.
- No estado, ↑↓ escolhem o alvo e o Enter abre o detalhe, só de leitura; se não houver como, a `▌` deixa de se desenhar (uma marca de seleção que não se mexe promete o que não faz).

### Aspeto (D194, proposta)

- **Todos os ecrãs** (o dono, R189: «todos os ecrãs parecem crus, falta cor em todos»), com a mesma linguagem, nunca um ecrã pintado e os outros por pintar. Linha selecionada com **fundo** em todas as listas (D142 já o previa); teclas do rodapé na cor de marca; ecrãs de lista e de formulário em painéis que ocupam a largura; o resumo ao sair com cor e com a próxima ação (feito na R211, U6c: `cli/src/resumo-ao-sair.js`; a cor só ao sair da interface, fora de um terminal interativo texto simples com as mesmas palavras; a próxima ação segue a ordem do perigo, a incerta primeiro).
- **Painéis (R212, U6d, D229, turmas primeiro):** a 100×30 ou mais o ecrã das turmas, enquanto se escolhe, tem duas colunas como o estado (lista de 68 colunas à esquerda, `DIREITA` = 28 à direita): o painel «ORDEM ESCOLHIDA n/N» com um grupo por linha (`✔` com a ordem, `–` saltado, `▸` o aberto, `○` por responder) e a ajuda da ordem de preferência; com um só grupo, «PREFERÊNCIA» só com a ajuda. O realce da linha selecionada acaba na lista. **R213 (U6e):** o fim das turmas tem também duas colunas (a ordem escolhida e o painel «GRAVAR», só texto fixo: o que o `g` faz, «Agora não se grava.» ou «Já está gravado»). **R214 (U6f):** as Configurações (painel «SELECIONADO n/4», por linha) e as Credenciais (painel «ONDE FICA», por passo) também têm duas colunas a 100×30 ou mais, só com texto fixo. **R215 (U6g):** o ensaio (aviso: «DEPOIS DO «SIM»»; resumo com totais: «LEGENDA») e a automação (plano: «JÁ NO COMPUTADOR») também têm duas colunas a 100×30 ou mais; a correr, no fim com erro e no bloqueio ficam numa coluna. O ecrã sem grupos e os outros ecrãs continuam em coluna única (D231).

### Arranque em Terminal.app (D190, proposta)

- Em `TERM_PROGRAM=Apple_Terminal` a CLI arranca em 24 bits sem `--cores 24`; nos outros terminais mantém-se o aviso da D181.

### Título da janela (D196, aceite na R190, feita na U2b, R200)

- Formato `Sniper - <Ecrã>`, com os nomes do quadro `cli/src/mapa-ecras.js` (Estado, Ajuda, Detalhes, Paleta, Turmas, Ensaio, Automação, Configurações, Credenciais, Boas-vindas, Arranque); um teste falha se um ecrã não tiver título.
- Em gravação real acrescenta « · GRAVAÇÃO REAL»; em simulação não acrescenta nada.
- Escreve-se com `ESC ] 0 ; texto BEL` (janela e separador) quando o ecrã muda, só num terminal interativo; o texto vem só da tabela, nunca de ficheiros nem de dados.
- À saída (`Ctrl+C`, sinais, erro) repõe-se o título pelo mesmo caminho do modo de rato (D168) e da cor de fundo (D170). Por confirmar no Terminal.app (G-12).
- Código (R200): `cli/src/titulo-janela.js` (`tituloDaJanela`, `sequenciaDoTitulo`, `GUARDAR_TITULO` = `CSI 22;0t`, `REPOR_TITULO` = `CSI 23;0t`); o `App` recebe `titulo.definir` e escreve-o quando o ecrã ou o modo mudam; a entrada guarda o título antes de desenhar e repõe-no no `finally`, depois do rato. Um ecrã que não esteja no quadro dá só «Sniper» (nunca se escreve o que vem de fora); um modo desconhecido mostra « · GRAVAÇÃO REAL». Testes: `cli/test/u2b-titulo-da-janela.test.js`.

## Cor do iA, controlos e rato (R264: D265 a D269, aceites na R266)

Pedido do dono na ronda 264: o iA ganha uma **cor de destaque própria**, «para se notar a importância» (um amarelo ou laranja que ainda não tenha sido usado, e **tudo o que refere o iA** nela); a **navegação e os controlos** da CLI voltam a ser melhorados; e a CLI passa a ter **suporte de rato**. **Feito até agora (R266, U13a):** só a cor no tema (`ia`), a peça `TextoIA` e o teste `cli/test/cor-do-ia.test.js` (contraste, distância às outras cores, nenhum estado a usar o laranja, e só o tema e a peça a escreverem a cor); **nenhum ecrã a usa ainda** (U13b). O resto (navegação, rato) está por fazer. Os números de cor abaixo foram medidos por script na R264 e passaram a estar nesse teste (contraste ≥ 4,5:1; ΔE76 ≥ 25 a cada cor do tema).

### A cor do iA (D265)

- **Proposta: `#FF8A3D` (laranja).** Contraste com o fundo `#191A1C`: 7,4:1; com a linha selecionada `#2C1220`: 7,4:1 (o tema exige 4,5:1, D163). Distância de cor (CIE76) às outras cores do tema: aviso `#F2B84B` 30, vermelho `#FF5F5F` 35, marca `#F0386B` 56, sucesso `#5FD38A` 94, dados `#6FB1FF` 110. A D185 mediu a marca a 21 do vermelho (não diz que fórmula usou: a comparação com o 21 é só indicativa).
- **Porque não amarelo:** o amarelo já é o aviso e o «incerto» (`#F2B84B`, e o ponto da simulação). Os amarelos medidos (`#E8A317`, `#FFA94D`) ficam a 14 do aviso, perto demais para um erro de leitura num sítio onde ler mal custa (um «incerto» a parecer iA, ou ao contrário). Um laranja mais claro (`#FF9A3C`) fica a 21. O `#FF8A3D` é o mais afastado do aviso e do vermelho que ainda se lê como «amarelo/laranja».
- **Regra nova:** o laranja só significa iA, como o verde, o amarelo e o rosa só significam estado. O iA nunca usa as cores de estado para se identificar, e o estado nunca usa o laranja.
- **Só 24 bits** (D167): não há arredondamento para 256 nem 16 cores. Sem cor (`NO_COLOR`, `--cores 0`) o iA reconhece-se pelo texto «iA»; nada depende só da cor.
- **O que ganha a cor (proposta, D266):** a palavra «iA» onde quer que apareça; a tecla `i` e o seu texto no rodapé; o nome do ecrã do autopiloto, o trilho e o título dos painéis dentro dele; as linhas em que o iA propõe, com os motivos; o texto da ajuda que fala do iA; e, **se o D266 for aceite**, um indicador `iA ●` no cabeçalho enquanto o iA tiver algo armado, agendado ou a vigiar (**feito na R347 (A8b)**, com o sentido da D326: a automação do computador está ligada).
- **O que não ganha a cor:** os dados (UCs, turmas, horas, vagas) e os estados (verde, amarelo, vermelho) mesmo dentro do autopiloto, para o laranja não se confundir com um aviso por estar em todo o lado. O título da janela não leva cor (é texto).
- **Como se garante:** uma só peça (`pecas.js`) escreve o iA; um teste de contraste com o fundo e com a linha selecionada (junto ao da D163); e um teste que **falha se aparecer a palavra «iA» escrita à mão** num ecrã fora dessa peça. Hoje a palavra aparece em `ecra-autopiloto.js`, `app.js` e `pecas.js`; o ecrã chama-se «Autopiloto», por isso o inventário da fatia tem de procurar também isso.
- **Por ver:** o aspeto no Terminal.app do Mac do dono (gate do dono, a abrir quando a U13b puser a cor nos ecrãs).

### Navegação e controlos (D267)

A navegação já foi tratada várias vezes (D184 a D186, U4, U5) e a **U11** ficou à espera de casos concretos do dono. O dono voltou a pedir melhoria. A proposta é **não redesenhar às cegas**:

1. O dono dá casos concretos, no formato «carrego X em Y e esperava Z» (a U11 já os pedia).
2. Uma ronda de **auditoria só de leitura** compara o mapa de teclas de hoje (`cli/src/mapa-ecras.js`, tabela acima) com um modelo coerente: as mesmas teclas a fazer a mesma coisa em todos os ecrãs, Esc sempre «voltar», o rodapé sempre a dizer o que cada tecla faz, e o que se pode fazer só com o teclado, só com o rato ou com ambos. Sai um documento como o `docs/AUDIT-UX-CLI-RONDA-188.md`.
3. Depois, **uma fatia por grupo de ecrãs**, testes primeiro.

A navegação vem **antes** do rato: o rato aciona as mesmas ações que o teclado, por isso construí-lo sobre a navegação antiga era para refazer.

### Suporte de rato (D268)

**Hoje (lido no código, R264):** `cli/src/app.js` liga `ESC[?1000h ESC[?1006h` (botões e coordenadas SGR) e desliga à saída, só para a roda não rolar o histórico do shell (D168). O comentário no código diz que o Ink descarta as sequências de rato: a app **ignora cliques e roda**. Nos ecrãs com campo de texto o rato fica desligado (D193) para o Cmd+V, o clique direito e a seleção ficarem do terminal.

**O que se quer:** cliques e roda a fazerem coisas. Proposta de âmbito:

- **Cliques:** escolher uma linha de uma lista (turmas, UCs, configurações, paleta); abrir um ecrã pela tecla do rodapé; voltar. A roda percorre as listas.
- **Nunca por clique:** confirmar o «sim», gravar, armar a gravação real, aplicar uma proposta, remover a automação ou sair com alterações por gravar. Tudo o que tem efeito fora do ecrã continua só no teclado (proposta minha: um clique sem querer, ou numa linha que mudou de sítio entre dois desenhos, não pode ter efeito fora do ecrã; o «sim» escrito já é essa guarda).
- **Sem rato onde se escreve:** os ecrãs com campo de texto continuam com o rato ao terminal (D193).
- **Sem hover:** só botões e roda (`?1000`/`?1006`, os que já se ligam); não se liga o movimento (`?1002`/`?1003`), que enche a entrada de eventos.
- **Seleção de texto:** continua a pedir a tecla Option com o rato ligado (já documentado acima).

**Partes (a medir na primeira fatia):** (a) um *parser* puro das sequências SGR (`ESC [ < b ; x ; y M|m`; roda = botões 64 e 65), com testes sem terminal; (b) como a app as recebe sem o Ink as descartar (por ver: não sei hoje se se interceta o `stdin` antes do Ink ou de outra forma; decide-se com um teste); (c) regiões clicáveis por ecrã (posição e tamanho de cada linha, a medir no desenho, a 60×20, 80×24 e 120×30); (d) ligar às ações do teclado, sem caminho novo para o que tem efeito real.
**Por ver:** o Terminal.app, o iTerm2 e o JetBrains a enviarem as sequências como se espera (gate do dono, no Mac).
**Feito (R311, U12a):** a parte (a). `cli/src/rato.js` (puro, sem terminal): `lerEventoDeRato` lê uma sequência SGR (carregar, largar, roda, movimento, shift/alt/ctrl; `null` para o que não for válido) e `extrairEventosDeRato` tira os eventos de um bloco da entrada, devolve o resto e a sequência cortada no fim (`pendente`). O Esc sozinho é uma tecla e nunca se engole; o que parece rato e é inválido nunca chega à app como teclas. As sequências que ligam e desligam o modo vivem lá (`ATIVAR_RATO`, `DESATIVAR_RATO`). Testes: `cli/test/u12a-rato-parser.test.js`. **Ainda não ligado à app** (U12b).
**Feito (R312, U12b):** a parte (b). O Ink 8.0.0 descarta as sequências de rato completas antes do `useInput`; `cli/src/fonte-do-rato.js` toma o `stdin.read`, tira-as de cada bloco (com o leitor da U12a, guardando a metade cortada) e entrega os eventos a quem ouve; a `App` ouve em `rato.ouvir` só com o modo ligado (nunca nos ecrãs de texto, D193) e dá cada evento a `aoRato`. Testes: `cli/test/u12b-rato-chega-a-app.test.js`. **Ainda sem efeito:** as regiões clicáveis são a U12c e a ligação às ações a U12d.
**Feito (R313, U12c-1):** a base da parte (c). `cli/src/regioes.js`: `regiaoEm` (que região cobre o ponto do rato; colunas e linhas a partir de 1) e `posicaoAbsoluta` (a posição de um nó do Ink no ecrã; o Ink só dá a relativa ao pai). Testes: `cli/test/u12c1-regioes.test.js`. **Ainda sem ecrãs a declarar regiões** (U12c-2 em diante).
**Feito (R314, U12c-2):** as regiões das teclas do rodapé do Estado. `teclasDoRodape` (`cli/src/app.js`, o que o rodapé desenha) e `regioesDoRodape` (`cli/src/regioes.js`): só as teclas que abrem um ecrã (`?`, `d`, `:`, `e`, `i`, `t`, `a`, `c`) são clicáveis; `q` e `↑↓` nunca. Testes: `cli/test/u12c2-regioes-do-rodape.test.js`. **Ainda não ligado:** a `App` não mede o rodapé nem usa as regiões (U12c-3, U12d).
**Feito (R319, U12d-1):** os cliques no Estado. `cli/src/clique.js` (`acaoDoClique`, puro) diz o que um clique quer; na `App` a tecla e o clique passam pelo mesmo `aplicar`, e o clique pede primeiro ao `acaoDaTecla`, por isso recusa o que a tecla recusa (`t`, `e`, `i` perto da hora H, sem o que as abre). Só o botão esquerdo carregado, sem Shift, Alt nem Ctrl, só com o Estado à vista; só as teclas do rodapé que abrem um ecrã (`ACOES_DO_CLIQUE`: `abrir-*` e `alternar-*`) e as linhas dos alvos, que só escolhem (como ↑↓) e nunca abrem os detalhes (D305, aceite na R320). Testes: `cli/test/u12d1-cliques-no-estado.test.js`. **Ainda sem rato:** Configurações, Detalhes, Turmas e a roda (U12d-2 em diante, D306); a ajuda `?` ainda não diz que há rato. Por ver no Terminal.app, iTerm2 e JetBrains (gate do dono).
**Feito (R320, U12d-2):** as Configurações. O clique numa linha (`linha:N`) move o cursor e tira o aviso «só para ver», como ↑↓; nunca abre nada (D305, aceite): o Enter abre. Testes: `cli/test/u12d2-cliques-nas-configuracoes.test.js`. **Ainda sem rato:** Detalhes, Turmas e a roda (U12d-3 a U12d-5, D306 aceite).
**Feito (R321, U12d-3):** os Detalhes. O clique numa linha de alvo escolhe-o como ↑↓ (índice real); nunca abre. Testes: `cli/test/u12d3-cliques-nos-detalhes.test.js`. **Ainda sem rato:** Turmas e a roda (U12d-4, U12d-5).
**Feito (R322, U12d-4):** as Turmas. O clique numa turma do grupo aberto (`turma:N`, índice real) move o cursor como ↑↓; nunca marca, avança nem grava (o Espaço marca, o Enter avança, o `g` grava); com a pergunta de saída aberta não faz nada. Testes: `cli/test/u12d4-cliques-nas-turmas.test.js`. **Feito (R323, U12d-5):** a roda e a ajuda. `acaoDaRoda` (`clique.js`): a roda percorre a lista como ↑↓ no Estado, nos Detalhes, nas Configurações e nas Turmas, em qualquer sítio do ecrã; sem modificadores; esquerda e direita nada; sem dar a volta; nunca marca, abre nem grava; sem efeito com a pergunta de saída aberta e noutros ecrãs. A ajuda ganha a linha «Rato» só com o rato ligado. Testes: `cli/test/u12d5-roda-e-ajuda.test.js`. **A U12d está feita.** Por ver, num terminal a sério (Terminal.app, iTerm2, JetBrains), os cliques e a roda (gate do dono).
**Feito (R324, U15a, D308):** as Configurações têm cinco linhas: Credenciais, Modo, Hora H, **Turmas** e Automação. O Enter na Turmas abre a escolha de turmas de hoje e o Esc volta às Configurações; perto da hora H (D160) e sem leitor a linha diz porquê e não abre. A tecla `t` do Estado mantém-se até à U15b. Testes: `cli/test/u15a-turmas-nas-configuracoes.test.js`. **Desde a R549 (D478) são seis:** a última, **Vagas**, diz o que o agendador faz depois da hora H às UCs por inscrever (só avisar, inscrever-me ou nada); «inscrever-me» pede o «sim» escrito. Testes: `cli/test/r549-vagas-nas-configuracoes.test.js`.

**Feito (R325, U15b, D308):** as teclas `t` e `a` saem do Estado: do rodapé (largo e compacto), da ajuda `?`, do rodapé da ajuda e dos Detalhes, do mapa de ecrãs e das regiões clicáveis; a tecla já não abre nada e `abrir-turmas` e `abrir-automacao` saem do clique. Turmas e Automação abrem-se pelas Configurações (Enter na linha) e o Esc volta lá. Perto da hora H o rodapé já só nomeia a `e` (e a `i`). O quadro do mapa diz «Enter na linha … das Configurações». **Decidido (D311, aceite na R326):** a D308 dizia que ficam também na paleta `:`, mas a D103 diz que a paleta nunca executa; não ficam na paleta, só nas Configurações. Testes: `cli/test/u15b-teclas-t-e-a-saem.test.js`.

### Ordem (D269)

U13 (a cor do iA) é a mais curta e não depende de nada; depois o iA nível 2 (D266); depois a U11 (navegação, com auditoria primeiro); depois a U12 (rato); **a C6.3 (o site) fica depois**, como o dono pediu. As numerações U11 a U13 e as decisões D265 a D269 estão no ROADMAP.
