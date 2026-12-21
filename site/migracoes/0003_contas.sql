-- R531 (D458): os computadores ficam presos à conta (o id do Supabase), não ao email, para a mudança de email não os perder.
-- As linhas da R530 (só com o email) passam para a conta na primeira vez que ela lista os seus computadores.
ALTER TABLE ligacoes ADD COLUMN conta TEXT;
ALTER TABLE dispositivos ADD COLUMN conta TEXT;
CREATE INDEX IF NOT EXISTS dispositivos_conta ON dispositivos (conta);
