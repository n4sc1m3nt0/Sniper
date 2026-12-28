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
# R530 (o dono: «Avança com tudo»): já não há chaves para copiar. O instalador do beta (o lançador publica-o em beta/ com o canal beta
# por omissão) liga este computador à tua conta antes de descarregar: pede uma ligação ao site, mostra um código e o endereço
# ${BASE_URL}/ligar, abre-o no browser e espera que confirmes o código na tua conta. A ligação deste computador fica em acesso.json
# ({ canal, token }), com os mesmos cuidados da chave. O --chave ainda funciona, na transição: o `sniper atualizar` troca-a.
#   curl -fsSL https://rodrigonascimento.dev/beta/instalar.sh | bash [-s -- --canal nightly]

BASE_URL="${SNIPER_BASE_URL:-https://rodrigonascimento.dev}"
NODE_DIST="${SNIPER_NODE_DIST:-https://nodejs.org/dist}"
# A chave pública Ed25519 das releases (docs/DISTRIBUICAO-R2.md). A privada fica só com o dono.
CHAVE_OFICIAL='-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAvmIY9t0qrY0ceKrXnVBOu2y3PQNG28tACzZwpbmIo50=
-----END PUBLIC KEY-----'
CHAVE_PUBLICA="${SNIPER_CHAVE_PUBLICA:-$CHAVE_OFICIAL}"
# R530: o site das contas (o mesmo domínio; noutro só nos testes).
CONTA_URL="${SNIPER_CONTA_URL:-$BASE_URL}"
# R530: o canal sem --canal. O lançador muda esta linha (e só esta) no instalador que publica em beta/ (src/releases.js, instaladorDoCanal).
CANAL_POR_OMISSAO="stable"
# R515 (D424): as nightlies são assinadas no CI com uma chave só delas (scripts/configurar-nightly.js escreve aqui a pública). O canal
# nightly só aceita esta; o stable e o beta nunca a aceitam.
CHAVE_NIGHTLY='-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAHOhBgfr4EgCm6dtR3IRJjBygEjkN5HNF5vlcvzqxP5Y=
-----END PUBLIC KEY-----'

erro() { printf 'sniper: %s\n' "$1" >&2; exit 1; }
precisa() { command -v "$1" >/dev/null 2>&1 || erro "falta o comando «$1». $2"; }

# 0. O canal e a chave (R514). Tudo se confere antes de descarregar o que quer que seja.
canal="$CANAL_POR_OMISSAO"
chave=""
token=""
while [ $# -gt 0 ]; do
    case "$1" in
        --chave) [ $# -ge 2 ] || erro "falta a chave depois de --chave."; chave="$2"; shift 2 ;;
        --chave=*) chave="${1#--chave=}"; shift ;;
        --canal) [ $# -ge 2 ] || erro "falta o canal depois de --canal."; canal="$2"; shift 2 ;;
        --canal=*) canal="${1#--canal=}"; shift ;;
        *) erro "opção desconhecida: «$1». Usa: bash -s -- [--canal nightly]" ;;
    esac
done
[ -n "$chave" ] && [ "$canal" = "stable" ] && canal="beta"
case "$canal" in stable|beta|nightly) ;; *) erro "não há o canal «${canal}»: os canais são stable, beta e nightly." ;; esac
if [ -n "$chave" ]; then
    case "$chave" in *[!A-Za-z0-9_-]*) erro "a chave não está bem escrita: copia-a outra vez do email." ;; esac
    [ "${#chave}" -ge 20 ] || erro "a chave não está bem escrita: copia-a outra vez do email."
fi
# O endereço e a chave de assinatura do canal (também depois de ligar: a conta pode não ter as nightlies).
escolher_canal() {
    if [ "$canal" != "stable" ]; then
        CANAL_URL="${BASE_URL}/${canal}"
        if [ "$canal" = "nightly" ]; then CHAVE_PUBLICA="${SNIPER_CHAVE_NIGHTLY_PUBLICA:-$CHAVE_NIGHTLY}"; else CHAVE_PUBLICA="${SNIPER_CHAVE_PUBLICA:-$CHAVE_OFICIAL}"; fi
    else
        CANAL_URL="${BASE_URL}"
    fi
}
escolher_canal

# R560: a saída do npm e do Playwright só aparece (as últimas linhas) se o passo falhar.
calado() { "$@" > "${tmp}/saida.txt" 2>&1 || { tail -n 20 "${tmp}/saida.txt" >&2; return 1; }; }

precisa curl "Instala-o e volta a correr este comando."
precisa unzip "Instala-o e volta a correr este comando."
precisa tar "Instala-o e volta a correr este comando."

