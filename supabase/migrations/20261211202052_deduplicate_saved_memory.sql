-- Preserve duplicate rows for historical evidence; use one active preference per normalized text.
alter table public.ccss_memory add column archived_at timestamptz;
with ranked as (
 select id,row_number() over(partition by lower(btrim(regexp_replace(text,'[[:space:]]+',' ','g'))) order by created_at,id) as n
 from public.ccss_memory
)
update public.ccss_memory m set archived_at=now() from ranked r where m.id=r.id and r.n>1;
create unique index ccss_memory_active_text_key
on public.ccss_memory ((lower(btrim(regexp_replace(text,'[[:space:]]+',' ','g'))))) where archived_at is null;
create function public.ccss_save_memory(content text, actor uuid) returns uuid
language plpgsql security invoker set search_path='' as $$
declare saved uuid;
begin
 insert into public.ccss_memory(text,created_by) values(btrim(regexp_replace(content,'[[:space:]]+',' ','g')),actor)
 on conflict ((lower(btrim(regexp_replace(text,'[[:space:]]+',' ','g'))))) where archived_at is null
 do update set text=ccss_memory.text returning id into saved;
 return saved;
end $$;
revoke all on function public.ccss_save_memory(text,uuid) from public,anon,authenticated;
grant execute on function public.ccss_save_memory(text,uuid) to service_role;
