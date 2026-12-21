-- R531 (D456 a D460, o dono: «Quero contas completas no site, com nome e painel conta»): qualquer pessoa cria conta com o nome e o
-- email; o acesso à beta passa a ser um pedido dentro da conta. O perfil ganha o nome e a escolha dos avisos por email, e um estado
-- novo, «sem_pedido», para quem tem conta mas ainda não pediu o acesso.
--
-- Regras (RLS): continuam as da R521. A pessoa nunca escreve na tabela diretamente: muda o nome, o sistema e os avisos pela função
-- atualizar_o_meu_perfil(), e pede o acesso pela pedir_acesso(); nenhuma das duas lhe deixa mexer no estado aprovado nem nos canais.

alter table public.perfis add column nome text check (nome is null or char_length(btrim(nome)) between 1 and 80);
alter table public.perfis add column avisos boolean not null default true;

alter table public.perfis drop constraint perfis_estado_check;
alter table public.perfis add constraint perfis_estado_check check (estado in ('sem_pedido', 'pendente', 'aprovado', 'revogado'));
alter table public.perfis add column pedido timestamptz;
update public.perfis set pedido = criado where pedido is null and estado <> 'sem_pedido';

-- O nome limpo: sem carateres de controlo, os espaços seguidos num só, até 80.
create function public.nome_limpo(t text) returns text
    language sql immutable set search_path = ''
as $$
    select nullif(left(btrim(regexp_replace(regexp_replace(coalesce(t, ''), '[[:cntrl:]]', '', 'g'), '\s+', ' ', 'g')), 80), '')
$$;

-- Uma conta nova nasce com o nome, o sistema e a data do consentimento, que continuam obrigatórios (o nome só nas contas novas:
-- as da R521 não o tinham). Com `pedido = 'sim'` nos metadados, a conta nasce já com o pedido de acesso à beta.
create or replace function public.criar_perfil() returns trigger
    language plpgsql security definer set search_path = ''
as $$
declare
    v_nome text := public.nome_limpo(new.raw_user_meta_data ->> 'nome');
    v_pedido boolean := coalesce(new.raw_user_meta_data ->> 'pedido', '') = 'sim';
begin
    if coalesce(new.raw_user_meta_data ->> 'consentimento', '') = '' then
        raise exception 'sem o consentimento da nota de privacidade';
    end if;
    if v_nome is null then
        raise exception 'sem o nome';
    end if;
    insert into public.perfis (id, email, nome, sistema, consentimento, estado, pedido)
    values (new.id, lower(new.email), v_nome, new.raw_user_meta_data ->> 'sistema', (new.raw_user_meta_data ->> 'consentimento')::timestamptz,
            case when v_pedido then 'pendente' else 'sem_pedido' end, case when v_pedido then now() end);
    return new;
end;
$$;

-- Quando o email da conta muda (confirmado com o código enviado para o email novo), o perfil acompanha.
create function public.seguir_email() returns trigger
    language plpgsql security definer set search_path = ''
as $$
begin
    update public.perfis set email = lower(new.email) where id = new.id;
    return new;
end;
$$;

create trigger seguir_email after update of email on auth.users
    for each row when (new.email is distinct from old.email) execute function public.seguir_email();

-- A pessoa muda o seu nome, o sistema e os avisos; nada mais.
create function public.atualizar_o_meu_perfil(p_nome text, p_sistema text, p_avisos boolean) returns void
    language plpgsql security definer set search_path = ''
as $$
declare
    v_nome text := public.nome_limpo(p_nome);
begin
    if auth.uid() is null then
        raise exception 'sem sessão';
    end if;
    if v_nome is null then
        raise exception 'o nome não pode ficar vazio';
    end if;
    if p_sistema not in ('mac', 'linux') then
        raise exception 'o sistema é mac ou linux';
    end if;
    update public.perfis set nome = v_nome, sistema = p_sistema, avisos = coalesce(p_avisos, true) where id = auth.uid();
end;
$$;

-- Pedir o acesso à beta: só de «sem_pedido» para «pendente». Um acesso revogado não se volta a pedir aqui (escreve-se ao dono).
create function public.pedir_acesso() returns text
    language plpgsql security definer set search_path = ''
as $$
declare
    v_estado text;
begin
    if auth.uid() is null then
        raise exception 'sem sessão';
    end if;
    update public.perfis set estado = 'pendente', pedido = now() where id = auth.uid() and estado = 'sem_pedido' returning estado into v_estado;
    if v_estado is null then
        select estado into v_estado from public.perfis where id = auth.uid();
    end if;
    return v_estado;
end;
$$;

revoke all on function public.atualizar_o_meu_perfil(text, text, boolean) from public, anon;
grant execute on function public.atualizar_o_meu_perfil(text, text, boolean) to authenticated;
revoke all on function public.pedir_acesso() from public, anon;
grant execute on function public.pedir_acesso() to authenticated;
revoke all on function public.seguir_email() from public, anon, authenticated;
revoke all on function public.nome_limpo(text) from public, anon, authenticated;
