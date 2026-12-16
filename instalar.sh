#!/usr/bin/env bash
set -euo pipefail
# Instalador do sniper (R480, D401): um só comando para instalar a beta e abrir a CLI.
#   curl -fsSL https://rodrigonascimento.dev/instalar.sh | bash
# Sem um Node.js 22 ou superior no PATH, descarrega o Node LTS oficial de nodejs.org para ~/.local/share/sniper (R487, D407; sem
# administrador, e sem mexer noutro Node), com o SHASUMS256 conferido ANTES de extrair. Descarrega o zip da release do bucket R2 do
# projeto (R491, D409; a versão vem do latest.json) e confere ANTES de extrair o sha256 (chegou inteiro) e a assinatura Ed25519 com a
# CHAVE_PUBLICA abaixo (veio de quem tem a chave privada; obrigatória: sem ela, ou se não conferir, não instala nada). Extrai para
# ~/sniper (ou ~/sniper-<versão> se essa já existir; nunca escreve por cima de nada), instala as dependências e o Chromium, cria o
# comando «sniper» (R484) e abre a CLI. Não lê nem envia nada teu: a conta só se pede depois, na CLI, e fica no teu computador.
# Compatível com o bash 3.2 do macOS. Variáveis para testes: SNIPER_VERSAO, SNIPER_BASE_URL, SNIPER_CHAVE_PUBLICA, SNIPER_NODE_DIST,
# SNIPER_SEM_DEPENDENCIAS=1.
# R514 (D419, D420): os beta testers instalam com a chave pessoal que o dono lhes manda:
#   curl -fsSL https://rodrigonascimento.dev/instalar.sh | bash -s -- --chave <chave> [--canal nightly]
# Com a chave, o canal é o beta (ou o nightly), em ${BASE_URL}/beta/. O latest.json do canal é público; a chave só vai nos pedidos dos
# zips, num cabeçalho lido de um ficheiro temporário (nunca na linha de comandos, onde o ps a mostraria), e nunca se imprime. Fica em
# ~/.config/sniper/acesso.json (só legível por ti) para o `sniper atualizar` continuar no mesmo canal.

BASE_URL="${SNIPER_BASE_URL:-https://rodrigonascimento.dev}"
NODE_DIST="${SNIPER_NODE_DIST:-https://nodejs.org/dist}"
# A chave pública Ed25519 das releases (docs/DISTRIBUICAO-R2.md). A privada fica só com o dono.
CHAVE_OFICIAL='-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAvmIY9t0qrY0ceKrXnVBOu2y3PQNG28tACzZwpbmIo50=
-----END PUBLIC KEY-----'
CHAVE_PUBLICA="${SNIPER_CHAVE_PUBLICA:-$CHAVE_OFICIAL}"
# R515 (D424): as nightlies são assinadas no CI com uma chave só delas (scripts/configurar-nightly.js escreve aqui a pública). O canal
# nightly só aceita esta; o stable e o beta nunca a aceitam.
CHAVE_NIGHTLY='-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAHOhBgfr4EgCm6dtR3IRJjBygEjkN5HNF5vlcvzqxP5Y=
-----END PUBLIC KEY-----'

erro() { printf 'sniper: %s\n' "$1" >&2; exit 1; }
precisa() { command -v "$1" >/dev/null 2>&1 || erro "falta o comando «$1». $2"; }

# 0. O canal e a chave (R514). Tudo se confere antes de descarregar o que quer que seja.
canal="stable"
chave=""
while [ $# -gt 0 ]; do
    case "$1" in
        --chave) [ $# -ge 2 ] || erro "falta a chave depois de --chave."; chave="$2"; shift 2 ;;
        --chave=*) chave="${1#--chave=}"; shift ;;
        --canal) [ $# -ge 2 ] || erro "falta o canal depois de --canal."; canal="$2"; shift 2 ;;
        --canal=*) canal="${1#--canal=}"; shift ;;
        *) erro "não conheço a opção «$1». Usa: bash -s -- --chave <chave> [--canal nightly]" ;;
    esac
