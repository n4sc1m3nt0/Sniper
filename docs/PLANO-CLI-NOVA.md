# Plano de design da CLI nova

> **Nota (R144, D157): mudança de direção.** O mockup HTML antigo deixa de ser a referência e a **regra de ouro «o mockup manda» deixa de valer**. O modelo da CLI passa a ser a linguagem tática, feita em React Ink de raiz (`docs/modelo/LEIA-ME.md`). Este plano fica como **histórico** do que se decidiu e construiu entre a R131 e a R143 (tema, fundos, cabeçalho, galeria); as suas tabelas de cores, fundos e «Desvios do mockup» já não são alvo e serão revistas contra o modelo novo (D158). O que não muda: as «Regras que não mudam» (camada fina por cima do núcleo, honesta antes de bonita, uma ronda uma tarefa, texto em português de Portugal, a CLI só mostra e só mostra comandos).

Escrito na ronda 131 e revisto na R132 (D142), depois de o dono aceitar as sugestões das D132 a D141 e de pedir que a CLI seja **o mais igual possível ao mockup**. Referência visual: `docs/mockup/ASPETO-DA-CLI.html` (o confronto com o núcleo está em `docs/mockup/LEIA-ME.md`). Este plano diz o que se constrói, por que ordem e com que regras; o `docs/DESIGN-CLI.md` continua a descrever o que o código faz hoje e muda ronda a ronda, à medida que cada parte entra.

## Regra de ouro (revogada na R144, D157)

~~**O mockup manda.**~~ Já não vale: manda o modelo novo (`docs/modelo/LEIA-ME.md`). O texto de antes, para o histórico: **O mockup manda.** A CLI copia-o em tudo o que se pode desenhar num terminal. Só há desvio quando o núcleo não produz o que o mockup mostra; cada desvio está na tabela «Desvios do mockup» abaixo, com a razão do núcleo, e qualquer desvio novo só entra lá. Onde a diferença é só de desenho (cores, fundos, teclas, cabeçalho), a CLI segue o mockup e não o `DESIGN-CLI.md` de antes.

## Regras que não mudam

- A CLI é uma camada fina por cima do núcleo: lê `estado.json`, o registo e (a partir da D134) o ficheiro de estado do agendador; nunca lê o `config.json`, `auth.json` nem o `.env` além do que o fluxo de credenciais já escreve (regra 2).
- Honesta antes de bonita (princípio 4): nunca mostrar como feito, verde ou «ao vivo» o que o núcleo não confirmou.
- Uma ronda, uma tarefa; testes primeiro e vistos falhar; em ronda de núcleo, só o que a tarefa pede.
- Texto em português de Portugal, sem jargão; o que se mostra tem uma fonte nomeada no código.
- A CLI só mostra e só mostra comandos (D103): nenhum botão grava, arranca ou pára o bot.

## Fidelidade ao mockup

### Cores (todas as do mockup, do ficheiro)

| Papel | Escuro | Claro | Origem |
| --- | --- | --- | --- |
| Identidade (`--i`) | `#B9B4F2` | `#5B4FB8` | em `tema.js` (R136) |
| Destaque (`--d`) | `#F2B49C` | `#A34B33` | em `tema.js` (R136) |
| Dados (`--k`) | `#9CC5EE` | `#245C9C` | em `tema.js` (R136) |
| Sucesso (`--s`) | `#A9D8A0` | `#2F6F36` | em `tema.js` (R136) |
| Aviso (`--a`) | `#EBCB86` | `#7D5508` | em `tema.js` (R136) |
| Erro (`--e`) | `#EE9CA0` | `#A3343F` | em `tema.js` (R136) |
| Secundário (`--m`) | `#8F8D95` | `#6E695F` | em `tema.js` (R136) |
| Linhas e bordas (`--ln`) | `#3A3943` | `#CFCABF` | em `tema.js` (R136) |
| Linha selecionada, pílula (`--sel`) | `#25242E` | `#EFEBE0` | em `tema.js` (R136) |
| Bloco da consola (`--cb`) | `#101015` | `#F1EEE5` | em `tema.js` (R136) |
| Faixa de sucesso (`--vb`) | `#1D2A20` | `#E6F1DF` (proposto, D147) | em `tema.js` (R136) |
| Faixa de aviso (`--wb`) | `#2D2819` | `#F6EBCF` | em `tema.js` (R136) |
| Faixa de erro (`--rb`) | `#2F1F22` | `#FAE7E7` (proposto, D147) | em `tema.js` (R136) |
| Faixa de informação (`--ib`) | `#1B2633` | `#E3EDF8` (proposto, D147) | em `tema.js` (R136) |
| Texto (`--tx`) | `#E6E4EE` | `#2B2A33` | **os do terminal** |
| Fundo da caixa (`--bg`), painel do «chrome» (`--panel`) | `#16161C`, `#1D1D25` | `#FBF9F4`, `#F3F0E7` | **os do terminal**; o «chrome» (os três pontos e o título) é só do mockup |