tmp="$(mktemp -d)"
chmod 700 "$tmp"
trap 'rm -rf "$tmp"' EXIT
# Descarrega um ficheiro da release; nos canais fechados, com a ligação (ou a chave antiga) num cabeçalho lido de um ficheiro só nosso.
if [ -n "$chave" ]; then
    (umask 077; printf 'Authorization: Bearer %s\n' "$chave" > "${tmp}/cabecalho")
fi
descarregar_zip() {
    if [ -f "${tmp}/cabecalho" ]; then curl -fsSL -H "@${tmp}/cabecalho" "$1" -o "$2"; else curl -fsSL "$1" -o "$2"; fi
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
    case "$(uname -s)" in Darwin) so=darwin ;; Linux) so=linux ;; *) erro "este sistema não tem instalação automática do Node.js. ${A_MAO}" ;; esac
    case "$(uname -m)" in arm64|aarch64) arq=arm64 ;; x86_64|amd64) arq=x64 ;; *) erro "este processador não tem instalação automática do Node.js. ${A_MAO}" ;; esac
    pasta_node=""
    for candidata in "${HOME}/.local/share/sniper/node-v"*"-${so}-${arq}"; do
        if node_serve "${candidata}/bin/node"; then pasta_node="$candidata"; fi
    done
    if [ -n "$pasta_node" ]; then
        echo "Node.js encontrado em ${pasta_node}."
    else
        indice="$(curl -fsSL "${NODE_DIST}/index.json")" || erro "não foi possível ver as versões do Node.js em nodejs.org. Confirma a ligação à internet e tenta de novo, ou: ${A_MAO}"
        versao_lts="$(printf '%s\n' "$indice" | grep '"lts":"' | head -n 1 | grep -o '"version":"v[0-9][0-9.]*"' | sed 's/.*"\(v[0-9.]*\)"$/\1/' || true)"
        [ -n "$versao_lts" ] && [ "$(principal "$versao_lts")" -ge 22 ] || erro "nodejs.org não indica nenhuma versão LTS do Node.js. ${A_MAO}"
        nome_node="node-${versao_lts}-${so}-${arq}"
        pasta_node="${HOME}/.local/share/sniper/${nome_node}"
        [ -e "$pasta_node" ] && erro "a pasta ${pasta_node} existe mas não tem um Node.js que funcione. Apaga-a e volta a correr este comando."
        echo "A descarregar o Node.js ${versao_lts}..."
        curl -fsSL "${NODE_DIST}/${versao_lts}/${nome_node}.tar.gz" -o "${tmp}/${nome_node}.tar.gz" || erro "não foi possível descarregar o Node.js. ${A_MAO}"
        curl -fsSL "${NODE_DIST}/${versao_lts}/SHASUMS256.txt" -o "${tmp}/SHASUMS256.txt" || erro "não foi possível descarregar o sha256 do Node.js. ${A_MAO}"
        esperado_node="$(awk -v f="${nome_node}.tar.gz" '$2 == f { print $1; exit }' "${tmp}/SHASUMS256.txt")"
        [ -n "$esperado_node" ] && [ "$esperado_node" = "$(sha256_de "${tmp}/${nome_node}.tar.gz")" ] || erro "o sha256 do Node.js não bate com o de nodejs.org: nada foi instalado. Tenta de novo, ou: ${A_MAO}"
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

