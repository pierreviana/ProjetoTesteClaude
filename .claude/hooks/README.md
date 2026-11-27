# Hooks — Real Enforcement (not just instructions in text)

## Why this exists

Every rule written as prose in CLAUDE.md or in the `agent_docs/` files
is **context**, not **enforcement**. Even in caps with "ALWAYS" or
"NEVER," the AI can still skip the rule under context pressure — it's a
strong suggestion, not a hard gate.

Hooks are different: they're real shell commands, triggered
automatically by Claude Code lifecycle events. They run **regardless of
what the AI decides to do**.

## What this hook does

Runs **before** any commit (`PreToolUse` event, triggered when the bash
tool tries to run `git commit`), runs lint and type-check, and **blocks
the commit if anything fails**.

## Setup — already filled in for Next.js/TypeScript

Create (or edit) `.claude/settings.json` at the project root:

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          {
            "type": "command",
            "command": "if echo \"$CLAUDE_TOOL_INPUT\" | grep -q 'git commit'; then npm run lint && npx tsc --noEmit || exit 1; fi"
          }
        ]
      }
    ]
  }
}
```

If the project uses Biome instead of ESLint, swap `npm run lint` for
`npx biome check .`. If it uses pnpm/yarn, swap `npm run` for the
equivalent.

## This is just the start

This is **one** hook, on the most critical event (pre-commit). The full
hooks system (multiple events, custom slash commands, subagent
orchestration) is out of scope for this kit — covered in the advanced
guide (upsell).
