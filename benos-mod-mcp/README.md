# BenOS Mods MCP

Lets your own AI (Claude Code, ChatGPT Codex, or any MCP client) make **BenOS Genesis mods**: full-OS themes that re-colour every app, the Dock, menus, windows and dialogs, in Light and Dark.

You only need Node 18+. No install, no dependencies.

> Easiest way: just ask **BenAI** in BenOS ("make me a sunset mod with frosted glass"). Use this MCP if you'd rather design with your own AI.

## Connect it

**Claude Code**

```bash
claude mcp add benos-mods -- node /full/path/to/benos-mod-mcp/server.js
```

**ChatGPT Codex** — add to `~/.codex/config.toml`:

```toml
[mcp_servers.benos-mods]
command = "node"
args = ["/full/path/to/benos-mod-mcp/server.js"]
```

## Use it

Ask your AI something like: *"Use the BenOS mods tools to make a cozy autumn mod with rounded windows."*

It will call:

| Tool | What it does |
|---|---|
| `benos_mod_guide` | Explains mods, the spec format and the readability rules (read first). |
| `benos_mod_derive` | Shows the palette the kit would derive from an accent colour, so the AI can tweak it. |
| `benos_mod_build` | Builds the finished `.mod.css` from a small spec, fixes text contrast automatically, saves it (default `~/Downloads`). |
| `benos_mod_check` | Checks a hand-written CSS file: strips unsafe parts and reports text contrast. |

Then in BenOS: **App Store → Mod Store → Import a mod** and pick the file. It is saved in your account; switch it on/off, export or remove it there.

## What a spec looks like

```json
{
  "name": "Sunset Glass",
  "accent": "#ff6a3d",
  "accent2": "#ff2d75",
  "style": { "glass": true, "font": "rounded", "radius": "20px" },
  "refract": true
}
```

Only `name` and `accent` are required. `style` options: `radius`, `dockRadius`, `menuRadius`, `font` (sans/serif/mono/rounded), `glass`, `outline` (`ink`), `glow`, `flat`, `iconFilter`, `wash`, `uppercaseTitles`. `dark` / `light` can override any derived palette colour. `refract: true` adds liquid-glass refraction (Chromium; other browsers keep the blur).

## Rules mods follow

- CSS only. No `@import`, no external `url()`, max 200 KB (BenOS strips and refuses the rest).
- Text must stay readable: 4.5:1 contrast in both Light and Dark. The kit fixes spec-built mods for you.

The theme maths lives in `modkit.js`, the same file BenAI uses inside BenOS.
