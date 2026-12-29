-- Lets the database call the push function. Change the address if you move to another project.
create extension if not exists pg_net with schema extensions;
insert into private.settings (push_url)
values ('https://tdfbwosfbvqmhokrgkhc.supabase.co/functions/v1/push')
on conflict (one) do update set push_url = excluded.push_url;
