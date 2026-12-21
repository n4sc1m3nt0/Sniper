-- R530 (o dono: «Temos que rever todo o sistema de acesso às betas», «Avança com tudo»): cada computador liga-se à conta do tester
-- com um código mostrado no terminal e confirmado no browser, e recebe uma ligação só dele. Nunca há uma chave para copiar ou guardar.
-- Quem está aprovado e em que canais decide-o o Supabase (o perfil), lido com a sessão da pessoa quando confirma o código; aqui ficam
-- só as ligações, pelo sha256, para os downloads se validarem na Cloudflare.

-- Os pedidos de ligação, à espera de confirmação: o código curto que a pessoa vê e o sha256 do segredo que só o terminal conhece.
-- Valem 10 minutos.
CREATE TABLE IF NOT EXISTS ligacoes (
    pedido_sha256 TEXT PRIMARY KEY,
    codigo TEXT NOT NULL UNIQUE,
    nome TEXT NOT NULL,
    estado TEXT NOT NULL DEFAULT 'pendente' CHECK (estado IN ('pendente', 'confirmada')),
    email TEXT,
    canais TEXT,
    criado TEXT NOT NULL
);

-- Os computadores ligados: um por linha, com o sha256 da ligação, o email da conta, os canais dela quando se ligou e as datas.
CREATE TABLE IF NOT EXISTS dispositivos (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    nome TEXT NOT NULL,
    canais TEXT NOT NULL,
    token_sha256 TEXT NOT NULL UNIQUE,
    criado TEXT NOT NULL,
    usado TEXT
);
CREATE INDEX IF NOT EXISTS dispositivos_email ON dispositivos (email);
