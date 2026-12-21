# Maintaining Team Bouma Cards

Read [status](STATUS.md), the [README](README.md), [installation record](docs/WINDOWS_INSTALLATION.md), [printing contract](docs/PRINTING.md) and [recovery guide](docs/RECOVERY.md). Check relevant open issues and PRs before changing behaviour.

- GitHub is the permanent technical record. Every installation change, including a Windows-only change, must include a documentation update committed and pushed to this repository in the same task. Update docs/WINDOWS_INSTALLATION.md, docs/RECOVERY.md, docs/PRINTING.md and STATUS.md as applicable. Include portable, sanitized launcher changes and instructions for recreating affected shortcuts. Document dependencies outside Git and any manual recovery steps.
- Record the date, tested revision, what was actually observed, and any remaining checks. Use portable Windows paths. Keep private links, credentials, local identifiers, real recipients and template backups out of Git.
- Report read-only inspection, static command comparison, shortcut creation, runtime and sign-in checks, physical printing and full restore tests separately. State which checks remain outstanding.
- Use Local Codex on the office desktop for Windows shortcuts, driver inspection and physical verification. Inspect existing configuration before replacing it. Preserve user edits, browser data, printer defaults and separate email printing.
- Preserve the lower-panel layout, Word export, independent retries and separation of property and mailing addresses. Keep the helper local and authenticated. Use fictional test data. Get explicit approval before physical jobs.
- Run applicable build and browser checks for code changes. Distinguish simulated printing, driver checks, queue submission and physical verification.
- Keep the transaction app separate. Integration is deferred. Preserve the original licence and bundled asset notices.
