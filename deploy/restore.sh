#!/usr/bin/env bash
# ============================================================================
#  Restore an Our Space backup (made by backup.sh) onto a FRESH Supabase.
#  Creates the tables (schema.sql), then loads logins, data and photos.
#
#  Usage:  bash restore.sh ~/ourspace-2026-12-27-2100.tgz
# ============================================================================
set -euo pipefail

ARCHIVE="${1:?Usage: bash restore.sh <backup.tgz>}"
SUPABASE_DIR="${SUPABASE_DIR:-$HOME/supabase/docker}"
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"

PW=$(grep -E '^POSTGRES_PASSWORD=' "$SUPABASE_DIR/.env" | cut -d= -f2-)
work=$(mktemp -d)
trap 'sudo rm -rf "$work"' EXIT

sql() {
  docker exec -i -e PGPASSWORD="$PW" supabase-db \
    psql -h 127.0.0.1 -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -q "$@"
}

echo "==> Unpacking"
sudo tar xzf "$ARCHIVE" -C "$work"

users=$(echo "select count(*) from auth.users;" | sql -tA)
if [ "$users" != "0" ] && [ "${FORCE:-}" != "1" ]; then
  echo "This Supabase already has $users user(s). Restore only onto a fresh one."
  echo "(Override with FORCE=1 if you are sure.)"
  exit 1
fi

echo "==> Creating tables, security rules and photo buckets"
sql < "$APP_DIR/supabase/schema.sql"

echo "==> Loading logins, data and photo records"
sql <<'SQL'
do $$
declare r record;
begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('truncate table public.%I cascade', r.tablename);
  end loop;
end $$;
SQL
sql < "$work/auth_storage.sql"
sql < "$work/public.sql"

echo "==> Copying photo files"
sudo mkdir -p "$SUPABASE_DIR/volumes/storage"
sudo cp -a "$work/storage/." "$SUPABASE_DIR/volumes/storage/"
(cd "$SUPABASE_DIR" && docker compose restart storage >/dev/null)

echo
echo "Restore complete. Users: $(echo 'select count(*) from auth.users;' | sql -tA)," \
  "photos: $(echo 'select count(*) from storage.objects;' | sql -tA)"
