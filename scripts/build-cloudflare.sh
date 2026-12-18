#!/usr/bin/env bash
# Build the MkDocs site and merge static assets from deluge-torrent.org/htdocs/
# for Cloudflare Workers deployment.
set -euo pipefail

if ! command -v mkdocs >/dev/null 2>&1; then
    pip install --quiet -r requirements.txt
fi

NO_MKDOCS_2_WARNING=1 mkdocs build

# Merge hand-maintained static assets (header CSS/HTML, images, JS), excluding
# Apache/PHP files that are handled by the Worker or unused on Cloudflare.
shopt -s dotglob
for entry in deluge-torrent.org/htdocs/*; do
    name="$(basename "$entry")"
    case "$name" in
        .htaccess|test-port.php|test_port.php) continue ;;
    esac
    cp -a "$entry" site/
done
