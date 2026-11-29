# Aspeto da CLI guiada (C3.8)

Estado: fechado na ronda 100 (D90 a D94 aceites; D95 aceite na ronda 102) e revisto na ronda 101 (D96). Direção visual revista na ronda 119 (D118, D119, D122, D123; ver a secção «Direção visual revista»). É a referência da 1.ª fatia da C3.8 (D88). Se o aspeto real num terminal não bater com isto, muda-se este documento primeiro e o código depois. Não há código nesta ronda.

## Direção visual revista (R119: D118, D119, D122, D123)

**Estado:** aceite pelo dono na ronda 119, **ainda não implementada**. O código segue as secções abaixo até as rondas da D120 (R120 a R124, por confirmar). Onde houver diferença, esta secção é o alvo e as outras são o que o código faz hoje; cada ronda que implementa uma parte atualiza a secção correspondente.

**Porquê:** o dono viu a CLI no Mac e achou o aspeto fraco. Medido: o Terminal do macOS anuncia `COLORTERM=truecolor` e o terminal do JetBrains não (`COLORTERM` vazio, `TERMINAL_EMULATOR=JetBrains-JediTerm`); sem `COLORTERM` o Ink arredonda as cores para 256 (ou 16), sem controlo nosso, por isso os dois terminais mostram tons diferentes. A CLI entra no ecrã alternativo; o scroll com a CLI aberta no JetBrains não está explicado (hipótese: esse terminal não o isola, D124).

**Tom.** Sóbria, profissional e amigável, como o Claude Code: o fundo e a cor de texto são os do terminal (sem fundo pintado), quase tudo em texto normal ou apagado, e a cor só entra com um papel. Português de Portugal, tratamento por «tu», frases curtas. Nome na interface: **InforEstudante Bot**. Marca: `✦`. Sem mascote, sem tema espacial, sem faíscas nem outros ornamentos (rejeitados na D123).

**Paleta, sete papéis.** O texto normal é a cor por omissão do terminal.

| Papel | Para quê | Escuro | Claro |
| --- | --- | --- | --- |
| Identidade | marca, título dos painéis, painel em foco, passo atual, rotação | `#B9B4F2` | `#6B5FC7` |
| Destaque | números e teclas de atalho | `#F2B49C` | `#B4583F` |
| Dados | horas, códigos de turma, prazos, nomes de ficheiros | `#9CC5EE` | `#2F6BB0` |
| Sucesso | confirmado `✔`, barra de progresso | `#A9D8A0` | `#3F7F45` |
| Aviso | simulação, incerto `▲` | `#EBCB86` | `#92650A` |
| Erro | falhas, gravação real | `#EE9CA0` | `#B0414B` |
| Secundário | linhas, rótulos | `#8F8D95` | `#8A857C` |

Estes são os valores de 24 bits. Para 256 e 16 cores escolhe-se à mão um tom por papel (a definir na R120); com `NO_COLOR` não há cor e o estado vê-se só pelos símbolos. Em terminal claro usam-se os tons mais fundos, porque os pastéis perdem contraste em fundo branco: a deteção do tema só vale quando o terminal responde, senão escuro, e `--tema claro|escuro` força a escolha. Sem cor por UC (D125, por confirmar).

**Painéis com linhas.** Linha fina, cantos redondos (`╭─╮│╰╯`) e o título dentro da linha de cima, com o contador a destaque (por exemplo «Inscrições · 5/5»). A borda diz o estado: cinzenta por omissão, lilás no painel em foco, rosa no que pede ação ou é erro, amarela no aviso. Avisos curtos usam só uma barra à esquerda (`▎`). Cabeçalho: marca, nome e versão à esquerda; à direita o modo, o ponto `●` e a hora; por baixo uma linha `━━━━` lilás seguida de `─` cinzenta. No painel de estado, lado a lado: «Inscrições» (barra de progresso, uma linha por UC com o código da turma a azul) à esquerda; «Agora» (a rodar, próxima ronda, modo) e «Controlo» (T-60, T-10, T-2) à direita; «Registo» (hora a azul) em toda a largura; teclas no fim (tecla a destaque, rótulo apagado). Os limites de tamanho atuais mantêm-se (a revisão é na R122).

**Modo e risco.** `simulação` com ponto amarelo; `gravação real` com ponto rosa. Em gravação real, em estados incertos e em erros não há decoração: texto sóbrio e o que fazer (por exemplo, «Não voltes a gravar. Abre a lista no site e vê a coluna «Turmas».»).

