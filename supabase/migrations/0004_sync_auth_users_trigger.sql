-- Backfill existing auth.users into public.users
insert into public.users (id, email, display_name, role, status)
select
  id,
  coalesce(email, ''),
  coalesce(raw_user_meta_data ->> 'display_name', split_part(coalesce(email, 'user'), '@', 1)),
  coalesce(raw_app_meta_data ->> 'role', 'student'),
  coalesce(raw_app_meta_data ->> 'status', 'active')
from auth.users
on conflict (id) do update set
  email = excluded.email,
  display_name = excluded.display_name,
  role = excluded.role,
  status = excluded.status,
  updated_at = now();

-- Keep public.users automatically synced on new signups / metadata updates
create or replace function public.handle_auth_user_sync()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, display_name, role, status)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(coalesce(new.email, 'user'), '@', 1)),
    coalesce(new.raw_app_meta_data ->> 'role', 'student'),
    coalesce(new.raw_app_meta_data ->> 'status', 'active')
  )
  on conflict (id) do update set
    email = excluded.email,
    display_name = excluded.display_name,
    role = excluded.role,
    status = excluded.status,
    updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_auth_user_sync on auth.users;
create trigger on_auth_user_sync
  after insert or update on auth.users
  for each row execute function public.handle_auth_user_sync();
