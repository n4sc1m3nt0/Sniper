-- R514 (D420): os beta testers. A chave em claro nunca se guarda: só o sha256 dela, escrito quando o dono aprova (`npm run testers`).
CREATE TABLE IF NOT EXISTS testers (
    email TEXT PRIMARY KEY,
    sistema TEXT NOT NULL CHECK (sistema IN ('mac', 'linux')),
    estado TEXT NOT NULL DEFAULT 'pendente' CHECK (estado IN ('pendente', 'aprovado', 'revogado')),
    canais TEXT NOT NULL DEFAULT 'beta',
    chave_sha256 TEXT UNIQUE,
    criado TEXT NOT NULL,
    aprovado TEXT
);
CREATE INDEX IF NOT EXISTS testers_chave ON testers (chave_sha256);