O mockup só mostra um ecrã claro e esse não usa `--vb`, `--rb` nem `--ib`: a R134 (ronda 136) propõe esses três tons claros na mesma família (fundos claros, texto escuro por cima) e mostra-os ao dono antes de os fixar (D147). O fundo geral e a cor do texto são os do terminal, porque o mockup os assume do terminal e uma CLI que repintasse o ecrã inteiro tiraria ao dono o tema do seu terminal; todos os outros fundos são pintados (D142).

### Peças (tal como estão no mockup, traduzidas para células de terminal)

| Peça no mockup | Na CLI |
| --- | --- |
| Cabeçalho: `✦`, **Sniper** (negrito, degradé `#C4B5FD` → `#8CC8F0`; antes «InforEstudante» + «Bot» em destaque, ver D146), versão (secundário); à direita o modo com `●` e a hora (dados); sem o contexto do ecrã | igual; degradé letra a letra só a 24 bits (lilás liso nas outras profundidades) |
| Linha por baixo do cabeçalho, com um troço mais grosso de 72 px (cerca de 9 colunas) com o degradé | linha `─` nas bordas; o troço de 9 colunas em `━` com o degradé (24 bits) ou lilás |
| Faixa de veredicto: barra de 3 px na cor do estado, fundo do estado, cantos direitos arredondados; texto à esquerda, contagem à direita | `▍` (3/8 de célula, os 3 px do mockup) na cor do estado, título a negrito na cor do estado, contagem em secundário, com o fundo `--vb`, `--wb`, `--rb` ou `--ib` na linha inteira |
| Painéis: borda fina, cantos arredondados, título sobre a borda à esquerda (identidade; verde se feito) | borda arredondada do Ink com o título sobre a borda |
| Duas colunas de painéis (cerca de 1,15 para 1) | igual, em colunas de células; abaixo de 70 colunas ou 20 linhas, o modo compacto de hoje |
| Linha de UC: nome, pontos de guia a tracejado, fase à direita (25 colunas, secundário) | igual, com `·` ou `┄` como guia |
| Barra de progresso de 6 px; no primeiro arranque, quatro segmentos | `▄` ou `━` na cor do estado sobre `--ln`; quatro segmentos com intervalo |
| Passos: `● Conta ──── ○ Turmas ──── ○ Ensaio ──── ○ Pronto`, com `✔` nos feitos | igual |
| Pílula (fundo `--sel`, texto dados) | igual |
| Linha selecionada (fundo `--sel`, cantos arredondados) com `›` | fundo `--sel` na linha inteira |
| Bloco da consola: fundo `--cb`, borda, título à esquerda («Consola · raw»), selo à direita (verde), linhas mais pequenas, nível em 5 colunas, cursor de bloco (identidade) | igual, com as linhas cortadas à largura **depois de mascaradas** (D136) |
| Rodapé de teclas: linha por cima, teclas a destaque, texto secundário | igual |
| Tipo de letra JetBrains Mono (400, 500, 700) | a do terminal do dono; recomenda-se JetBrains Mono no `LEIA-ME.md` do repo; negrito e normal, sem o 500 |

O que um terminal não faz (altura de linha, raio dos cantos em pixéis, espaçamentos em pixéis) traduz-se em células e não conta como desvio.

### Desvios do mockup (os únicos)

