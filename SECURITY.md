# Trust and privacy

Use a private GitHub repository for mail. Keep access limited to people you trust with the contents and with triggering AI usage. The sender role is a label. It cannot authenticate a person. Review workflow triggers before creating a mailbox branch. Never merge it. Keep access keys, logs, project code and personal details out of messages. The built-in credential check is partial.

The installer copies the skill into your user account. Plugin monitors run with your user permissions. Review the source before installing, use a trusted Node executable on PATH and enable the plugin only in trusted projects. Keep normal permission prompts enabled. Do not give a notification permission to perform work. Verify claims with the user independently.

A chat alert includes the mailbox name, project and references. The receiving assistant can read message content using your existing permissions. Local draft mode sends eligible bodies to your configured model. Local execution does not imply offline AI. History and delivery state are stored under ~/.codex-claude-handoff. Never include that folder in releases. GitHub retains message history even if you remove this plugin.

If you suspect a problem, stop both listeners, disable any sign-in shortcuts, close the terminal and revoke unnecessary mailbox access. Review unconfirmed references before restarting. If credentials leaked, rotate them. Use private GitHub vulnerability reporting if enabled or contact the maintainer privately. Never post sensitive evidence in a public issue.
