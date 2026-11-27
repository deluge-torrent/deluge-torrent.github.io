#!/usr/bin/env bash
# Deploy the latest released build of the site into the web root.
#
# Run on the web host, as a user that can write to the web root. Install it
# once by copying it there; it is not updated automatically.
#
# Settings, from the environment:
#   DEPLOY_WEBROOT  required, the directory the web server serves
#   DEPLOY_URL      where site.tar.gz and site.tar.gz.sha256 are downloaded from
#                   (default: the latest release of this repository)
#
#   server-deploy.sh          dry run, shows what would change
#   server-deploy.sh --go     deploy the latest release
set -euo pipefail

: "${DEPLOY_WEBROOT:?Set DEPLOY_WEBROOT to the directory the web server serves}"
url="${DEPLOY_URL:-https://github.com/deluge-torrent/deluge-torrent.github.io/releases/latest/download}"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

curl -fsSL --retry 3 -o "$work/site.tar.gz" "$url/site.tar.gz"
curl -fsSL --retry 3 -o "$work/site.tar.gz.sha256" "$url/site.tar.gz.sha256"
(cd "$work" && sha256sum --check --quiet site.tar.gz.sha256)

mkdir "$work/site"
tar -xzf "$work/site.tar.gz" -C "$work/site" --no-same-owner
[ -f "$work/site/index.html" ] || { echo "The build has no index.html." >&2; exit 1; }

# Compare by checksum, never delete, skip certbot's directory, force readable modes.
options=(-rlptcv --itemize-changes --exclude='.well-known/' --chmod=D755,F644)
if [ "${1:-}" != "--go" ]; then
    echo "Dry run: nothing is changed. Use --go to deploy."
    rsync "${options[@]}" --dry-run "$work/site/" "$DEPLOY_WEBROOT/"
    exit 0
fi

rsync "${options[@]}" "$work/site/" "$DEPLOY_WEBROOT/"
