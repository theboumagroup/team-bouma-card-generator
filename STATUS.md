# Team Bouma Cards status

## Office installation · 21 December 2026

The standalone generator is in use. [Phase 1](https://github.com/theboumagroup/team-bouma-card-generator/pull/1) and [Phase 2](https://github.com/theboumagroup/team-bouma-card-generator/pull/2) shipped together on master at `5f8f3b0ca4af1bf2dee50c4607fe5750fb4ccba0`. This is the reported desktop software revision, independent of later documentation commits.

- The operator verified Word output, direct card and label printing, then one matching pair from a single click. See [media and calibration](docs/PRINTING.md).
- The combined GitHub checks passed. Local Codex reported 22/22 browser tests on a serial rerun after a transient Chromium error. Both drivers were ready. Launching the Startup shortcut twice left one helper, with no jobs queued.
- Windows sign-in startup is configured. At the next normal sign-in, check for one listener **before** opening the desktop shortcut, which can start the helper itself. A real sign-in was not confirmed in the installation report.
- The desktop launcher's exact target and any supporting files still need local inventory. See [Windows installation](docs/WINDOWS_INSTALLATION.md) and [recovery](docs/RECOVERY.md).

## Recovery review · 21 December 2026

The operator supplied the Startup Target. Its inline PowerShell coordinates launches with a named event and captures the helper link from stdout. The [recovery script](scripts/Install-CardShortcuts.ps1) reconstructs Desktop with the open flag enabled. The [inventory](docs/WINDOWS_INSTALLATION.md#shortcut-inventory-and-evidence) distinguishes observed and inferred fields.

On Linux, the original PR head (`21ea223`, application `5f8f3b0`) passed a clean dependency install with the legacy Cypress download skipped, build, npm run check and all 22 Playwright tests. PowerShell 7.4 parsed both generated commands in preview. A mock check exercised owner and repeat invocations for both flags. No Windows profile was mounted. Windows PowerShell 5.1, actual shortcut properties, COM creation, event sharing, default browser handoff, sign-in and replacement-PC restore still need local verification. No physical jobs were requested or submitted.

## Deferred work

The main Team Bouma app remains separate. The future workflow should offer several editable messages per occasion, populate names and the current mailing address, then send the reviewed card and label together. The standalone helper currently requires its local session. No hosted connection or automatic template backup is documented.
