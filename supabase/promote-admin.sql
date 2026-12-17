-- Run after the user has signed up and confirmed their email in Supabase Auth.
do $$
declare admin_id uuid;
begin
  select id into admin_id from auth.users
  where lower(email) = 'fisayomiariyo@gmail.com' and email_confirmed_at is not null;
  if admin_id is null then
    raise exception 'Create and confirm fisayomiariyo@gmail.com in Supabase Auth first.';
  end if;
  insert into public.portfolio_admins(user_id) values (admin_id)
  on conflict (user_id) do nothing;
end;
$$;