# 1b. R530: num canal fechado sem chave, liga este computador à conta do tester. O segredo do pedido e a ligação ficam em ficheiros
#     só nossos (nunca na linha de comandos nem no ecrã); o Node lê e escreve o JSON.
ligar_computador() {
    local nome_pc lido codigo url_ligar intervalo voltas i estado
    nome_pc="$(hostname 2>/dev/null || echo computador)"
    nome_pc="${nome_pc%.local}"
    (umask 077; node -e 'process.stdout.write(JSON.stringify({ nome: process.argv[1] }))' "$nome_pc" > "${tmp}/nome.json")
    curl -fsS -X POST -H 'content-type: application/json' --data-binary "@${tmp}/nome.json" "${CONTA_URL}/api/ligar/pedido" -o "${tmp}/pedido.json" \
        || erro "não foi possível pedir ao site a ligação deste computador. Confirma a ligação à internet e tenta de novo."
    lido="$(umask 077; node -e '
        const fs = require("fs");
        const j = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
        const intervalo = Math.max(1, Math.min(30, Number(j.intervalo) || 3));
        if (!/^[A-Za-z0-9_-]{43}$/.test(j.pedido) || !/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(j.codigo) || !/^https?:\/\/[^\s"$`\\]+$/.test(j.url)) process.exit(1);
        fs.writeFileSync(process.argv[2], JSON.stringify({ pedido: j.pedido }), { mode: 0o600 });
        process.stdout.write([j.codigo, j.url, intervalo, Math.ceil((Number(j.expira) || 600) / intervalo)].join(" "));
    ' "${tmp}/pedido.json" "${tmp}/segredo.json" 2>/dev/null)" || erro "a resposta do site ao pedido de ligação não se percebe: nada foi instalado."
    set -- $lido
    codigo="$1"; url_ligar="$2"; intervalo="$3"; voltas="$4"
    echo ""
    echo "Para ligar este computador (${nome_pc}) à tua conta de beta tester, abre ${url_ligar}"
    echo "e confirma o código:  ${codigo}"
    echo ""
    case "$(uname -s)" in
        Darwin) open "$url_ligar" >/dev/null 2>&1 || true ;;
        Linux) if command -v xdg-open >/dev/null 2>&1; then xdg-open "$url_ligar" >/dev/null 2>&1 || true; fi ;;
    esac
    echo "À espera da confirmação (o código vale 10 minutos)..."
    i=0
    estado=""
    while [ "$i" -lt "$voltas" ]; do
        sleep "$intervalo"
        estado="$(curl -sS -o "${tmp}/token.json" -w '%{http_code}' -X POST -H 'content-type: application/json' --data-binary "@${tmp}/segredo.json" "${CONTA_URL}/api/ligar/token" 2>/dev/null || true)"
        case "$estado" in
            202|000|429|5??) i=$((i + 1)) ;; # R564: um corte de rede ou um erro passageiro do site não anula a espera
            201) break ;;
            404) break ;;
            *) erro "o site respondeu «${estado}» à espera da confirmação: volta a correr o comando." ;;
        esac
    done
    case "$estado" in 000|429|5??) erro "o site deixou de responder antes de o código ser confirmado. Confirma a ligação à internet e volta a correr o comando." ;; esac
    [ "$estado" = "201" ] || erro "o código passou dos 10 minutos sem ser confirmado: volta a correr o comando para teres outro."
    lido="$(umask 077; node -e '
        const fs = require("fs");
        const j = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
        if (typeof j.token !== "string" || !/^[A-Za-z0-9_-]{20,200}$/.test(j.token)) process.exit(1);
        const canais = Array.isArray(j.canais) ? j.canais.map(String) : ["beta"];
        const canal = canais.includes(process.argv[3]) ? process.argv[3] : "beta";
        fs.writeFileSync(process.argv[2], "Authorization: Bearer " + j.token + "\n", { mode: 0o600 });
        fs.writeFileSync(process.argv[4], JSON.stringify({ canal, token: j.token }) + "\n", { mode: 0o600 });
        process.stdout.write(canal);
    ' "${tmp}/token.json" "${tmp}/cabecalho" "$canal" "${tmp}/acesso.json" 2>/dev/null)" || erro "a resposta do site à confirmação não se percebe: nada foi instalado."
    rm -f "${tmp}/token.json" "${tmp}/segredo.json" "${tmp}/pedido.json"
    if [ "$lido" != "$canal" ]; then
        echo "A tua conta não tem as nightlies: segue a versão do canal beta."
        canal="$lido"
        escolher_canal
    fi
    echo "Ligado. Este computador recebe as versões do canal ${canal}."
}
if [ "$canal" != "stable" ] && [ -z "$chave" ]; then
    ligar_computador
fi

# 2. A versão: a pedida em SNIPER_VERSAO, ou a do latest.json do R2. O nome do zip é sempre sniper-v<versão>.zip; um latest.json que
#    diga outro não passa.
if [ -n "${SNIPER_VERSAO:-}" ]; then
    versao="${SNIPER_VERSAO#v}"
else
    curl -fsSL "${CANAL_URL}/latest.json" -o "${tmp}/latest.json" || erro "não foi possível ler a release mais recente (latest.json). Confirma a ligação à internet e tenta de novo."
    lido="$(node -e '
        const j = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
        if (typeof j.versao !== "string" || j.ficheiro !== "sniper-v" + j.versao + ".zip") process.exit(1);
        process.stdout.write(j.versao);
    ' "${tmp}/latest.json" 2>/dev/null)" || erro "o latest.json da release não se percebe: nada foi instalado."
    versao="$lido"
fi
case "$versao" in [0-9]*.[0-9]*.[0-9]*) ;; *) erro "versão inválida: ${versao}." ;; esac
case "$versao" in *[!0-9A-Za-z.-]*) erro "versão inválida: ${versao}." ;; esac
nome="sniper-v${versao}.zip"

# 3. A pasta: ~/sniper, ou ~/sniper-<versão>; nunca uma que já exista (em minúsculas desde a R506; no Mac, uma ~/Sniper antiga conta como
#    a mesma pasta, e a nova vai para ~/sniper-<versão>).
destino="${HOME}/sniper"
[ -e "$destino" ] && destino="${HOME}/sniper-${versao}"
[ -e "$destino" ] && erro "a pasta ${destino} já existe: muda-lhe o nome ou apaga-a, e volta a correr este comando."

