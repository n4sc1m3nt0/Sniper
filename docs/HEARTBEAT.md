# Alarme de silêncio do agendador

O heartbeat usa o [Healthchecks.io](https://healthchecks.io/) como monitor externo. É opcional. O serviço só deteta silêncio se o Mac perder a rede ou o processo parar; o alerta no telemóvel depende de uma integração configurada no serviço.

## Configuração necessária

1. Cria um check Healthchecks.io com agenda simples de 1 minuto e tolerância (grace) de 2 minutos. Escolhe um nome genérico; o bot não envia UCs, nomes nem dados pessoais ao monitor.
2. Na secção de notificações, liga a integração ntfy ao tópico que tens subscrito no telemóvel. Healthchecks.io envia alertas quando o check muda para `Down`; um ping em falta para além do período e da tolerância também põe o check em falha. [Configuring Checks](https://healthchecks.io/docs/configuring_checks/) descreve o período e a tolerância.
3. Copia o ping URL do check e obtém também o `pause_url` e uma API key com acesso de escrita ao check. O bot usa o `pause_url` apenas para parar o monitor depois de terminar normalmente; a API documenta a pausa e retoma por ping em [Pause Monitoring](https://healthchecks.io/docs/api/#pause-check).
4. Preenche estas variáveis no `.env` local, nunca no `config.json`, no Git ou num zip:

```dotenv
INFORESTUDANTE_HEARTBEAT_URL=https://hc-ping.com/<uuid>
INFORESTUDANTE_HEARTBEAT_PAUSE_URL=https://healthchecks.io/api/v3/checks/<uuid>/pause
INFORESTUDANTE_HEARTBEAT_API_KEY=<chave privada>
INFORESTUDANTE_HEARTBEAT_INTERVALO_MS=60000
```

O bot começa a enviar o heartbeat em T-60, repete a cada 60 segundos e envia um sinal de falha se abortar. Depois de uma inscrição concluída, envia o último sinal e pausa o check para não gerar um falso alarme no dia seguinte. O Healthchecks volta a monitorar no próximo ping, desde que o check não esteja configurado com retoma manual.

Sem o URL, o alarme fica desligado e não se fala dele. Com o URL, mas sem resposta do monitor, o aviso de T-60 vem amarelo e o agendador volta a tentar ligá-lo; a inscrição corre na mesma (D470).

Verifica os detalhes atuais em [Configuring Checks](https://healthchecks.io/docs/configuring_checks/), [Configuring Notifications](https://healthchecks.io/docs/configuring_notifications/) e [Pinging API](https://healthchecks.io/docs/http_api/).