done
[ -n "$chave" ] && [ "$canal" = "stable" ] && canal="beta"
case "$canal" in stable|beta|nightly) ;; *) erro "não há o canal «${canal}»: os canais são stable, beta e nightly." ;; esac
if [ "$canal" != "stable" ]; then
    [ -n "$chave" ] || erro "o canal ${canal} é só para os beta testers: instala com a tua chave (--chave). Inscreve-te em https://rodrigonascimento.dev/testers."
    case "$chave" in *[!A-Za-z0-9_-]*) erro "a chave não está bem escrita: copia-a outra vez do email." ;; esac
    [ "${#chave}" -ge 20 ] || erro "a chave não está bem escrita: copia-a outra vez do email."
    CANAL_URL="${BASE_URL}/${canal}"
    [ "$canal" = "nightly" ] && CHAVE_PUBLICA="${SNIPER_CHAVE_NIGHTLY_PUBLICA:-$CHAVE_NIGHTLY}"
else
    CANAL_URL="${BASE_URL}"
fi

precisa curl "Instala-o e volta a correr este comando."
precisa unzip "Instala-o e volta a correr este comando."
precisa tar "Instala-o e volta a correr este comando."

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
# Descarrega um ficheiro da release; nos canais fechados, com a chave num cabeçalho lido de um ficheiro só nosso.
if [ -n "$chave" ]; then
    (umask 077; printf 'Authorization: Bearer %s\n' "$chave" > "${tmp}/cabecalho")
fi
descarregar_zip() {
    if [ -n "$chave" ]; then curl -fsSL -H "@${tmp}/cabecalho" "$1" -o "$2"; else curl -fsSL "$1" -o "$2"; fi
}

sha256_de() {
    if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | awk '{ print $1 }'; else shasum -a 256 "$1" | awk '{ print $1 }'; fi
}
# O número principal de uma versão do Node («v24.1.0» dá 24); 0 se não for uma versão.
principal() {
    local v="${1#v}"
    v="${v%%.*}"
    case "$v" in ''|*[!0-9]*) v=0 ;; esac
    printf '%s' "$v"
}
A_MAO="Instala o Node.js 22 ou superior (LTS) em https://nodejs.org e volta a correr este comando."

# 1. O Node.js 22 ou superior (R487, D407): o do PATH, se servir; senão um que uma instalação anterior já descarregou; senão o LTS
#    oficial de nodejs.org, só para o sniper, em ~/.local/share/sniper.
node_serve() { [ -x "$1" ] && [ "$(principal "$("$1" -v 2>/dev/null || true)")" -ge 22 ]; }
if node_serve "$(command -v node 2>/dev/null || true)"; then
    :
