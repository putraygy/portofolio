-- M5f: Orphan avatar cleanup RPC + pg_net email webhook trigger for contact_messages

create extension if not exists pg_net;

-- 1. Seed webhook shared secret in Supabase Vault idempotently
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'contact_webhook_secret') then
    perform vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'contact_webhook_secret',
      'Shared secret for contact_messages pg_net webhook to notify-contact-message'
    );
  end if;
end $$;

-- 2. service_role-only secret verifier for notify-contact-message Edge Function
create or replace function public.verify_contact_webhook_secret(p_secret text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_secret text;
begin
  if p_secret is null or char_length(p_secret) = 0 then
    return false;
  end if;

  select s.decrypted_secret
  into v_secret
  from vault.decrypted_secrets s
  where s.name = 'contact_webhook_secret'
  limit 1;

  if v_secret is null or char_length(v_secret) = 0 then
    return false;
  end if;

  return extensions.digest(p_secret, 'sha256') = extensions.digest(v_secret, 'sha256');
end;
$$;

revoke all on function public.verify_contact_webhook_secret(text) from public, anon, authenticated;
grant execute on function public.verify_contact_webhook_secret(text) to service_role;

-- 3. service_role-only orphan avatar checker (10-minute window, unreferenced)
create or replace function public.is_recent_orphan_avatar(p_object_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    p_object_path ~* '^avatars/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$'
    and exists (
      select 1
      from storage.objects o
      where o.bucket_id = 'guestbook-avatars'
        and o.name = p_object_path
        and o.created_at > now() - interval '10 minutes'
    )
    and not exists (
      select 1
      from public.guestbook_comments c
      where c.avatar_url is not null
        and c.avatar_url like '%/' || p_object_path
    );
$$;

revoke all on function public.is_recent_orphan_avatar(text) from public, anon, authenticated;
grant execute on function public.is_recent_orphan_avatar(text) to service_role;

-- 4. AFTER INSERT trigger on contact_messages firing pg_net POST to notify-contact-message
create or replace function public.trg_notify_contact_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text;
begin
  begin
    select s.decrypted_secret
    into v_secret
    from vault.decrypted_secrets s
    where s.name = 'contact_webhook_secret'
    limit 1;

    if v_secret is not null and char_length(v_secret) > 0 then
      perform net.http_post(
        url := 'https://jumivzuatzcytdhsnrcq.supabase.co/functions/v1/notify-contact-message',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-webhook-secret', v_secret
        ),
        body := jsonb_build_object(
          'type', 'INSERT',
          'table', 'contact_messages',
          'record', jsonb_build_object(
            'id', new.id,
            'name', new.name,
            'email', new.email,
            'message', new.message,
            'created_at', new.created_at
          )
        ),
        timeout_milliseconds := 5000
      );
    end if;
  exception when others then
    -- Never fail saving a contact message if webhook dispatch encounters an error
    null;
  end;

  return new;
end;
$$;

revoke all on function public.trg_notify_contact_message() from public, anon, authenticated;

drop trigger if exists contact_messages_after_insert_notify on public.contact_messages;
create trigger contact_messages_after_insert_notify
  after insert on public.contact_messages
  for each row
  execute function public.trg_notify_contact_message();