**Símbolos.** `✔ ✖ ▲ ○ ◉ ❯` mantêm-se. A barra passa a `━` (cheia, na cor do estado; parte-se em verde e amarelo quando há uma incerta) e `╌` (vazia). A rotação é um arco, `◜◝◞◟`, e o texto de «a trabalhar» tem um brilho que o atravessa. Deixam de se usar o spinner de pontos (`⠋⠙…`) e a barra `█░`.

**Movimento.** Só numa linha (o arco e o brilho); sem campo de estrelas nem mascote. Mantém-se o limite de 10 atualizações por segundo, 1 por segundo no dia D, e nenhum movimento fora de um terminal interativo ou com `--no-motion`.

**Terminais.** Híbrido (D122): o onboarding corre em fluxo, no terminal normal; o painel de estado ocupa o ecrã. No JetBrains o painel pode correr também em fluxo (D124, por confirmar).

**Onboarding (R123, D121 por confirmar).** Boas-vindas e quatro passos, «Conta · Turmas · Ensaio · Pronto», com «Passo n de 4» e uma caixa por passo; só no primeiro arranque (sem `.env` completo ou sem proposta) e salta-se com uma tecla. Junta num só fio o que já existe (credenciais, escolha de turmas, ensaio); não acrescenta ações novas no site real.

**Como se verifica.** Testes de componentes como abaixo, mais: a paleta por profundidade de cor (24 bits, 256, 16 e `NO_COLOR`), o fundo do terminal intacto, e o painel por tamanho. As cores, os símbolos e a fonte (que é do terminal, não nossa) só se confirmam no G-10, no Mac (Terminal e JetBrains), num Windows e num Linux.

## Princípios

1. **Convidativa e completa.** Ecrãs bem preenchidos, com toda a informação útil, barras de progresso e estados, e mesmo assim arrumados: um título por painel, uma hierarquia clara, o essencial em destaque.
2. **Dois públicos.** Quem usa pela primeira vez é guiado, passo a passo, sem jargão; quem sabe tem atalhos, detalhes técnicos e comandos (D95).
3. **Nunca necessária.** A CLI é uma camada fina por cima do núcleo (princípio 7). Tudo o que faz tem um comando equivalente que corre sem interface, e no dia D o bot corre na mesma sem ela.
4. **Honesta.** Mostra sempre o modo (D90) e nunca esconde uma incerteza: «incerto» é amarelo e manda confirmar à mão.

## Estrutura de cada ecrã

- **Cabeçalho:** nome, versão, modo (D90), contexto do ecrã (por exemplo «Assistente · passo 2 de 5»), hora e desvio do relógio do servidor quando for relevante.
- **Corpo:** painéis com borda arredondada e um título; no máximo duas colunas.
- **Ajuda:** no modo guiado, um painel «Porquê isto?» com uma ou duas frases.
- **Barra de estado:** as teclas do ecrã e `? ajuda · d detalhes · : comandos`.
- **Tamanhos:** a partir de 100 colunas, duas colunas; entre 70 e 99, uma coluna; abaixo de 70 ou 20 linhas, modo compacto (sem painel de ajuda, mensagem a pedir mais espaço se nem assim couber). Redesenha ao redimensionar.

## Modo (D90)

> Revisto na R119 (ver «Direção visual revista»): o código ainda segue este texto até à R120.

Em todos os ecrãs, no cabeçalho: **SIMULAÇÃO** em fundo amarelo, ou **GRAVAÇÃO REAL** em fundo vermelho. O vermelho só existe aqui e nos erros. O texto da etiqueta é sempre o fundo do tema (escuro sobre amarelo ou vermelho).

## Terminal (D96)

> Revisto na R119 (ver «Direção visual revista»): o código ainda segue este texto até à R120.

Pressupõe-se um terminal atual, com 24 bits de cor e UTF-8 (Windows Terminal, iTerm2, o Terminal do macOS atual, GNOME Terminal, Kitty, WezTerm, VS Code). Não há recuo para 256 ou 16 cores nem alternativa em ASCII: o que não for assim não é suportado, e o G-10 mostra-o se acontecer.

