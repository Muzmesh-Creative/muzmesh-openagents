# MuzMesh OpenAgents

[OpenAgents](https://github.com/openagents-org/openagents) plus our own additions. You keep getting every OpenAgents update.

## Install (once)

Install the normal OpenAgents app and open it once. Then:

**Mac** (open Terminal, paste, press Enter):

```
curl -fsSL https://raw.githubusercontent.com/usamasaleem/muzmesh-openagents/main/install.sh | bash
```

**Windows** (open PowerShell, paste, press Enter):

```
irm https://raw.githubusercontent.com/usamasaleem/muzmesh-openagents/main/install.ps1 | iex
```

Then quit OpenAgents and open it again.

## Uninstall

**Mac:** `curl -fsSL https://raw.githubusercontent.com/usamasaleem/muzmesh-openagents/main/install.sh | bash -s uninstall`

**Windows:** `$env:MUZMESH_UNINSTALL=1; irm https://raw.githubusercontent.com/usamasaleem/muzmesh-openagents/main/install.ps1 | iex`

## What we've added

1. **Reasoning effort**: pick Low, Medium, High and more for Claude Code and Codex agents, under Model in Agent settings.

## How it works

- `patches/` holds our additions, one numbered patch per feature (`ui/` for screens, `connector/` for how agents run).
- Every hour GitHub Actions checks for a new OpenAgents release. If there is one, it applies our patches, builds, signs the result and publishes it to the `feed` branch.
- If a patch no longer applies or the build fails, nothing is published and an issue is opened.
- UI updates reach the app through its own signed update mechanism. Agent runtime patches are applied by a small script that runs every 30 minutes and take effect the next time the app is opened.
- To roll back a feature, revert its commit on `main`. A new build is published automatically.

OpenAgents is Apache 2.0 licensed. This project is not affiliated with OpenAgents.
