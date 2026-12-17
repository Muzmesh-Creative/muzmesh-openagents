#!/bin/bash
# MuzMesh OpenAgents for Mac.  Install: curl -fsSL <raw>/main/install.sh | bash   Uninstall: ... | bash -s uninstall
set -e
PUB='MCowBQYDK2VwAyEAytyTKMHKwivZ8p1OVeLdUXKK5QeLjS0FphwyLZHdLzE='
RAW=https://raw.githubusercontent.com/usamasaleem/muzmesh-openagents
FEED=$RAW/feed/ui/latest.json
DIR="$HOME/.openagents/muzmesh"
PLIST="$HOME/Library/LaunchAgents/com.muzmesh.openagents.plist"
NODE="$HOME/.openagents/nodejs/node"; [ -x "$NODE" ] || NODE="$HOME/.openagents/nodejs/bin/node"
BUNDLES="$HOME/Library/Application Support/OpenAgents/workspace-bundles"
[ -x "$NODE" ] || { echo "Install OpenAgents and open it once first, then run this again."; exit 1; }
launchctl bootout "gui/$(id -u)/com.muzmesh.openagents" 2>/dev/null || true
if [ "$1" = uninstall ]; then
  [ -f "$DIR/muzmesh-update.mjs" ] && "$NODE" "$DIR/muzmesh-update.mjs" --uninstall
  launchctl unsetenv OPENAGENTS_WORKSPACE_BUNDLE_FEED || true
  launchctl unsetenv OPENAGENTS_WORKSPACE_BUNDLE_PUBLIC_KEY || true
  rm -f "$PLIST"; rm -rf "$DIR" "$BUNDLES"
  echo "Removed. Quit and reopen OpenAgents and you're back on the standard app."
  exit
fi
mkdir -p "$DIR" "$HOME/Library/LaunchAgents"
curl -fsSL "${MUZMESH_REF:-$RAW/main}/scripts/muzmesh-update.mjs" -o "$DIR/muzmesh-update.mjs"
"$NODE" "$DIR/muzmesh-update.mjs"
# forget a UI build left by the earlier hand-made patch
grep -q -- '-effort"' "$BUNDLES/state.json" 2>/dev/null && rm -rf "$BUNDLES"
cat > "$PLIST" <<PL
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
  <key>Label</key><string>com.muzmesh.openagents</string>
  <key>ProgramArguments</key><array><string>/bin/sh</string><string>-c</string>
    <string>launchctl setenv OPENAGENTS_WORKSPACE_BUNDLE_FEED $FEED; launchctl setenv OPENAGENTS_WORKSPACE_BUNDLE_PUBLIC_KEY $PUB; exec "$NODE" "$DIR/muzmesh-update.mjs"</string></array>
  <key>RunAtLoad</key><true/>
  <key>StartInterval</key><integer>1800</integer>
  <key>StandardOutPath</key><string>$DIR/update.log</string>
  <key>StandardErrorPath</key><string>$DIR/update.log</string>
</dict></plist>
PL
plutil -lint "$PLIST" >/dev/null
launchctl setenv OPENAGENTS_WORKSPACE_BUNDLE_FEED "$FEED"
launchctl setenv OPENAGENTS_WORKSPACE_BUNDLE_PUBLIC_KEY "$PUB"
launchctl bootstrap "gui/$(id -u)" "$PLIST" || echo "(it will start at your next login)"
echo "Done. Quit OpenAgents (Cmd+Q) and open it again. New features appear within a minute."