| Onde | O mockup mostra | A CLI mostra | Razão do núcleo | Decisão |
| --- | --- | --- | --- | --- |
| Estado «tudo feito», em simulação | «5 de 5 confirmadas», ✔ verde | «5 de 5 simuladas · nada gravado»; o verde de «confirmada» só em gravação real | uma UC simulada nunca é inscrição (`src/posmortem.js`) | D132 |
| Depois da última UC | «A ver se algo mudou…», «Próxima ronda 28 s», «Processo único» | estado «terminou», sem «Agora» nem «Próxima ronda»; «Processo: parado» (ecrã novo, desenhado na 2.ª versão do mockup) | `inscrever.js` termina sem pendentes; pausa de 1,5 s entre rondas | D133 |
| Painel de verificações | Sessão, Relógio, Latência, Notificações, Processo, Página | seis linhas: Computador, Rede e relógio, Sessão, Horários, Página, Monitor e avisos; latência ao lado | são as do go/no-go (`pontosControlo.js`, `hostGuard.js`) | D135 |
| Registo e consola | níveis, linhas `REQ`, «PONTO T-120», «Ronda concluída», «Lista lida» | níveis deduzidos das mensagens, linhas traduzidas, tudo mascarado; sem `REQ`, T-120 nem eventos que nenhuma linha produz, salvo se o ficheiro da D134 os trouxer | o registo é «data ISO + mensagem» | D136 |
| Incertas e gravações | «N tentativas»; «o bot não volta a gravar sozinho» | «gravações sem confirmação: N»; o texto descreve o `reconciliarIncerta` (lê a lista; se a turma lá está, confirma; se não, tenta outra vez; se só em parte, pára e pede para ver à mão) | não há contador de tentativas; o bot volta a gravar | D137 |
| Passo «Pronto» | «O bot fica a vigiar…» | diz se falta arrancar o agendador | a CLI não o arranca | D137 |
| Turmas, até à R142 | dia e hora por turma | só o código e «UC 4 de 5 · TP» | o horário não está na proposta | D139 |

O que **não** é desvio: o mockup segue em tudo o resto, mesmo onde o `DESIGN-CLI.md` ou o código de hoje dizem outra coisa. Em concreto, a CLI nova copia: o cabeçalho sem contexto, `Esc salta` no primeiro arranque (se a D121 tinha razão para o `s`, vê-se na R136, antes de mudar), a tecla `l` da consola inteira, os fundos e o degradé. Quem se corrige é o mockup, na 2.ª versão, só onde o núcleo o obriga: o exemplo `: est` (a pesquisa é por texto), a pasta `logs/` (não existe), «o portátil está na bateria» (o núcleo diz «liga o computador à corrente») e «3 de 3 passos» com quatro no cabeçalho.

## Decisões que o plano aplica

| Decisão | O que fica assente |
| --- | --- |
| D132 | Em simulação diz-se «simuladas · nada gravado», nunca «confirmadas». O «tudo feito» ganha variante em gravação real. |
| D133 | Há um estado «terminou». |
| D134 | O `agendar.js` escreve um ficheiro de estado do agendador (atómico, sem segredos); a CLI só o lê. Ronda de núcleo, antes dos painéis ao vivo. |
| D135 | O painel de verificações mostra as reais, em seis linhas; a latência é métrica ao lado. |
| D136 | A CLI deduz o nível, traduz e **mascara antes de desenhar**. |
| D137 | Sem «tentativas»; a incerta descreve o que o núcleo faz; o «pronto» diz se falta arrancar o agendador. |
| D138 | A CLI guarda o resumo do ensaio em `outputs/`; «Ensaio» conta como feito só com zero falhas; o texto das boas-vindas deixa de dizer «mock». |
| D139 | O horário por turma vem dos feeds já capturados para a proposta, em ronda própria. |
| D140 | Tons claros do mockup; degradé do nome só a 24 bits. |
| D141 | Mockup corrigido entregue como 2.ª versão, só onde o núcleo o obriga (ver acima). |
| D142 | Fundos de realce pintados, como no mockup; fallback em 256 e 16 cores e sem fundos sem cor; verificação no Terminal do Mac na R135 (JetBrains retirado na R142, D154). Revoga o «sem fundo pintado» da D122. |

## Ordem das rondas

Cada linha é uma ronda. As de **núcleo** não mexem na CLI e vice-versa.

