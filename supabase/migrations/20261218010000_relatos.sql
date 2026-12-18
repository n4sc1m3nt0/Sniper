-- R526 (item 12): os relatos de problemas dos beta testers, com rascunhos. Cada tester escreve no portal (/conta), guarda rascunhos e
-- envia quando quiser; o dono vê-os no /dev e marca-os como vistos.
--
-- Regras (RLS): cada pessoa lê só os seus relatos; o dono (e_admin: papel admin e segundo fator) lê todos e só muda o estado. Os testers
-- nunca escrevem diretamente na tabela: escrevem pelas três funções abaixo, que confirmam a sessão e só mexem nos rascunhos da própria pessoa.

create table public.relatos (
    id uuid primary key default gen_random_uuid(),
    autor uuid not null references auth.users (id) on delete cascade,
    titulo text not null default '' check (char_length(titulo) <= 120),
    texto text not null default '' check (char_length(texto) <= 8000),
    estado text not null default 'rascunho' check (estado in ('rascunho', 'enviado', 'visto')),
    criado timestamptz not null default now(),
    atualizado timestamptz not null default now(),
    enviado timestamptz
);

create index relatos_autor on public.relatos (autor);

alter table public.relatos enable row level security;

revoke all on table public.relatos from anon;
revoke insert, update, delete, truncate on table public.relatos from authenticated;
grant select on table public.relatos to authenticated;
grant update (estado) on table public.relatos to authenticated;

create policy "cada um le os seus relatos" on public.relatos
    for select to authenticated using ((select auth.uid()) = autor);

create policy "o dono le todos os relatos" on public.relatos
    for select to authenticated using ((select public.e_admin()));

create policy "o dono marca os relatos" on public.relatos
    for update to authenticated using ((select public.e_admin())) with check ((select public.e_admin()));

-- Cria (p_id nulo) ou muda um rascunho da própria pessoa; devolve o id. No máximo 20 rascunhos por pessoa.
create function public.guardar_rascunho(p_id uuid, p_titulo text, p_texto text) returns uuid
    language plpgsql security definer set search_path = ''
as $$
declare
    v_id uuid;
begin
    if auth.uid() is null then
        raise exception 'sem sessão';
    end if;
    if p_id is null then
        if (select count(*) from public.relatos where autor = auth.uid() and estado = 'rascunho') >= 20 then
            raise exception 'já tens 20 rascunhos: envia ou apaga algum';
        end if;
        insert into public.relatos (autor, titulo, texto) values (auth.uid(), coalesce(p_titulo, ''), coalesce(p_texto, ''))
            returning id into v_id;
        return v_id;
    end if;
    update public.relatos set titulo = coalesce(p_titulo, ''), texto = coalesce(p_texto, ''), atualizado = now()
        where id = p_id and autor = auth.uid() and estado = 'rascunho'
        returning id into v_id;
    if v_id is null then
        raise exception 'esse rascunho já não existe ou já foi enviado';
    end if;
    return v_id;
end;
$$;

-- Envia um rascunho da própria pessoa (precisa de título e de texto).
create function public.enviar_relato(p_id uuid) returns void
    language plpgsql security definer set search_path = ''
as $$
begin
    if auth.uid() is null then
        raise exception 'sem sessão';
    end if;
    update public.relatos set estado = 'enviado', enviado = now(), atualizado = now()
        where id = p_id and autor = auth.uid() and estado = 'rascunho' and char_length(titulo) > 0 and char_length(texto) > 0;
    if not found then
        raise exception 'só se envia um rascunho teu com título e texto';
    end if;
end;
$$;

-- Apaga um rascunho da própria pessoa (os enviados ficam).
create function public.apagar_rascunho(p_id uuid) returns void
    language plpgsql security definer set search_path = ''
as $$
begin
    if auth.uid() is null then
        raise exception 'sem sessão';
    end if;
    delete from public.relatos where id = p_id and autor = auth.uid() and estado = 'rascunho';
end;
$$;

revoke all on function public.guardar_rascunho(uuid, text, text) from public, anon;
revoke all on function public.enviar_relato(uuid) from public, anon;
revoke all on function public.apagar_rascunho(uuid) from public, anon;
grant execute on function public.guardar_rascunho(uuid, text, text) to authenticated;
grant execute on function public.enviar_relato(uuid) to authenticated;
grant execute on function public.apagar_rascunho(uuid) to authenticated;
