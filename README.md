# Codex + Claude Code Handoff

Get updates in your chosen Codex chat and an open local Claude Code terminal. A small listener checks a private GitHub mailbox. Only new, eligible messages can trigger an AI turn. The two apps can use different computers. Your code can stay in any project folder, even one without Git.

**Preview 0.3.0** · No extra npm packages · No Claude cloud session required

## Start with one link

Copy this into **Codex or Claude Code on your computer**. Start in the project you want to use. The assistant can check your tools, install both skills and give you an invitation for the other chat.

```text
Please set this up for me in Codex and Claude Code. Walk me through login and ask before creating a private mailbox or enabling AI alerts.
https://github.com/Embargo-avg/codex-claude-handoff/blob/main/SETUP.md
```

[Open the setup guide](SETUP.md) · [Download the ZIP](https://github.com/Embargo-avg/codex-claude-handoff/archive/refs/heads/main.zip)

The app needs local file and terminal access. Keep the selected Claude terminal open for live updates. Empty checks use no AI. Real updates can use your subscription.

## Manual installation

Before you begin, have a separate **private** GitHub repository with a README for your messages. The public repository contains the software only. Use Node.js 24 or newer, Git, GitHub CLI (`gh`), current native Codex and Claude Code command-line apps, and Git Bash on Windows.

1. [Download the ZIP](https://github.com/Embargo-avg/codex-claude-handoff/archive/refs/heads/main.zip) and extract it. Review the code before installing. Open PowerShell or Bash in the folder containing `install-handoff.cjs`.
2. Run the command below on each computer. It installs the user skill for both apps, verifies both copies and leaves startup and login settings alone.

```sh
node install-handoff.cjs
```

Prefer guided installation? Open the extracted folder in Codex and follow [Start here](START-HERE-handoff.txt).

Sign in to the apps you use. Git needs HTTPS access to your private mailbox. Automatic checks and all mailbox writes also require GitHub CLI sign-in. Check with `gh auth status` and use `gh auth login` if needed. The [Claude plugin monitor](https://code.claude.com/docs/en/plugins/components#monitors) is experimental and requires an interactive Claude Code terminal. A standalone desktop chat or a one-off print command cannot receive this kind of notification.

## Link your chats

**In a fresh Codex chat**, type `$` and search for `codex-claude-handoff`. Some versions show the full name `handoff-wake:codex-claude-handoff`. Select the matching skill and paste this.

> Set up a private mailbox for this project. I want updates in this exact Codex chat and my existing local Claude Code terminal. Ask one question at a time. Confirm the destination and usage with me before enabling anything. Give me the exact invitation to paste into Claude.

Choose a **separate private GitHub repository** with a README, trusted collaborators only, and no automatic deployments. Never use the public skill repository as your mailbox. Both apps use the same project name. Each project gets a separate branch named `agent-handoffs-PROJECT`. GitHub stores the messages and can identify the sending account.

**Keep your mailbox private.** Before creating a mailbox branch, sending a message or posting a receipt, the helper checks that GitHub still identifies the exact destination as private. If verification fails, the helper stops. Changing visibility later can expose the entire message history.

**In your project folder**, check whether Claude Code already lists handoff-wake as enabled. If so, use `claude --resume` to reopen the chat. Otherwise exit the old session and run the command below to select that existing conversation.

```sh
claude --plugin-dir "$HOME/.claude/skills/codex-claude-handoff" --resume
```

For a new chat, omit `--resume`. Paste the invitation Codex gave you. Ask Claude to verify a recent successful check and that the listener is running. Use one chat per project and one receiver per role, even across multiple devices. If a mailbox already exists, review prior mail first. Old messages are skipped when first connecting.

**Optional Claude Code marketplace install.** After installing the skills, you can load the monitor automatically instead of passing `--plugin-dir`. Review permissions first, then run these commands inside Claude Code. Use only one copy of the monitor. After installation restart with `claude --resume`.

```text
/plugin marketplace add Embargo-avg/codex-claude-handoff
/plugin install handoff-wake@codex-claude-handoffs
```

## Try it

Ask Codex to send one harmless report with a unique word. Expect a notification in the linked Claude chat after roughly 10–25 seconds on a fast connection. Confirm the word there. Ask Claude to send one distinct reply and confirm it appears in Codex. These tests can use your subscription. A queue confirmation alone does not prove the message was read.

The listener sends references, not raw mailbox text, to the chat. Your assistant may ask for read access to summarize a message. No automatic external replies, receipts or project changes are built in. The existing session keeps its normal tools and permissions. **Keep the sender trusted.** A notification can start an AI turn and the assistant may need more than one model call to read a report.

## Daily use

- Empty polls run locally using Git and GitHub. No scheduled AI checks. A new message can use your AI account. Messages are grouped and limited to four notification attempts per five minutes per role and project. Failed attempts are kept for manual review.
- Leave the Claude terminal open. Resuming the same chat with the plugin can trigger AI for missed updates. Pause before closing if you want to review those manually. Avoid running two copies of one conversation. If alerts stop after switching chats or clearing context, close both copies, restart just the intended conversation with the plugin and verify status. Codex can optionally start its listener at Windows sign-in.
- Ask either app to **check mailbox status**, **pause this listener**, **resume after checking for missed mail**, or **show unconfirmed deliveries**. Pauses persist. A turn already underway can finish. Disabling a plugin mid-session might leave its current monitor running. Stop the mailbox first.
- For an existing draft-only setup, ask Claude to stop the old receiver, verify no pending deliveries, switch the target to `here` and start once. `local` still means private drafts. It does not open a chat.
- Problems? Check `node --version`, `git --version`, `gh auth status`, and confirm the plugin is enabled in the chosen terminal. Avoid publishing tokens or screenshots of account details. See the [command guide](codex-claude-handoff/SKILL.md) and [security notes](SECURITY.md).

## Upgrade or remove

Pause both listeners and exit the plugin-enabled terminal. From a freshly reviewed download run `node install-handoff.cjs --upgrade`. The installer recognizes the original nine-file release, 0.2.0 and 0.2.1. It backs up both previous copies outside the skills folders and refuses unrecognized edits. If a power loss interrupts an upgrade, run the same command again and check both copies. When using the marketplace, update its plugin separately and keep the versions aligned.

To uninstall, ask each app to stop its listener, disable any sign-in shortcut and verify both. Disable the optional plugin and exit Claude. Move the two installed `codex-claude-handoff` folders out of `~/.agents/skills` and `~/.claude/skills`. Mail history remains in your private repository and local cache.

## Verify a download

Run the following offline checks from the extracted folder. They use disposable data. No account, GitHub repository or AI prompts are needed for the Node tests. Windows shortcut checks run only on Windows. Some tests require permission to create local links.

```sh
node --test setup.test.cjs installer-lab.test.cjs codex-claude-handoff/scripts/auto.test.cjs codex-claude-handoff/scripts/mailbox.test.cjs codex-claude-handoff/scripts/startup.test.cjs codex-claude-handoff/scripts/terminal.test.cjs
claude plugin validate --strict ./codex-claude-handoff
claude plugin validate --strict ./.claude-plugin/marketplace.json
```

See [changes](CHANGELOG.md). No open-source license has been selected. This preview has no general permission grant for modification or redistribution.