# 4. Descarregar e conferir o sha256 e a assinatura antes de extrair.
echo "A descarregar o sniper ${versao}..."
SEM_ACESSO=""
[ -f "${tmp}/cabecalho" ] && SEM_ACESSO=" Se o acesso foi recusado, confirma na tua conta que a inscrição está aprovada e volta a correr o comando."
descarregar_zip "${CANAL_URL}/${nome}" "${tmp}/${nome}" || erro "não foi possível descarregar ${nome}.${SEM_ACESSO}"
descarregar_zip "${CANAL_URL}/${nome}.sha256" "${tmp}/${nome}.sha256" || erro "não foi possível descarregar o sha256 de ${nome}."
esperado="$(awk '{ print $1; exit }' "${tmp}/${nome}.sha256")"
obtido="$(sha256_de "${tmp}/${nome}")"
[ -n "$esperado" ] && [ "$esperado" = "$obtido" ] || erro "o sha256 do zip não bate com o da release: nada foi instalado. Tenta de novo; se repetir, avisa quem te enviou o sniper."
descarregar_zip "${CANAL_URL}/${nome}.sig" "${tmp}/${nome}.sig" || erro "não foi possível descarregar a assinatura de ${nome}: nada foi instalado."
SNIPER_CHAVE="$CHAVE_PUBLICA" node -e '
    const fs = require("fs"), crypto = require("crypto");
    try {
        const sig = Buffer.from(fs.readFileSync(process.argv[2], "utf8").trim(), "base64");
        process.exit(crypto.verify(null, fs.readFileSync(process.argv[1]), process.env.SNIPER_CHAVE, sig) ? 0 : 1);
    } catch (_) { process.exit(1); }
' "${tmp}/${nome}" "${tmp}/${nome}.sig" || erro "a assinatura do zip não confere: nada foi instalado. Não foi a release oficial que chegou; avisa quem te enviou o sniper."
echo "Release verificada."

# 5. Extrair para uma pasta temporária e só depois pôr no sítio.
unzip -q "${tmp}/${nome}" -d "${tmp}/sniper"
mv "${tmp}/sniper" "$destino"
echo "sniper ${versao} instalado em ${destino}."
if [ -f "${tmp}/acesso.json" ] || [ -n "$chave" ]; then
    mkdir -p "${HOME}/.config/sniper"
    chmod 700 "${HOME}/.config/sniper"
    if [ -f "${tmp}/acesso.json" ]; then
        mv "${tmp}/acesso.json" "${HOME}/.config/sniper/acesso.json"
    else
        (umask 077; printf '{"canal":"%s","chave":"%s"}\n' "$canal" "$chave" > "${HOME}/.config/sniper/acesso.json")
    fi
    chmod 600 "${HOME}/.config/sniper/acesso.json"
    echo "Canal: ${canal}."
fi

# 5b. O comando «sniper» (R484, D405): ~/.local/bin/sniper e, se faltar, o PATH no ficheiro do shell. Se falhar, abre-se pela pasta.
#     R537: o mesmo script traz antes a conta e a configuração da versão que já usavas (scripts/dados-do-dono.js).
abrir="cd \"${destino}\" && npm run cli"
if [ -f "${destino}/scripts/instalar-comando.js" ]; then
    if SNIPER_INSTALADOR=1 node "${destino}/scripts/instalar-comando.js"; then
        abrir="sniper"
    else
        echo "O comando sniper não ficou criado. Abre o sniper com: ${abrir}"
    fi
fi

# 6. As dependências, o Chromium e a CLI.
if [ "${SNIPER_SEM_DEPENDENCIAS:-}" = "1" ]; then
    echo "Para abrir: cd \"${destino}\" && npm install && npx playwright install chromium && npm run cli"
    exit 0
fi
cd "$destino"
echo "A instalar as dependências (pode demorar uns minutos)..."
calado npm install --no-fund --no-audit || erro "as dependências não se instalaram. Confirma a ligação à internet e corre: cd \"${destino}\" && npm install && npx playwright install chromium"
echo "A instalar o Chromium, o browser do sniper..."
calado npx playwright install chromium || erro "o Chromium não se instalou. Confirma a ligação à internet e corre: cd \"${destino}\" && npx playwright install chromium"
echo "Pronto. Da próxima vez, num terminal novo, escreve: ${abrir}"
if [ -r /dev/tty ]; then
    npm run cli < /dev/tty
else
    echo "Para abrir agora: cd \"${destino}\" && npm run cli"
fi