- **Ecrã alternativo** (`alternateScreen` do Ink): a CLI ocupa o terminal inteiro e pinta o fundo todo; ao sair, o terminal volta ao que era. Lá dentro não há histórico de rolagem, por isso o registo ao vivo vive no ficheiro de registo e, ao sair, a CLI escreve no ecrã normal um resumo (estado por UC, hora e caminho do registo).
- **Limpeza segura:** ao sair, seja por Ctrl+C, SIGTERM ou erro, o terminal fica restaurado (cursor, modos e ecrã normal), com os sinais da S3.
- **Sem terminal interativo** (launchd, redirecionamento, CI): a interface não arranca; há texto simples e o registo, como hoje (princípio 7). Não é compatibilidade com terminais antigos, é o caminho do dia D.

## Cores (D91, D94, D96)

> Revisto na R119 (ver «Direção visual revista»): o código ainda segue este texto até à R120.

Cores fixas em 24 bits sobre um fundo próprio, pintado em todo o ecrã, para o aspeto ser igual em qualquer máquina e não depender do tema do terminal de quem usa. Um só tema (o claro saiu do âmbito: com fundo próprio não há problema de legibilidade; volta se o dono o pedir).

| Papel | Cor |
| --- | --- |
| Fundo | `#16181D` |
| Barra de estado | `#22262E` |
| Identidade (nome, perguntas, seleção, bordas ativas) | `#5DCAA5` |
| Texto | `#D7DAE0` |
| Texto atenuado | `#8B929C` |
| Borda | `#3A3F4B` |
| Sucesso | `#97C459` |
| Aviso e incerto | `#EFAB27` |
| Erro e gravação real | `#F09595` |
| Informação (ajuda, gráficos) | `#85B7EB` |

Verde, amarelo e vermelho só significam estado; a identidade é sempre a cor do passo atual.

## Símbolos (D92, D96)

> Revisto na R119 (ver «Direção visual revista»): o código ainda segue este texto até à R120.

Só Unicode: feito `✔`, falhou `✖`, incerto `▲`, por fazer `○`, escolhido `◉`, cursor `❯`, a trabalhar `⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏`, barra `█` e `░`, gráfico de linha `▁▂▃▄▅▆▇█`.

## Peças comuns

Barra de progresso (com número ao lado), lista de estados, lista de escolha, campo de texto, campo escondido (palavra-passe, sem eco), tabela simples, painel com título, etiqueta de modo, caixa de aviso, relógio de contagem decrescente, gráfico de linha pequeno (latência) e registo ao vivo (as últimas linhas do registo em ficheiro).

## Ecrãs

1. **Arranque e credenciais** (utilizador, palavra-passe escondida, onde fica guardada).
2. **Escolher turmas**, uma UC de cada vez, com vagas, sobreposições e a ordem das opções.
3. **Ensaio** em simulação: etapas com estado, tempos e o resultado.
4. **Automação:** o que vai mudar no computador e um «sim» (só nos sistemas com guarda provada).
5. **Dia D:** contagem e go/no-go em destaque; o computador; as inscrições com barra por UC; pedidos e latência; registo ao vivo. Completo, mas hierárquico (D93): só o indicador de progresso se move, e a mesma informação vai sempre para o registo em ficheiro.
6. **Estado e relatório:** o que a D76 passou para aqui (estado por UC, linha do tempo, latências).
7. **Ajuda** (`?`).

## Para quem sabe (D95)

Modo guiado por omissão: explicações curtas por passo e o painel «Porquê isto?». Em qualquer ecrã: `?` ajuda, `d` painel de detalhes técnicos (pedidos, códigos, registo), `:` paleta de comandos com pesquisa (corre qualquer ação sem passar pelos menus) e `--compact` para tirar a ajuda. Cada ação tem o seu comando sem interface (`npm run …`, `--json` onde fizer sentido). Nada existe só na CLI.

## Texto

Português de Portugal, frases curtas, verbos de ação. Um erro diz o que aconteceu e o que fazer, sem códigos crus (esses vão para `d`). Sem pontuação final em títulos e etiquetas.

## Movimento

> Revisto na R119 (ver «Direção visual revista»): o código ainda segue este texto até à R120.

Um indicador de progresso e a contagem. Nada pisca. Atualização ao vivo no máximo 10 vezes por segundo, e 1 por segundo no dia D. Sem movimento fora de um terminal interativo ou com `--no-motion`.

## Como se verifica

Testes de componentes com `ink-testing-library`, vistos falhar primeiro: o quadro (sem cor) por tamanho de terminal (60×20, 80×24, 120×30), o fundo a ocupar o terminal inteiro, e o arranque e a saída do ecrã alternativo (o terminal fica restaurado também com Ctrl+C e com um erro). O aspeto real, as cores e o teclado verificam-se no G-10, com capturas de ecrã do dono num Mac e num Windows.
