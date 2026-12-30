# Changes

## 0.3.0 preview

- Share SETUP.md with a local Codex or Claude Code chat for guided installation, sign-in checks, optional private mailbox creation and a ready-to-paste invitation.
- Recognize clean 0.2.1 installations and verify backups before replacing them.
- Keep undelivered messages pending when a pause arrives immediately before dispatch. Uncertain submissions still require manual review.

## 0.2.1 preview

- Require a fresh GitHub privacy check before creating a mailbox, sending a message or posting a receipt. A signed-in GitHub CLI is required for writes.
- Support verified upgrades from 0.2.0 and keep previous copies for recovery.
- Run the test suite on Intel and Apple silicon Mac runners independently.

## 0.2.0 preview

- Local Claude terminal notifications can target an existing conversation using its session ID. A cloud session is optional.
- The installer supports verified upgrades from the original nine-file package and keeps backups.
- Added a Claude marketplace manifest, isolated tests and a GitHub Actions test matrix.
- Existing private drafts, Codex delivery, optional comments and Windows sign-in shortcuts remain available.

The local monitor works while the selected interactive terminal is running. No server-side notification service is included.
