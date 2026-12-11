-- Keep the old demo intact. New presentation and practice schedules get separate aggregates.
alter table public.ccss_runs add column workspace text not null default 'demo';
create table public.ccss_preferences (
 id uuid primary key default gen_random_uuid(), workspace text not null, text text not null check(length(text)<=1000),
 created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),archived_at timestamptz
);
alter table public.ccss_preferences enable row level security;
revoke all on public.ccss_preferences from anon,authenticated;
grant all on public.ccss_preferences to service_role;
insert into public.ccss_preferences(id,workspace,text,created_by,created_at,archived_at)
select id,'demo',text,created_by,created_at,archived_at from public.ccss_memory;
alter table public.ccss_messages add column workspace text not null default 'demo';
alter table public.ccss_messages add column context jsonb;
create index ccss_runs_workspace_idx on public.ccss_runs(workspace, created_at desc);
create index ccss_messages_workspace_idx on public.ccss_messages(workspace, created_at desc);
create unique index ccss_preferences_active_text_key on public.ccss_preferences
(workspace, (lower(btrim(regexp_replace(text,'[[:space:]]+',' ','g'))))) where archived_at is null;
create function public.ccss_save_preference(workspace_id text, content text, actor uuid) returns uuid
language plpgsql security invoker set search_path='' as $$
declare saved uuid;
begin
 insert into public.ccss_preferences(workspace,text,created_by) values(workspace_id,btrim(regexp_replace(content,'[[:space:]]+',' ','g')),actor)
 on conflict (workspace,(lower(btrim(regexp_replace(text,'[[:space:]]+',' ','g'))))) where archived_at is null
 do update set text=ccss_preferences.text returning id into saved;
 return saved;
end $$;
revoke all on function public.ccss_save_preference(text,text,uuid) from public,anon,authenticated;
grant execute on function public.ccss_save_preference(text,text,uuid) to service_role;
create function public.ccss_commit_workspace(workspace_id text, expected bigint, document jsonb) returns bigint
language plpgsql security invoker set search_path='' as $$
declare next_revision bigint;
begin
 update public.ccss_state set payload=document,revision=revision+1,updated_at=now()
 where id=workspace_id and revision=expected returning revision into next_revision;
 if next_revision is null then raise exception 'Schedule changed. Refresh and try again.'; end if;
 return next_revision;
end $$;
revoke all on function public.ccss_commit_workspace(text,bigint,jsonb) from public,anon,authenticated;
grant execute on function public.ccss_commit_workspace(text,bigint,jsonb) to service_role;
create table public.ccss_work (
 id uuid primary key default gen_random_uuid(), workspace text not null, lesson_id text not null,
 lesson_version integer not null, status text not null default 'pending', attempts integer not null default 0,
 claim_token uuid, run_id uuid references public.ccss_runs(id), error text,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(workspace, lesson_id, lesson_version), check(status in ('pending','processing','ready','failed','stale','rejected'))
);
alter table public.ccss_work enable row level security;
revoke all on public.ccss_work from anon,authenticated;
grant all on public.ccss_work to service_role;
create index ccss_work_pending_idx on public.ccss_work(workspace,status,created_at);
create function public.ccss_claim_work(workspace_id text) returns setof public.ccss_work
language plpgsql security invoker set search_path='' as $$
begin
 return query update public.ccss_work set status='processing', attempts=attempts+1,claim_token=gen_random_uuid(),updated_at=now()
 where id=(select id from public.ccss_work where workspace=workspace_id and attempts<3
 and (status='pending' or (status='processing' and updated_at<now()-interval '3 minutes') or (status='failed' and updated_at<now()-interval '5 minutes'))
 order by created_at limit 1 for update skip locked) returning *;
end $$;
revoke all on function public.ccss_claim_work(text) from public,anon,authenticated;
grant execute on function public.ccss_claim_work(text) to service_role;
create function public.ccss_claim_reviewed_message(message_id uuid, approver uuid,new_text text,workspace_id text,expected bigint) returns boolean
language plpgsql security invoker set search_path='' as $$
declare claimed integer;
begin
 perform pg_advisory_xact_lock(4499);
 perform 1 from public.ccss_state where id=workspace_id and revision=expected for share;
 if not found then raise exception 'Schedule changed before delivery. Review again.'; end if;
 if (select count(*) from public.ccss_messages where approved_at>now()-interval '1 minute' and status in ('sending','sent','unknown'))>=3
 or (select count(*) from public.ccss_messages where approved_at>now()-interval '1 day' and status in ('sending','sent','unknown'))>=10
 then raise exception 'GroupMe demo limit reached (3/minute, 10/day).'; end if;
 update public.ccss_messages set status='sending',text=new_text,approved_by=approver,approved_at=now()
 where id=message_id and workspace=workspace_id and status='draft';
 get diagnostics claimed=row_count; return claimed=1;
end $$;
revoke all on function public.ccss_claim_reviewed_message(uuid,uuid,text,text,bigint) from public,anon,authenticated;
grant execute on function public.ccss_claim_reviewed_message(uuid,uuid,text,text,bigint) to service_role;
-- Concurrent preview/nightly requests cannot duplicate a live digest part.
create unique index ccss_summary_live_part_key on public.ccss_messages
(workspace,(context->>'day'),(md5(context->>'signature')),(context->>'part'))
where kind='summary' and status in ('draft','sending','sent','unknown');
