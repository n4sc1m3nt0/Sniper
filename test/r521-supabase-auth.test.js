const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

// R521 (D431): a configuração da entrada no Supabase vive no repositório (supabase/templates) e aplica-se pela API de gestão
// (`npm run supabase-auth`). O script só muda os modelos; o resto (o endereço do site, o código de 6 algarismos, as palavras-passe,
// o SMTP, as passkeys) confere-o e diz o que está mal, sem lhe mexer.
const { desejado, conferir, mudancas } = require('../scripts/supabase-auth.js');

test('521: os três modelos e os assuntos vão para os campos certos da API', () => {
    const d = desejado();
    assert.equal(d.mailer_subjects_magic_link, 'O teu código para entrar no sniper');
    assert.equal(d.password_min_length, 12);
    assert.equal(d.mailer_subjects_confirmation, 'Confirma o teu email no sniper');
    assert.equal(d.mailer_subjects_reauthentication, 'Confirma a mudança na tua conta do sniper');
    for (const k of ['mailer_templates_magic_link_content', 'mailer_templates_confirmation_content', 'mailer_templates_reauthentication_content']) {
        assert.match(String(d[k]), /\{\{ \.Token \}\}/, k);
        assert.doesNotMatch(String(d[k]), /<!--/, `${k}: sem o comentário interno`);
    }
});

test('521: só se envia o que difere, e nunca um campo que não é dos modelos', () => {
    const d = desejado();
    const remoto = { ...d, mailer_subjects_magic_link: 'Your sign-in link', smtp_pass: 'x', site_url: 'y' };
    assert.deepEqual(Object.keys(mudancas(remoto)), ['mailer_subjects_magic_link']);
    assert.deepEqual(mudancas({ ...d }), {});
});

test('521: a conferência apanha o que está mal no resto da configuração, sem mostrar segredos', () => {
    const bom = { site_url: 'https://rodrigonascimento.dev', mailer_otp_length: 6, password_min_length: 12, smtp_host: 'smtp.resend.com', smtp_port: '465', smtp_user: 'resend', smtp_admin_email: 'login@mail.rodrigonascimento.dev', smtp_pass: 'segredo', external_email_enabled: true, mfa_totp_enroll_enabled: true, mfa_totp_verify_enabled: true };
    assert.deepEqual(conferir(bom), []);
    const mau = conferir({ ...bom, site_url: 'http://localhost:3000', mailer_otp_length: 8, password_min_length: 6, smtp_host: null });
    assert.equal(mau.length, 4);
    assert.ok(mau.every(m => !m.includes('segredo')));
});
