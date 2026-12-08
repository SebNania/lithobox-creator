#!/bin/bash
# ============================================================================
# deploy.sh — publication de litho.3dprintland.fr (static, lftp FTPS)
# ----------------------------------------------------------------------------
# Usage :
#   ./deploy.sh --check     teste la connexion FTP et liste le docroot
#   ./deploy.sh             build (tsc + vite) puis miroir dist/ → docroot
#   ./deploy.sh --no-build  miroir sans rebuilder (dist/ déjà à jour)
#
# Le miroir est fait avec --delete : les anciens noms d'assets (hashés) sont
# retirés du serveur, sinon le docroot gonfle à chaque déploiement.
# --dry-run : miroir à blanc (liste ce qui changerait).
# ============================================================================
set -euo pipefail
cd "$(dirname "$0")"

CONF=".deploy/ftp.conf"
if [[ ! -f "$CONF" ]]; then
  echo "❌ $CONF introuvable. Copier .deploy/ftp.conf.example → .deploy/ftp.conf et le remplir." >&2
  exit 1
fi
# shellcheck disable=SC1090
source "$CONF"
: "${FTP_HOST:?FTP_HOST manquant}"
: "${FTP_USER:?FTP_USER manquant}"
: "${FTP_PASS:?FTP_PASS manquant}"
FTP_SCHEME="${FTP_SCHEME:-ftp}"          # o2switch = FTPS explicite (port 21)
DOCROOT="${DOCROOT:-}"                   # vide = racine du compte FTP

LFTP_SETTINGS=(
  "set ftp:ssl-force true"
  "set ftp:ssl-protect-data true"
  "set ssl:verify-certificate no"
  "set ssl:check-hostname no"
  "set net:max-retries 10"
  "set net:timeout 30"
  "set net:reconnect-interval-base 2"
  "set mirror:parallel-transfer-count 3"
)
LFTP_PRE=""
for _s in "${LFTP_SETTINGS[@]}"; do LFTP_PRE="${LFTP_PRE};${_s}"; done
LFTP_PRE="${LFTP_PRE#;}"

lftp_run() { lftp -u "$FTP_USER,$FTP_PASS" "$FTP_SCHEME://$FTP_HOST" -e "$LFTP_PRE;$1"; }

MODE="build"
DRY=""
case "${1:-}" in
  --check)
    lftp_run "pwd; ls -la; bye"
    exit 0 ;;
  --no-build) MODE="nobuild" ;;
  --dry-run)  DRY="--dry-run" ;;
  "")         ;;
  *) echo "option inconnue : $1" >&2; exit 2 ;;
esac

if [[ "$MODE" == "build" ]]; then
  echo "▸ build (tsc --noEmit && vite build)…"
  npm run build 2>&1 | tail -3
fi
[[ -d dist ]] || { echo "❌ dist/ absent — lancer npm run build" >&2; exit 1; }

echo "▸ miroir dist/ → ${FTP_HOST}:${DOCROOT:-/} ${DRY}"
# -x : ne PAS toucher à .well-known (validation HTTP-01 d'AutoSSL) ni à cgi-bin,
# que le miroir --delete supprimait au premier déploiement (vécu le 08/12/2026).
lftp_run "mirror -R --delete -x ^\\.well-known -x ^cgi-bin -x ^\\.htaccess --parallel=3 --verbose=1 $DRY dist/ ${DOCROOT:-/}; bye" 2>&1 | grep -vE "^(Total|Making|Transferring)" | tail -40

echo "▸ .htaccess (déposé depuis .deploy/htaccess, nom sans point dans le dépôt)"
lftp_run "cd ${DOCROOT:-/}; put .deploy/htaccess -o .htaccess; ls -la .htaccess; bye"

echo "✅ déployé. Vérifier : curl -sI https://litho.3dprintland.fr/"
