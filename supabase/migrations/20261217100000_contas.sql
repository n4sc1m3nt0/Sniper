-- R521 (D431): as contas dos beta testers no Supabase. Os downloads continuam na Cloudflare: a chave de cada tester gera-se no
-- Worker (`POST /api/conta/chave`) e só o sha256 dela vai para a D1 do site. Aqui ficam o perfil, o estado e os canais.
--
-- Regras (RLS): cada pessoa lê só o seu perfil e não o pode alterar (o estado e os canais são do dono). O dono é quem tem
-- `app_metadata.papel = 'admin'` (só a chave secreta o escreve) e uma sessão com o segundo fator (aal2); só ele lê e muda todos.

create table public.perfis (
    id uuid primary key references auth.users (id) on delete cascade,
    email text not null,
    sistema text not null check (sistema in ('mac', 'linux')),
    estado text not null default 'pendente' check (estado in ('pendente', 'aprovado', 'revogado')),
    canais text[] not null default array['beta']::text[] check (canais <@ array['beta', 'nightly']::text[] and 'beta' = any (canais)),
    consentimento timestamptz not null,
    criado timestamptz not null default now(),
    aprovado timestamptz
);

alter table public.perfis enable row level security;

-- Ninguém de fora lê nada; quem tem sessão só o que as regras deixam, e nunca escreve diretamente.
revoke all on table public.perfis from anon;
revoke insert, update, delete, truncate on table public.perfis from authenticated;
grant select on table public.perfis to authenticated;
grant update (estado, canais, aprovado) on table public.perfis to authenticated;

-- O dono: papel admin, escrito só pela chave secreta, e sessão com o segundo fator.
create function public.e_admin() returns boolean
    language sql stable security invoker set search_path = ''
as $$
    select coalesce((auth.jwt() -> 'app_metadata' ->> 'papel') = 'admin', false)
       and coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
$$;

create policy "cada um le o seu perfil" on public.perfis
    for select to authenticated using ((select auth.uid()) = id);

create policy "o dono le todos" on public.perfis
    for select to authenticated using ((select public.e_admin()));

create policy "o dono muda o estado e os canais" on public.perfis
    for update to authenticated using ((select public.e_admin())) with check ((select public.e_admin()));

-- Uma conta nova (pela inscrição em /testers) nasce com o perfil pendente. Sem o consentimento da nota de privacidade, ou com um
-- sistema que não existe, a conta não se cria.
create function public.criar_perfil() returns trigger
    language plpgsql security definer set search_path = ''
as $$
begin
    if coalesce(new.raw_user_meta_data ->> 'consentimento', '') = '' then
        raise exception 'sem o consentimento da nota de privacidade';
    end if;
    insert into public.perfis (id, email, sistema, consentimento)
    values (new.id, lower(new.email), new.raw_user_meta_data ->> 'sistema', (new.raw_user_meta_data ->> 'consentimento')::timestamptz);
    return new;
end;
$$;

create trigger criar_perfil after insert on auth.users
    for each row execute function public.criar_perfil();

-- Sair da beta: a pessoa apaga a sua própria conta (o perfil vai atrás, em cascata). A chave na D1 revoga-a o Worker antes.
create function public.apagar_a_minha_conta() returns void
    language plpgsql security definer set search_path = ''
as $$
begin
    if auth.uid() is null then
        raise exception 'sem sessão';
    end if;
    delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.apagar_a_minha_conta() from public, anon;
grant execute on function public.apagar_a_minha_conta() to authenticated;
revoke all on function public.criar_perfil() from public, anon, authenticated;
