-- Run this in Supabase SQL Editor (Dashboard → SQL Editor → New query)

create table if not exists chat_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_user_id_idx on chat_messages(user_id, created_at);

alter table chat_messages enable row level security;

-- Users can only see their own chat history
create policy "Users can view own chat messages"
  on chat_messages for select
  using (auth.uid() = user_id);

-- Inserts happen via the service-role key from the backend, so no insert policy
-- is needed for anon/authenticated roles — the service role bypasses RLS.
