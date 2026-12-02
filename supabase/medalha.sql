-- Sobreviva a Curitiba! — medalha no placar para quem plantou todas as árvores (salvou a cidade).
-- Rode este arquivo uma vez no SQL Editor do Supabase, depois de servidor.sql.
-- Enquanto não rodar, o jogo continua funcionando: o placar só aparece sem as medalhas.

alter table public.placar add column if not exists salvou boolean not null default false;

-- a função antiga (3 parâmetros) sai para não haver duas com o mesmo nome; a nova aceita as chamadas antigas
drop function if exists public.enviar_placar(text, uuid, text);

create or replace function public.enviar_placar(p_codigo text, p_id uuid, p_nome text, p_salvou boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare pt partida;
begin
  select * into pt from partida where id = p_id and codigo = p_codigo for update;
  if not found or pt.fim is null or pt.no_placar or pt.km < 0.2 then raise exception 'partida inválida'; end if;
  if char_length(btrim(p_nome)) not between 2 and 16 then raise exception 'apelido inválido'; end if;
  -- a medalha é informada pelo jogo; o servidor só aceita em partidas longas o bastante para plantar 20 árvores
  -- (cada saco de sementes aparece a 700 m ou mais do anterior)
  insert into placar (nome, km, pontos, salvou) values (btrim(p_nome), pt.km, pt.pontos, coalesce(p_salvou, false) and pt.km >= 13);
  update partida set no_placar = true where id = p_id;
end $$;

revoke all on function public.enviar_placar(text, uuid, text, boolean) from public;
grant execute on function public.enviar_placar(text, uuid, text, boolean) to anon;