else
    case "$(uname -s)" in Darwin) so=darwin ;; Linux) so=linux ;; *) erro "não sei instalar o Node.js neste sistema. ${A_MAO}" ;; esac
    case "$(uname -m)" in arm64|aarch64) arq=arm64 ;; x86_64|amd64) arq=x64 ;; *) erro "não sei instalar o Node.js neste processador. ${A_MAO}" ;; esac
    pasta_node=""
    for candidata in "${HOME}/.local/share/sniper/node-v"*"-${so}-${arq}"; do
        if node_serve "${candidata}/bin/node"; then pasta_node="$candidata"; fi
    done
    if [ -n "$pasta_node" ]; then
        echo "Uso o Node.js já descarregado em ${pasta_node}."
    else
        indice="$(curl -fsSL "${NODE_DIST}/index.json")" || erro "não consegui ver as versões do Node.js em nodejs.org. Confirma a ligação à internet e tenta de novo, ou: ${A_MAO}"
        versao_lts="$(printf '%s\n' "$indice" | grep '"lts":"' | head -n 1 | grep -o '"version":"v[0-9][0-9.]*"' | sed 's/.*"\(v[0-9.]*\)"$/\1/' || true)"
        [ -n "$versao_lts" ] && [ "$(principal "$versao_lts")" -ge 22 ] || erro "não encontrei uma versão LTS do Node.js em nodejs.org. ${A_MAO}"
        nome_node="node-${versao_lts}-${so}-${arq}"
        pasta_node="${HOME}/.local/share/sniper/${nome_node}"
        [ -e "$pasta_node" ] && erro "a pasta ${pasta_node} existe mas não tem um Node.js que funcione. Apaga-a e volta a correr este comando."
        echo "Não encontrei o Node.js 22 ou superior: a descarregar o Node.js ${versao_lts} (LTS) de nodejs.org, só para o sniper..."
        curl -fsSL "${NODE_DIST}/${versao_lts}/${nome_node}.tar.gz" -o "${tmp}/${nome_node}.tar.gz" || erro "não consegui descarregar o Node.js. ${A_MAO}"
        curl -fsSL "${NODE_DIST}/${versao_lts}/SHASUMS256.txt" -o "${tmp}/SHASUMS256.txt" || erro "não consegui descarregar o sha256 do Node.js. ${A_MAO}"
        esperado_node="$(awk -v f="${nome_node}.tar.gz" '$2 == f { print $1; exit }' "${tmp}/SHASUMS256.txt")"
        [ -n "$esperado_node" ] && [ "$esperado_node" = "$(sha256_de "${tmp}/${nome_node}.tar.gz")" ] || erro "o sha256 do Node.js não bate com o de nodejs.org: não instalei nada. Tenta de novo, ou: ${A_MAO}"
        echo "sha256 do Node.js conferido."
        mkdir "${tmp}/node"
        tar -xzf "${tmp}/${nome_node}.tar.gz" -C "${tmp}/node"
        node_serve "${tmp}/node/${nome_node}/bin/node" || erro "o Node.js descarregado não arranca neste computador. ${A_MAO}"
        mkdir -p "${HOME}/.local/share/sniper"
        mv "${tmp}/node/${nome_node}" "$pasta_node"
        echo "Node.js ${versao_lts} instalado em ${pasta_node}."
    fi
    PATH="${pasta_node}/bin:${PATH}"
    export PATH
fi

# 2. A versão: a pedida em SNIPER_VERSAO, ou a do latest.json do R2. O nome do zip é sempre sniper-v<versão>.zip; um latest.json que
#    diga outro não passa.
if [ -n "${SNIPER_VERSAO:-}" ]; then
    versao="${SNIPER_VERSAO#v}"
else
    curl -fsSL "${CANAL_URL}/latest.json" -o "${tmp}/latest.json" || erro "não consegui ler a release mais recente (latest.json). Confirma a ligação à internet e tenta de novo."
    lido="$(node -e '
        const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
        if (typeof j.versao !== "string" || j.ficheiro !== "sniper-v" + j.versao + ".zip") process.exit(1);
        process.stdout.write(j.versao);
    ' "${tmp}/latest.json" 2>/dev/null)" || erro "o latest.json da release não se percebe: não instalei nada."
    versao="$lido"
fi
case "$versao" in [0-9]*.[0-9]*.[0-9]*) ;; *) erro "versão inválida: ${versao}." ;; esac
case "$versao" in *[!0-9A-Za-z.-]*) erro "versão inválida: ${versao}." ;; esac
nome="sniper-v${versao}.zip"

# 3. A pasta: ~/sniper, ou ~/sniper-<versão>; nunca uma que já exista (em minúsculas desde a R506; no Mac, uma ~/Sniper antiga conta como
#    a mesma pasta, e a nova vai para ~/sniper-<versão>).
destino="${HOME}/sniper"
[ -e "$destino" ] && destino="${HOME}/sniper-${versao}"
[ -e "$destino" ] && erro "a pasta ${destino} já existe. Não escrevo por cima: muda-lhe o nome ou apaga-a, e volta a correr este comando."

