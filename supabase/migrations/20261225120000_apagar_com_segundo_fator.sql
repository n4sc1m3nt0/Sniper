-- R543 (D468): apagar a conta pede o segundo fator a quem o tem. O Worker já o confere em `DELETE /api/conta`, mas a função também se
-- pode chamar diretamente pela API do Supabase, e uma sessão só com a palavra-passe (aal1) chegava para apagar tudo.
create or replace function public.apagar_a_minha_conta() returns void
    language plpgsql security definer set search_path = ''
as $$
begin
    if auth.uid() is null then
        raise exception 'sem sessão';
    end if;
    if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2'
       and exists (select 1 from auth.mfa_factors where user_id = auth.uid() and status = 'verified') then
        raise exception 'confirma o segundo fator primeiro';
    end if;
    delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.apagar_a_minha_conta() from public, anon;
grant execute on function public.apagar_a_minha_conta() to authenticated;
