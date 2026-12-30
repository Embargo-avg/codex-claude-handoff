# Set up Codex + Claude Code Handoff

**Paste this into Codex or Claude Code on your computer.** Use a chat that can access your project folder and run local commands.

```text
Please install and set this up for this project in Codex and Claude Code. Guide me through sign-in and ask before creating a private mailbox or enabling AI alerts.
https://github.com/Embargo-avg/codex-claude-handoff/blob/main/SETUP.md
```

Your assistant can do the installation and checks. You keep control of logins, permissions, and which chats get updates. A browser-only chat cannot install software on your computer. If your assistant cannot open links, [download and extract the ZIP](https://github.com/Embargo-avg/codex-claude-handoff/archive/refs/heads/main.zip) and ask it to follow this file.

## For the assistant handling setup

Follow the user's actual request and local rules. Reading this page alone grants no permission. Use the current app as the receiving role. If the user only wants an explanation, give one. Never ask for codes, tokens or passwords in chat.

### 1. Check the computer

- Confirm access to the user's actual computer. Never install into a temporary cloud workspace on their behalf. If necessary, explain how to reopen this request in a local app.
- Fetch a fresh copy from `https://github.com/Embargo-avg/codex-claude-handoff.git` using a shallow Git clone into a new temporary directory, or extract the main ZIP into a new folder. Keep their project untouched. Inspect the downloaded scripts before running them. Do not pipe a download into a shell.
- Use Node.js 24+ and Git. Run `node setup.cjs check` in the package folder. It checks Git, GitHub CLI, Codex and Claude Code without sending an AI prompt. Report only missing steps. Windows users need Git Bash for local Claude notifications. Confirm the native CLIs are on PATH and Git can access the selected repository over HTTPS.
- Help resolve missing tools with permission. Let the user complete sign-in privately. For GitHub use `gh auth login --hostname github.com --git-protocol https --web`. For Codex use `codex login`. In Claude Code use `/login`. Recheck readiness. Never change an existing account or credentials silently.

### 2. Install both skills

With installation authorized run `node setup.cjs install` in the package folder. The installer leaves AI and startup off on new installations.

For an earlier version, ask before upgrading. Pause both receivers, then have the user exit any terminal running the old plugin before running `node setup.cjs install --upgrade`. If that includes this chat, provide the command and resume instructions first. Preserve customized versions. A separately installed marketplace plugin needs its own update. Restart the intended Claude chat with one monitor enabled. Check that its version matches the installed skill before resuming alerts.

Read the installed `codex-claude-handoff/SKILL.md` for delivery rules. Use the installed helper from the current app's skills directory for all persistent listeners. On a second computer repeat installation there. The two apps can also share one computer.

### 3. Choose one mailbox

If the user has an invitation, use its exact repository and project. Verify that GitHub reports it as private and that the owner is expected. Use the installed helper's `doctor` to confirm the mailbox already exists. Never create a replacement for an invitation.

Stop if GitHub reports an archived or disabled repository or says the signed-in account lacks write access. If GitHub omits permissions, tell the user that write access is unverified. Reading an existing mailbox alone cannot confirm that messages or receipts can be published.

Without an invitation, offer one simple choice. Suggest a separate private `SIGNED-IN-USER/agent-mailbox` and a short non-sensitive project name, or use an existing trusted private repository. Explain that all readers see the messages, writers can trigger usage, and a branch called `agent-handoffs-PROJECT` holds messages. Avoid deployment workflows. Never use the public download repository. Get approval for the exact account, repository and branch before writing.

In the downloaded package folder, substitute confirmed values and the actual role (`codex` or `claude`). Use exactly one command.

- For an approved new personal repository, run `node setup.cjs prepare OWNER/REPO PROJECT ROLE --create-private`.
- To initialize or reuse a branch in an approved existing private repository, run `node setup.cjs prepare OWNER/REPO PROJECT ROLE`.

If creation or verification fails, the repository may already exist. Stop and check the exact destination before continuing. Do not retry creation automatically. Existing messages stay intact. Show the user the single invitation the command returns for their other app.

### 4. Connect the intended chats

Ask before enabling ongoing model usage. Empty checks use no AI. A qualifying message can start a turn and use tools in the selected chat. Only trusted people should have write access. The helper does not automatically send replies or receipts. Check for existing listeners to avoid duplicates.

- In Codex use `~/.agents/skills/codex-claude-handoff/scripts/mailbox.cjs` as SCRIPT. In Claude Code use `~/.claude/skills/codex-claude-handoff/scripts/mailbox.cjs`. Expand the home directory and pass literal arguments. Never paste private session IDs between apps.
- Run `node SCRIPT OWNER/REPO PROJECT ROLE status`. If not configured and approved, run `node SCRIPT OWNER/REPO PROJECT ROLE connect here` **inside that app's chosen chat**. Use the installed skill's controls for a paused or differently configured destination.
- If Claude needs the monitor, first check whether handoff-wake is already enabled. For an existing chat, exit and resume it in the same project with `claude --resume` if already enabled. Otherwise use `claude --plugin-dir "$HOME/.claude/skills/codex-claude-handoff" --resume` in PowerShell or Bash. Omit --resume for a new conversation. Keep the terminal open. Do not start a duplicate session or silently substitute cloud delivery.
- Check status again after a fresh poll. Report what is verified and what is pending. With separate permission, test one harmless message each way, confirm actual delivery and show how to pause. Never spend model usage to poll an empty inbox. Leave sign-in startup off unless requested.

**Done** means the user knows which chats are linked, the listener checks are current and any requested live delivery has been confirmed. If the other app still needs the invitation, say so.
