// O que o site diz e que tem fonte noutro lado: confere-se em `scripts/verificar.mjs` contra o repositório.
export const COMANDO = 'curl -fsSL https://rodrigonascimento.dev/instalar.sh | bash';
export const CHAVE_PEM = `-----BEGIN PUBLIC KEY-----
MCowBQYDK2VwAyEAvmIY9t0qrY0ceKrXnVBOu2y3PQNG28tACzZwpbmIo50=
-----END PUBLIC KEY-----`;
/** sha256 da chave pública em DER (SPKI). */
export const IMPRESSAO = '603facb21d49b23043c1dac9874341666da9c1c8c8a9328bf6a27dcaf2046ceb';
export const GARANTIAS = 17;
/** R539: da abertura a três UCs prontas a gravar, a última medição de `docs/MEDIR-ABERTURA.md` (contra o simulador). */
export const SEGUNDOS_TRES_UCS = '1,8';
/** R539: as combinações de 5 UCs com TP e PL, 6 turmas de cada (6^10 = 60 466 176), que o iA resolve até ao fim. */
export const HORARIOS = '60 milhões';
/** R533: o piso dos testes automáticos que o lançador corre numa cópia limpa antes de cada versão (raiz e CLI; eram 3355 na R532). */
export const TESTES = '3 000';

/** O que mudou em cada versão, para quem usa (o CHANGELOG é de quem desenvolve; D418). A mais recente primeiro. */
// R516 (D426): as versões já não se escrevem aqui: a página Releases desenha-se no Worker a partir do histórico do R2.

/** R514 (D420): para onde um tester escreve para sair da beta ou pedir que se apaguem os dados. O dono escolhe-o; vazio, o build recusa publicar. */
export const CONTACTO_TESTERS = 'rodrigo@rodrigonascimento.dev';

/**
 * R521 (D431): o projeto Supabase das contas dos testers. O endereço e a chave publicável são públicos por natureza (vão para o
 * browser); quem decide o que cada um vê são as regras da base de dados (supabase/migrations). A chave secreta nunca vem para aqui.
 */
export const SUPABASE_URL = 'https://kdugwsihfujrjrxixdvm.supabase.co';
export const SUPABASE_PUBLICAVEL = 'sb_publishable_UYLGN6MIjniI2Hucwjt2fQ_4gBK9bAg';
