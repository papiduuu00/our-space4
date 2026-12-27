#!/usr/bin/env bash
# ============================================================================
#  Back up EVERYTHING of Our Space into one file: database rows (incl. the
#  two logins), photo files, and the Supabase settings (.env).
#
#  Works on the old (Hetzner) server for the move, and on the new server for
#  regular backups.   Usage:  bash backup.sh
#  Result: ~/backups/ourspace-YYYY-MM-DD-HHMM.tgz  (keeps the newest 14)
# ============================================================================
set -euo pipefail

SUPABASE_DIR="${SUPABASE_DIR:-$HOME/supabase/docker}"
OUT_DIR="${OUT_DIR:-$HOME/backups}"
KEEP="${KEEP:-14}"

PW=$(grep -E '^POSTGRES_PASSWORD=' "$SUPABASE_DIR/.env" | cut -d= -f2-)
stamp=$(date +%F-%H%M)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$OUT_DIR"

dump() {
  docker exec -e PGPASSWORD="$PW" supabase-db \
    pg_dump -h 127.0.0.1 -U supabase_admin -d postgres \
    --data-only --disable-triggers --no-owner --no-privileges "$@"
}

echo "==> Dumping database"
dump --schema=public > "$work/public.sql"
dump -t auth.users -t auth.identities -t storage.objects > "$work/auth_storage.sql"

# Which Supabase version made this (restore onto the same one for safety).
git -C "$SUPABASE_DIR/.." rev-parse HEAD > "$work/supabase-commit.txt" 2>/dev/null \
  || echo "unknown" > "$work/supabase-commit.txt"
cp "$SUPABASE_DIR/.env" "$work/supabase.env"

echo "==> Packing database + photos"
file="$OUT_DIR/ourspace-$stamp.tgz"
sudo tar czf "$file" -C "$work" . -C "$SUPABASE_DIR/volumes" storage
sudo chown "$(id -u):$(id -g)" "$file"
chmod 600 "$file"

# Rotate old backups.
ls -1t "$OUT_DIR"/ourspace-*.tgz 2>/dev/null | tail -n +"$((KEEP + 1))" | xargs -r rm --

echo "Backup ready: $file ($(du -h "$file" | cut -f1))"
