# Tapster agent for MCP clients (gnomcp)

The web app has its own agent (`web/api/agent.ts`). This folder is the same idea for coding agents such as Claude Code, Cursor or Codex, using [gnomcp](https://github.com/gnoverse/gno-mcp), the gno.land MCP server.

What it adds:
- **Scan** any realm: registry attestation, on-chain Tapster score, or a source read for HONEYPOT patterns with the exact lines.
- **Prepare** a clean launch: symbol check on chain, a simulated `LaunchToken`, then a signing path for the user (Adena in the web app, or `gnokey`). The agent never broadcasts and never touches keys.

## Setup

1. Install gnomcp (see its README) so the `gnomcp` binary is on your PATH. Read the install script before running it.
2. This repo's `.mcp.json` registers it for Claude Code. Other clients: add a stdio server with command `gnomcp`, no arguments.
3. Load the skill: copy `agent/skills/tapster` into your client's skills folder (Claude Code: `.claude/skills/tapster`), or point the agent at `agent/skills/tapster/SKILL.md`.
4. Ask, for example:
   - "Is gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/samples/mooncat safe?"
   - "Score $TAPX on Tapster."
   - "Prepare a Tapster launch: Moon Cat, MCAT, 2% tax, no first buy."

The skill connects gnomcp to Onyx (`gno_connect` → `gno_profile_add`), because Onyx is not one of its built-in profiles.
