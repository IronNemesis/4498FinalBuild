-- All application data is accessed through authenticated server functions.
create table public.ccss_state (
 id text primary key default 'demo', revision bigint not null default 1,
 payload jsonb not null, updated_at timestamptz not null default now()
);
create table public.ccss_runs (
 id uuid primary key default gen_random_uuid(), lesson_id text not null,
 owner_id uuid not null references auth.users(id), status text not null default 'proposed',
 data jsonb not null, created_at timestamptz not null default now()
);
create table public.ccss_memory (
 id uuid primary key default gen_random_uuid(), text text not null check (length(text)<=1000),
 created_by uuid not null references auth.users(id), created_at timestamptz not null default now()
);
create table public.ccss_messages (
 id uuid primary key default gen_random_uuid(), kind text not null, text text not null,
 status text not null default 'draft', approved_by uuid references auth.users(id),
 provider_status integer, provider_id text, created_at timestamptz not null default now(), sent_at timestamptz
);
alter table public.ccss_state enable row level security;
alter table public.ccss_runs enable row level security;
alter table public.ccss_memory enable row level security;
alter table public.ccss_messages enable row level security;
revoke all on public.ccss_state, public.ccss_runs, public.ccss_memory, public.ccss_messages from anon, authenticated;
grant all on public.ccss_state, public.ccss_runs, public.ccss_memory, public.ccss_messages to service_role;
create or replace function public.ccss_commit(expected bigint, document jsonb) returns bigint
language plpgsql security invoker set search_path = '' as $$
declare next_revision bigint;
begin
 update public.ccss_state set payload=document, revision=revision+1, updated_at=now()
 where id='demo' and revision=expected returning revision into next_revision;
 if next_revision is null then raise exception 'Schedule changed. Refresh and try again.'; end if;
 return next_revision;
end $$;
revoke all on function public.ccss_commit(bigint,jsonb) from public, anon, authenticated;
grant execute on function public.ccss_commit(bigint,jsonb) to service_role;
create index ccss_runs_owner_created_idx on public.ccss_runs(owner_id,created_at desc);
create index ccss_messages_status_idx on public.ccss_messages(status);

-- Server-only secret reads. Credentials are provisioned separately, never in this file.
grant usage on schema vault to service_role;
grant select on vault.decrypted_secrets to service_role;
create function public.ccss_secret(secret_name text) returns text language sql security invoker set search_path='' as $$ select decrypted_secret from vault.decrypted_secrets where name=secret_name limit 1 $$;
revoke all on function public.ccss_secret(text) from public,anon,authenticated;
grant execute on function public.ccss_secret(text) to service_role;
create table public.ccss_ai_calls(id bigint generated always as identity primary key, at timestamptz not null default now());
alter table public.ccss_ai_calls enable row level security;
revoke all on public.ccss_ai_calls from anon,authenticated;
grant all on public.ccss_ai_calls to service_role;
grant usage,select on sequence public.ccss_ai_calls_id_seq to service_role;
create function public.ccss_take_ai_budget() returns void language plpgsql security invoker set search_path='' as $$ begin perform pg_advisory_xact_lock(4498); if (select count(*) from public.ccss_ai_calls where at>now()-interval '1 minute')>=8 or (select count(*) from public.ccss_ai_calls where at>now()-interval '1 day')>=100 then raise exception 'AI demo budget reached. Wait before retrying.'; end if; insert into public.ccss_ai_calls default values; end $$;
revoke all on function public.ccss_take_ai_budget() from public,anon,authenticated;
grant execute on function public.ccss_take_ai_budget() to service_role;
create table public.ccss_jobs(id text primary key, created_at timestamptz not null default now());
alter table public.ccss_jobs enable row level security;
revoke all on public.ccss_jobs from anon,authenticated;
grant all on public.ccss_jobs to service_role;

alter table public.ccss_messages add column approved_at timestamptz;
create function public.ccss_claim_message(message_id uuid, approver uuid, new_text text) returns boolean
language plpgsql security invoker set search_path='' as $$ declare claimed integer; begin
 perform pg_advisory_xact_lock(4499);
 if (select count(*) from public.ccss_messages where approved_at>now()-interval '1 minute' and status in ('sending','sent','unknown'))>=3
 or (select count(*) from public.ccss_messages where approved_at>now()-interval '1 day' and status in ('sending','sent','unknown'))>=10
 then raise exception 'GroupMe demo limit reached (3/minute, 10/day).'; end if;
 update public.ccss_messages set status='sending',text=new_text,approved_by=approver,approved_at=now() where id=message_id and status='draft';
 get diagnostics claimed=row_count; return claimed=1;
end $$;
revoke all on function public.ccss_claim_message(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.ccss_claim_message(uuid,uuid,text) to service_role;
