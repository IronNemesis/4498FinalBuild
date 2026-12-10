-- Run once after deploying scheduling-api. Uses a Vault secret, never a hard-coded credential.
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;
select vault.create_secret(gen_random_uuid()::text,'CCSS_CRON_SECRET','CCSS scheduled server checks')
where not exists(select 1 from vault.secrets where name='CCSS_CRON_SECRET');
select cron.schedule('ccss-scheduling-check','* * * * *',$job$
 select net.http_post(
  url:='https://teebvkswkdbjzihfivjr.supabase.co/functions/v1/scheduling-api',
  headers:=jsonb_build_object('Content-Type','application/json','x-cron-secret',
    (select decrypted_secret from vault.decrypted_secrets where name='CCSS_CRON_SECRET' limit 1)),
  body:='{"action":"tick"}'::jsonb
 );
$job$);
