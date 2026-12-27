# Medir a abertura (beta, decisão 5 da R440)

`npm run medir-abertura [--vezes N]` mede, **só contra o mock local e em simulação**, quanto tempo passa da abertura das inscrições até o bot ter cada UC pronta a gravar (a checkbox da turma marcada e o «[DRY RUN] Não cliquei em Gravar»). Corre o mock e o `inscrever.js` a sério, numa pasta temporária com uma configuração própria; nunca o site real, nunca grava, não toca na tua configuração, no `.env` nem na sessão (as garantias e os testes estão em `src/medir-abertura.js` e `test/beta-f1-medir-abertura.test.js`).

O mock não é o site: a latência real é outra (a rede, o servidor da UC na hora de pico). Estes números servem para comparar versões do bot entre si, não para prometer tempos no dia D.

## Antes e depois

| | Quando | Como | Da abertura à 1.ª UC | Da abertura a todas (3 UCs) |
| --- | --- | --- | --- | --- |
| **Antes** | R440, antes da fase B | à mão, contra o mock (auditoria `docs/AUDIT-CLI-UX-RONDA-440.md`, decisão 2) | 0,25 a 1,5 s até a 1.ª ser **detetada**; numa corrida perderam-se 2 s pela pausa fixa de 1,5 s entre voltas, mesmo depois de encontrar inscrições abertas | não medido |
| **Depois** | R467 (v2.0.466 do bot), 2026-12-14, 3 corridas, mediana | `npm run medir-abertura` | +412 ms detetada, **+665 ms pronta a gravar** | **+1814 ms** todas prontas a gravar |
| **Depois** | R557 (v2.1.0-beta.557), 2026-12-27, 3 corridas, mediana | `npm run medir-abertura` | +88 ms detetada, **+177 ms pronta a gravar** | **+645 ms** todas prontas a gravar |

Por UC (na R467; a ordem em que ficam prontas depende de onde ia a volta das UCs quando o mock abriu):

| UC do mock | Detetada | Pronta a gravar |
| --- | --- | --- |
| Análise Matemática I | +1128 ms | +1347 ms |
| Estruturas Discretas | +1570 ms | +1803 ms |
| Introdução à Programação e Resolução de Problemas | +412 ms | +665 ms |

O que mudou entre as duas (fase B): o aquecimento por omissão (B1), a ausência de pausa depois de uma volta que encontrou algo aberto e 200 ms entre voltas na janela de H-3 s a H+60 s (B3). O «antes» não é comparável ao milímetro (foi à mão e media só a deteção), por isso a próxima medição deve repetir o comando e juntar uma linha a esta tabela.

## Como medir de novo

```
npm run medir-abertura
```

Escreve o resumo no ecrã e em `outputs/medir-abertura-<dia>.txt`. Junta uma linha à tabela «Antes e depois» com a versão e a data.