# 4. Descarregar e conferir o sha256 e a assinatura antes de extrair.
echo "A descarregar o sniper ${versao}..."
SEM_ACESSO=""
[ -n "$chave" ] && SEM_ACESSO=" Se a chave foi recusada, confirma-a no email ou pede outra."
descarregar_zip "${CANAL_URL}/${nome}" "${tmp}/${nome}" || erro "não consegui descarregar ${nome}.${SEM_ACESSO}"
descarregar_zip "${CANAL_URL}/${nome}.sha256" "${tmp}/${nome}.sha256" || erro "não consegui descarregar o sha256 de ${nome}."
esperado="$(awk '{ print $1; exit }' "${tmp}/${nome}.sha256")"
obtido="$(sha256_de "${tmp}/${nome}")"
[ -n "$esperado" ] && [ "$esperado" = "$obtido" ] || erro "o sha256 do zip não bate com o da release: não instalei nada. Tenta de novo; se repetir, avisa quem te enviou o sniper."
echo "sha256 conferido."
descarregar_zip "${CANAL_URL}/${nome}.sig" "${tmp}/${nome}.sig" || erro "não consegui descarregar a assinatura de ${nome}: não instalei nada."
SNIPER_CHAVE="$CHAVE_PUBLICA" node -e '
    const fs = require("fs"), crypto = require("crypto");
    try {
        const sig = Buffer.from(fs.readFileSync(process.argv[2], "utf8").trim(), "base64");
        process.exit(crypto.verify(null, fs.readFileSync(process.argv[1]), process.env.SNIPER_CHAVE, sig) ? 0 : 1);
    } catch (_) { process.exit(1); }
' "${tmp}/${nome}" "${tmp}/${nome}.sig" || erro "a assinatura do zip não confere: não instalei nada. Não foi a release oficial que chegou; avisa quem te enviou o sniper."
echo "assinatura conferida."

# 5. Extrair para uma pasta temporária e só depois pôr no sítio.
unzip -q "${tmp}/${nome}" -d "${tmp}/sniper"
mv "${tmp}/sniper" "$destino"
echo "sniper ${versao} instalado em ${destino}."
if [ -n "$chave" ]; then
    mkdir -p "${HOME}/.config/sniper"
    (umask 077; printf '{"canal":"%s","chave":"%s"}\n' "$canal" "$chave" > "${HOME}/.config/sniper/acesso.json")
    chmod 600 "${HOME}/.config/sniper/acesso.json"
    echo "Canal ${canal}: o sniper atualizar vai buscar as versões deste canal."
fi

# 5b. O comando «sniper» (R484, D405): ~/.local/bin/sniper e, se faltar, o PATH no ficheiro do shell. Se falhar, abre-se pela pasta.
abrir="cd \"${destino}\" && npm run cli"
if [ -f "${destino}/scripts/instalar-comando.js" ]; then
    if node "${destino}/scripts/instalar-comando.js"; then
        abrir="sniper"
    else
        echo "Não criei o comando sniper; abre o sniper com: ${abrir}"
    fi
fi

# 6. As dependências, o Chromium e a CLI.
if [ "${SNIPER_SEM_DEPENDENCIAS:-}" = "1" ]; then
    echo "Para abrir: cd \"${destino}\" && npm install && npx playwright install chromium && npm run cli"
    exit 0
fi
cd "$destino"
echo "A instalar as dependências (pode demorar uns minutos)..."
npm install --no-fund --no-audit
echo "A instalar o Chromium (o browser que o sniper usa)..."
npx playwright install chromium
echo "Pronto. Da próxima vez, num terminal novo, escreve: ${abrir}"
if [ -r /dev/tty ]; then
    npm run cli < /dev/tty
else
    echo "Para abrir agora: cd \"${destino}\" && npm run cli"
fi