| Ronda | Tipo | Tarefa | Depende de |
| --- | --- | --- | --- |
| R132 | docs | Este plano revisto contra o mockup e a D142 (feito). | – |
| R133 | docs | Mockup 2.ª versão (D141) com o ecrã «terminou» (D133), a variante em gravação real (D132), as verificações reais (D135) e os textos da D137; a 1.ª fica intacta. (Feito: `docs/mockup/ASPETO-DA-CLI-v2.html`.) | R132 |
| R133b | docs | D136 no mockup 2.ª versão: só linhas que o núcleo escreve, com as frases dele. (Feito; o Chicla numerou-a 134, por isso a R134 do plano é a ronda 135.) | R133 |
| R134 | CLI | Tema: a tabela de cores acima, escuro e claro, com os fundos de realce, os tons de 256 e 16 cores escolhidos à mão e os três tons claros que faltam propostos ao dono. O teste do mockup passa a comparar **todos** os tons com `tema.js` e deixa de afirmar que o claro difere. (Feito na ronda 136, com a D146: o nome novo no mockup 2.ª versão; a 1.ª fica intacta, pinada por hash.) | R133 |
| R135 | CLI | Esqueleto novo com tudo o que está na tabela de peças: cabeçalho, linha com o troço em degradé, faixa de veredicto, painéis, linha selecionada, rodapé. Um ecrã com fundos para o dono ver no Terminal do Mac antes de seguir (o JetBrains foi retirado na R142, D154). (D148: em duas rondas. 1.ª parte feita na ronda 137: cabeçalho com degradé, linha com o troço de 9 colunas, rodapé com linha por cima e teclas a destaque; 2.ª parte feita na ronda 138: faixa de veredicto, linha selecionada e o ecrã `npm run cli -- --fundos`, ainda por ver pelo dono (G-10, D150); as listas e ecrãs de hoje ainda não usam a linha selecionada nova, entra ronda a ronda.) | R134 |
| R136 | CLI | Primeiro arranque nos quatro passos (passos, barra segmentada, `Esc salta`), com o resumo do ensaio guardado (D138) e o texto das boas-vindas corrigido. | R135 |
| R137 | CLI | Ecrã de estado com o que o núcleo já dá: estados por UC honestos (D132), «terminou» (D133), textos da incerta (D137). Sem painéis ao vivo. | R135 |
| R138 | CLI | Detalhes, ajuda, paleta, consola inteira (tecla `l`) **com máscara** (D136). | R137 |
| R139 | núcleo | Ficheiro de estado do agendador (D134): alvo, ponto atual, verificações reais agrupadas (D135), desvio do relógio, latência, próxima ronda. Testes, escrita atómica, sem segredos. | – |
| R140 | núcleo | Horário por turma na proposta (D139). | – |
| R141 | CLI | Painéis ao vivo: Abertura e contagem, Verificações, Agora, Controlo, Registo traduzido. | R137, R139 |
| R142 | CLI | Horário por turma no ecrã das turmas e passo «UC 4 de 5 · TP». | R136, R140 |

As rondas de núcleo (R139 e R140) não dependem das de CLI e podem correr em qualquer altura, desde que antes das que dependem delas (R141 e R142); a última coluna manda.

## O que cada parte tem de provar

- **Tema (R134):** os papéis a 24, 256 e 16 cores e sem cor; o claro sem papel abaixo do contraste mínimo já medido na R120, também para o texto por cima de cada fundo de realce; o teste do mockup compara todos os tons com `tema.js`.
- **Esqueleto (R135):** a mesma disposição do mockup a 95 colunas; o modo compacto abaixo de 70; sem cor, os fundos desaparecem e a faixa de veredicto continua legível só com `▎` e texto.
- **Primeiro arranque (R136):** o resumo do ensaio só é escrito depois de o ensaio acabar e nunca contém credenciais; passo 3 só ✔ com zero falhas; o fluxo de credenciais continua a escrever só `.env`.
- **Estado (R137):** uma UC simulada nunca aparece verde nem como «confirmada»; com tudo feito e o agendador parado aparece «terminou»; os textos da D137 batem com o que o `reconciliarIncerta` faz (teste com os três desfechos: a lista mostra a turma, não mostra nada, mostra só parte).
- **Consola (R138):** um teste com caminhos, ids e o tópico do ntfy em linhas do registo prova que nada disso chega ao desenho.
- **Ficheiro de estado (R139):** nunca um ficheiro meio escrito; nenhum segredo; um agendador parado não deixa estado a fingir que corre.
- **Painéis ao vivo (R141):** cada número tem origem no ficheiro da D134; ficheiro em falta ou velho mostra «sem dados», não zeros.

## O que fica de fora

Vagas e sobreposições de turmas (D113), o dashboard HTML (D6, superada), e qualquer botão que grave, arranque ou pare o bot.
