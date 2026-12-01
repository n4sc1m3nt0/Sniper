# Modelo da CLI: linguagem tática, em React Ink (R144, D157)

**É o modelo da CLI daqui para a frente.** Substitui o mockup HTML de `docs/mockup/` (arquivo desde a R144). Decisão do dono na R144: deixar de seguir o mockup HTML antigo e fazer o modelo novo em React Ink, de raiz.

## O que há aqui

- `SNIPER-LINGUAGEM-TATICA-INK.html`: o ficheiro do dono, **sem alterações**. Não é um desenho feito à mão em HTML: é o que o Ink escreve, capturado e mostrado a 256 cores, como o Terminal.app. Tem 24 imagens: 4 estados (à espera da abertura, com uma incerta, com uma falha, terminou em simulação) × 3 tamanhos (80×24, 100×30, 120×34) × 2 temas (claro, escuro). Abre-se com duplo clique, sem rede.
- A fonte do modelo é o código em Ink (`cli/src/`), não este HTML. Quando o código e o HTML divergirem, manda o código e o HTML refaz-se a partir dele; nunca se edita o HTML à mão (como já era regra para a D153: nada de versões novas desenhadas em HTML).

## A linguagem

- **Vocabulário de operação, discreto.** As UCs são **alvos** (em mira, assegurado, incerto, falhado, simulado). A abertura é a **hora H**, com T-menos antes e H+ depois. As verificações são a **prontidão**. O «agora» é a **situação**. Os veredictos são **EM POSIÇÃO** e **ATENÇÃO** (e **FALHA**, **SIMULADO**). Os modos mantêm as palavras literais: **simulação** e **gravação real**.
- **Vermelho como cor de marca,** só na estrutura: o nome, os marcadores `▌`, a seleção, as teclas e a contagem. O erro **não** se distingue pela cor, distingue-se pela forma: o selo invertido FALHA, o `✗` e a palavra «falhado».
- **Gravação real** é um selo invertido, sempre visível no cabeçalho; a simulação é `● SIMULAÇÃO`.
- **Símbolos:** `✓ ▲ ✗ ○ ◇ ● ▌ ━`.
- **Estrutura do ecrã de estado:** cabeçalho (nome, modo, hora) e linha `━`; faixa de veredicto com a hora H ou o H+; **ALVOS** (uma linha por UC, com a turma ou o motivo) ao lado de **HORA H** (os pontos T-60, T-10 e T-2) e **PRONTIDÃO** (6 verificações); **SITUAÇÃO**; **REGISTO**; rodapé com as teclas.
- **Tamanhos pensados:** 80×24, 100×30 e 120×34.

## O que o modelo ainda não tem em que se apoiar

- Os dados do HTML são **inventados**. Sem fonte no núcleo ainda (D134): a hora H e os pontos de controlo (só T-60, T-10 e T-2 existem em `src/pontosControlo.js`), a prontidão (6 verificações com estes nomes) e a situação. A regra «honesta antes de bonita» mantém-se: nada se mostra como feito, assegurado ou ao vivo sem o núcleo o confirmar (D132 a D137 continuam a valer no que diz respeito ao texto e ao núcleo).
- O modelo só desenha o **ecrã de estado**. Os restantes ecrãs (primeiro arranque, ensaio, ajuda, detalhes, paleta, consola, «o bot parou») não têm modelo novo: fazem-se na linguagem tática quando chegar a vez deles (D158).

## Por confirmar pelo dono, no Terminal.app

Os símbolos `✓ ▲ ✗ ○ ◇ ● ▌ ━`, o vermelho nos dois temas e o contraste do âmbar (o próprio ficheiro pede-o). Nada disto foi visto num terminal real por mim.
