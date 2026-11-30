# Plano de design da CLI nova

Escrito na ronda 131, depois de o dono aceitar as sugestões das D132 a D141. Referência visual: `docs/mockup/ASPETO-DA-CLI.html` (o confronto com o núcleo está em `docs/mockup/LEIA-ME.md`). Este plano diz **o que se constrói, por que ordem e com que regras**; o `docs/DESIGN-CLI.md` continua a descrever o que o código faz hoje e muda ronda a ronda, à medida que cada parte entra.

## Regras que não mudam

- A CLI é uma camada fina por cima do núcleo: lê `estado.json`, o registo e (a partir da D134) o ficheiro de estado do agendador; nunca lê o `config.json`, `auth.json` nem o `.env` além do que o fluxo de credenciais já escreve (regra 2).
- Honesta antes de bonita (princípio 4): nunca mostrar como feito, verde ou «ao vivo» o que o núcleo não confirmou.
- Uma ronda, uma tarefa; testes primeiro e vistos falhar; em ronda de núcleo, só o que a tarefa pede.
- Texto em português de Portugal, sem jargão; o que se mostra tem de ter uma fonte nomeada no código.

## Decisões que o plano aplica

| Decisão | O que fica assente |
| --- | --- |
| D132 | Em simulação diz-se «simuladas · nada gravado», nunca «confirmadas». O «tudo feito» ganha variante em gravação real. |
| D133 | Há um estado «terminou» (sem «Agora» nem «Próxima ronda»; «Processo: parado»). |
| D134 | O `agendar.js` escreve um ficheiro de estado do agendador (atómico, sem segredos); a CLI só o lê. Ronda de núcleo, antes dos painéis ao vivo. |
| D135 | O painel de verificações mostra as reais, em seis linhas: Computador, Rede e relógio, Sessão, Horários, Página, Monitor e avisos. A latência é métrica ao lado. |
| D136 | A CLI deduz o nível das linhas do registo, traduz as importantes e **mascara antes de desenhar**. `REQ`, «Ronda concluída» e «PONTO T-120» saem do mockup (ou entram só se o ficheiro da D134 os trouxer). |
| D137 | Sem «tentativas». A incerta descreve o que o `reconciliarIncerta` faz. O «pronto» diz se falta arrancar o agendador. |
| D138 | A CLI guarda o resumo do ensaio (totais e hora) em `outputs/`; «Ensaio» conta como feito só com zero falhas. O texto das boas-vindas deixa de dizer «mock». |
| D139 | O horário por turma vem dos feeds já capturados para a proposta, em ronda própria. Até lá, só o código da turma e «UC 4 de 5 · TP». |
| D140 | Tons claros do mockup (256 e 16 cores escolhidos à mão); sem fundo pintado (D122); degradé do nome só a 24 bits. |
| D141 | Mockup corrigido entregue como 2.ª versão; a pesquisa da paleta continua por texto. |

## Ordem das rondas

Cada linha é uma ronda. As de **núcleo** não mexem na CLI e vice-versa.

| Ronda | Tipo | Tarefa | Depende de |
| --- | --- | --- | --- |
| R132 | docs | Mockup 2.ª versão (D141) e correções de texto que o plano pede (D132, D133, D137). A 1.ª fica intacta. | – |
| R133 | CLI | Tema: paletas escura e clara (D140), com os testes de contraste e de profundidade já existentes a cobrir as novas. | – |
| R134 | CLI | Esqueleto novo: cabeçalho `✦ InforEstudante Bot`, separadores, rodapé de teclas, sem fundos pintados. | R133 |
| R135 | CLI | Primeiro arranque nos quatro passos, com o resumo do ensaio guardado (D138) e o texto das boas-vindas corrigido. | R134 |
| R136 | CLI | Ecrã de estado com o que o núcleo já dá: estados por UC honestos (D132), «terminou» (D133), textos da incerta (D137). Sem painéis ao vivo. | R134 |
| R137 | CLI | Detalhes, ajuda, paleta, consola inteira (tecla `l`) **com máscara** (D136). | R136 |
| R138 | núcleo | Ficheiro de estado do agendador (D134): alvo, ponto atual, verificações reais agrupadas (D135), desvio do relógio, latência, próxima ronda. Com testes, escrita atómica, sem segredos. | – |
| R139 | núcleo | Horário por turma na proposta (D139). | – |
| R140 | CLI | Painéis ao vivo: Abertura e contagem, Verificações, Agora, Controlo, Registo traduzido. | R136, R138 |
| R141 | CLI | Horário por turma no ecrã das turmas e passo «UC 4 de 5 · TP». | R135, R139 |

As rondas R133 a R137 e R138 a R139 são independentes entre si e podem trocar de ordem; as dependências da última coluna não.

## O que cada parte precisa de provar

- **Tema (R133):** os sete papéis a 24, 256 e 16 cores e sem cor; o claro sem papel abaixo do contraste mínimo já medido na R120; `cli/test/mockup.test.js` deixa de afirmar que o claro difere (o teste passa a afirmar que é igual) na mesma ronda.
- **Primeiro arranque (R135):** o resumo do ensaio só é escrito depois de o ensaio acabar e nunca contém credenciais; passo 3 só ✔ com zero falhas; o fluxo de credenciais continua a escrever só `.env`.
- **Estado (R136):** uma UC simulada nunca aparece verde nem como «confirmada»; com tudo feito e o agendador parado aparece «terminou»; os três textos da D137 batem com o que o `reconciliarIncerta` faz (teste com os três desfechos: a lista mostra a turma, não mostra nada, mostra só parte).
- **Consola (R137):** um teste com caminhos, ids e o tópico do ntfy em linhas do registo prova que nada disso chega ao desenho.
- **Ficheiro de estado (R138):** nunca um ficheiro meio escrito; nenhum segredo; um agendador parado não deixa estado a fingir que corre.
- **Painéis ao vivo (R140):** cada número tem origem no ficheiro da D134; ficheiro em falta ou velho mostra «sem dados», não zeros.

## O que fica de fora

Vagas e sobreposições de turmas (D113), o dashboard HTML (D6, superada), e qualquer botão que grave, arranque ou pare o bot: a CLI continua a só mostrar e a só mostrar comandos (D103).

## Perguntas que só o dono responde (G-10)

Se, depois do R134, os fundos pintados continuarem a fazer falta ao dono, é uma decisão nova sobre a D122, depois de ver o esqueleto no Mac e no JetBrains.
