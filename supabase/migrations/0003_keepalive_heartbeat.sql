-- Maple Jar: Keepalive schreibt einen Herzschlag in eine eigene Tabelle.
-- Voraussetzung: 0001_init.sql und 0002_keepalive.sql sind eingespielt. Idempotent, kann wiederholt ausgeführt werden.
--
-- Grund: Nach der Supabase-Doku gilt ein Free-Projekt als inaktiv, wenn es eine Woche lang nicht genug
-- Datenbank-Aktivität bekommt. `select 1` aus 0002 fasst keine Tabelle an; das Projekt wurde trotz erfolgreicher
-- Aufrufe pausiert. Jetzt aktualisiert jeder Aufruf genau eine Zeile (echte Schreib-Transaktion).
--
-- Die Tabelle enthält nur einen Zeitstempel, keine Haushaltsdaten. RLS ist aktiv, es gibt keine Richtlinien und
-- keine Tabellenrechte für anon oder authenticated: Niemand außer der Funktion liest oder schreibt sie.
create table if not exists public.keepalive_heartbeat (
  id boolean primary key default true check (id),
  beat_at timestamptz not null default now()
);
alter table public.keepalive_heartbeat enable row level security;
revoke all on table public.keepalive_heartbeat from public, anon, authenticated;

-- `security definer`: anon hat keine Tabellenrechte, die Funktion schreibt mit den Rechten ihres Eigentümers.
-- Sie nimmt keine Parameter und schreibt nur diese eine feste Zeile. Leerer `search_path`, alle Namen voll qualifiziert.
-- `volatile` (Standard bei plpgsql), weil sie schreibt.
create or replace function public.keepalive()
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  insert into public.keepalive_heartbeat (id, beat_at)
  values (true, pg_catalog.now())
  on conflict (id) do update set beat_at = excluded.beat_at;
  return 1;
end;
$$;

revoke all on function public.keepalive() from public, anon, authenticated;
grant execute on function public.keepalive() to anon, authenticated;
