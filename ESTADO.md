# Estado do projeto

**Versão:** v2.1.0-beta.598

**Em curso:** a passagem do motor de Playwright para raw HTTP (v2), com o Playwright de reserva. Já existem o transporte, o login e a leitura da lista e das cadeiras (`src/http*.js`), iguais ao Playwright no simulador e nas páginas reais guardadas. Ainda não estão ligados ao `inscrever`, não gravam, e nunca falaram com o site real.

**A seguir:**
1. Correr `npm run capturar-rede`: a 2 de janeiro o site recusou o login («Utilizador ou palavra-chave inválidos»). Falta o dono atualizar a palavra-passe nas Configurações.
2. Com a captura: confirmar o caminho até à lista, e ver se, ao voltar a entrar, se pode saltar o menu (4,2 a 4,5 s) e a primeira lista (2,4 s).
3. A gravação pelo motor novo, primeiro só em simulação. Proposta: motor congelado a 1 de fevereiro; o `config.json` aponta para 15 de fevereiro, às 11:00.
4. A v3, tudo em Rust, com os mesmos testes e binários nativos.

Também no plano: o site mais simples, um iA mais inteligente sem modelo de linguagem, Windows e Linux, analytics, unificar o stack. Cobrar só depois de o sniper estar provado no mundo real.

**Decisões em aberto:** nenhuma.

**Só do dono:**
- A 6 de janeiro de 2027: tornar o repositório privado, tirar o «git clone» da `docs/REFERENCIA.md` e apagar a release v2.1.0-beta.487 do GitHub (D410).
- Guardar a `~/sniper-release.key` no gestor de palavras-passe.
- Experimentar o instalador numa máquina nova.
- As verificações que ficaram abertas (tabela «Gates») e o resto do estado antigo estão em `docs/archive/status/ESTADO-ate-a-ronda-598.md`.
