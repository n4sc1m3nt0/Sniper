# Bot InforEstudante

Automatiza a **tua própria** inscrição em turmas no [InforEstudante](https://inforestudante.uc.pt) (Universidade de Coimbra). Defines as UCs e as turmas por ordem de preferência, a hora a que as inscrições abrem, e o bot trata do resto: espera pela hora, entra na tua conta, escolhe a melhor turma com vagas em cada UC e carrega em **Gravar**.

> ⚠️ **Uso responsável.** Este projeto é para uso pessoal (inscreveres-te a ti próprio). Confirma que o regulamento da tua faculdade permite automatizar o processo — usa por tua conta e risco. Não é um projeto oficial nem tem qualquer ligação à Universidade de Coimbra.

## Como funciona

1. `agendar.js` espera até à hora definida em `config.json` (e reinicia o bot até 3 vezes se ele rebentar).
2. `inscrever.js` faz login, e percorre as UCs **numa única aba** (a aplicação bloqueia múltiplos separadores), em rondas, até alguma abrir ou o tempo limite acabar.
3. Em cada UC, procura a linha da turma pretendida, ignora turmas sem vagas ("Sem vagas"), seleciona a primeira opção disponível da tua lista e clica em **Gravar**.
4. Guarda screenshots e logs, e (opcionalmente) envia-te o resultado para o telemóvel via [ntfy.sh](https://ntfy.sh).

## Requisitos

- [Node.js](https://nodejs.org) 18 ou superior
- Uma conta no InforEstudante

## Instalação

```bash
git clone <URL-DO-REPOSITÓRIO>
cd inforestudante-bot
npm install
npx playwright install chromium
```

## Configuração

**1. Credenciais** — copia `.env.example` para `.env` e preenche:

```bash
cp .env.example .env
```

```env
INFORESTUDANTE_USER=o-teu-utilizador
INFORESTUDANTE_PASS=a-tua-password
```

**2. Config** — copia `config.example.json` para `config.json`:

```bash
cp config.example.json config.json
```

| Campo | Descrição |
| --- | --- |
| `diaExecucao` / `horaExecucao` | Quando as inscrições abrem (`AAAA-MM-DD` e `HH:MM:SS`, hora local do computador). |
| `timeoutEsperaMinutos` | Quanto tempo o bot continua a tentar depois da hora de arranque (por omissão, 45). |
| `unidadesCurriculares[].nome` | Nome **exato** da UC, tal como aparece no InforEstudante. |
| `unidadesCurriculares[].opcoes` | Códigos das turmas por ordem de preferência (ex.: `["TP2", "TP1", "TP3"]`). Se a 1.ª estiver sem vagas, passa à seguinte. |
| `notificacao.ativa` / `ntfyTopic` | Notificações push via ntfy.sh (ver abaixo). |

O bot recusa-se a arrancar enquanto houver campos com `PREENCHER` no `config.json`.

> `.env`, `config.json` e `auth.json` (sessão guardada) estão no `.gitignore` — **nunca os envies para o GitHub.**

## Utilização

| Comando | O que faz |
| --- | --- |
| `npm run verificar` | **Só leitura.** Lê os horários reais das turmas do `config.json` e avisa se a 1.ª opção de cada UC se sobrepõe a outra UC ou a aulas em que já estás inscrito. Corre-o na manhã do dia. |
| `npm run ensaio` | Ensaia a navegação entre UCs usando a coluna "Ver Horário" (nunca clica em "Gravar"). |
| `npm run mock` | Arranca um servidor local que imita o InforEstudante, para testares sem tocar no site real. |
| `npm run agendar` | **Modo normal no dia:** espera pela hora do `config.json` e arranca a inscrição. |
| `npm run inscrever-agora` | Arranca a inscrição já, sem esperar pela hora. |
| `npm run listar` | Modo de reconhecimento: lista as turmas, não inscreve em nada. |
| `npm run exportar` | Guarda HTML/JSON/screenshot de uma UC em `debug/` (para diagnosticar problemas). |
| `npm run login-manual` | Abre o browser para fazeres login à mão e guardares a sessão. |

### Variáveis de ambiente úteis

| Variável | Efeito |
| --- | --- |
| `DRY_RUN=true` | Faz tudo **menos** o clique final em "Gravar". |
| `HEADLESS=true` | Corre sem janela do browser (nos scripts de inscrição, o padrão é com janela). |
| `TIMEOUT_ESPERA_MS` | Sobrepõe o tempo limite do `config.json`. |
| `PAUSAR_NO_FIM=true` | Pausa no fim para inspecionares a página (só para depuração). |

## Antes do dia das inscrições

1. Preenche `config.json` e `.env`.
2. Testa tudo contra o mock:
   ```bash
   npm run mock
   # noutro terminal:
   MOCK_BASE_URL=http://localhost:4000 HEADLESS=false INFORESTUDANTE_USER=x INFORESTUDANTE_PASS=x node src/inscrever.js
   ```
3. Corre `npm run verificar` para detetares sobreposições de horário.
4. Quando a coluna "Inscrever" abrir, se possível, corre uma vez com `DRY_RUN=true`.
5. No dia: `npm run agendar`, bem antes da hora, e **não uses o InforEstudante noutro dispositivo** — fazer login noutro sítio invalida a sessão do bot.

### Preparar o Mac

```bash
caffeinate -i npm run agendar
```

- Liga o portátil à corrente e deixa a tampa aberta (a tampa fechada suspende o Mac, mesmo com `caffeinate`).
- Desativa as atualizações automáticas do macOS durante a janela.
- Prefere Ethernet a Wi-Fi e confirma que a data/hora automática está ativada.

### Notificações no telemóvel (opcional)

1. Instala a app gratuita **ntfy** (iOS/Android).
2. Escolhe um nome de tópico único e difícil de adivinhar — quem o souber vê as tuas notificações — e subscreve-o na app.
3. Põe esse nome em `config.json` → `notificacao.ntfyTopic` e `"ativa": true`.

Recebes um aviso quando o bot arranca e outro com o resultado final.

## Estrutura do projeto

```
├── src/
│   ├── agendar.js              # espera pela hora e arranca o inscrever.js (com reinício automático)
│   ├── inscrever.js            # núcleo do bot
│   ├── nucleo.js               # navegação, deteção de linhas de turma, screenshots
│   ├── login.js                # login automático
│   ├── horarios.js             # leitura de horários e deteção de conflitos
│   ├── verificar.js            # verificação de sobreposições (só leitura)
│   ├── listarTurmas.js         # reconhecimento (só leitura)
│   ├── exportarPagina.js       # exporta HTML/JSON para diagnóstico
│   └── testarFluxoSemelhante.js # ensaio com "Ver Horário"
├── mock/servidor.js            # simulador local do InforEstudante
├── docs/NOTAS-DE-DESENVOLVIMENTO.md # diário técnico: decisões, incidentes e lições
├── config.example.json
└── .env.example
```

## Limitações conhecidas

- Só uma sessão por conta: fazer login noutro dispositivo derruba o bot.
- Só uma aba: a aplicação bloqueia navegação com múltiplos separadores, por isso as UCs são verificadas em sequência.
- Se a faculdade mudar o HTML do InforEstudante, os seletores podem deixar de funcionar — usa `npm run verificar` e `npm run exportar` para diagnosticar.
- Nenhum script garante a vaga: pode esgotar entre o pedido e a confirmação.

## Segurança

- `.env` e `auth.json` dão acesso à tua conta. Não os partilhes nem os commits.
- Os logs, screenshots e a pasta `debug/` podem conter dados pessoais — estão no `.gitignore`.
- Se algum segredo chegar a ser enviado para o GitHub, muda a password e trata-o como comprometido.
