# Team Bouma Cards status

## Office installation · 21 December 2026

The standalone generator is in use. [Phase 1](https://github.com/theboumagroup/team-bouma-card-generator/pull/1) and [Phase 2](https://github.com/theboumagroup/team-bouma-card-generator/pull/2) shipped together on master at `5f8f3b0ca4af1bf2dee50c4607fe5750fb4ccba0`. This is the reported desktop software revision, independent of later documentation commits.

- The operator verified Word output, direct card and label printing, then one matching pair from a single click. See [media and calibration](docs/PRINTING.md).
- The combined GitHub checks passed. Local Codex reported 22/22 browser tests on a serial rerun after a transient Chromium error. Both drivers were ready. Launching the Startup shortcut twice left one helper, with no jobs queued.
- Windows sign-in startup is configured. At the next normal sign-in, check for one listener **before** opening the desktop shortcut, which can start the helper itself. A real sign-in was not confirmed in the installation report.

## Recovery review · 21 December 2026

Local Codex inspected the clean office checkout at `5f8f3b0` and read both shortcuts through Windows COM. Their full arguments exactly matched PR #3 at `6467c8f`. Only the initial `$open` flag differs between the commands. See the [verified shortcut fields and runtime versions](docs/WINDOWS_INSTALLATION.md#shortcut-inventory-and-evidence) and [recovery under Restricted policy](docs/RECOVERY.md#manual-creation-under-restricted-policy).

**The helper was inactive during inspection.** There was no listener on port 5000 and no matching helper process. The cause is unknown. This snapshot cannot establish whether sign-in startup succeeded. Both expected printer queues and matching x64 drivers were present, normal and empty. The inspector did not start anything, contact the helper, change settings or print.

The earlier Linux build and 22 browser tests passed at `21ea223` (application `5f8f3b0`). Static comparison verifies saved commands only. Windows shortcut creation, actual event sharing and browser handoff on the replacement, normal sign-in and a full restore still need controlled tests. Before migration confirm vendor driver package versions and sources, tray and scaling settings, default browser profile, private backup date, preferences and custom fonts. Preserve private records outside GitHub. Physical testing requires separate approval.

## Deferred work

The main Team Bouma app remains separate. The future workflow should offer several editable messages per occasion, populate names and the current mailing address, then send the reviewed card and label together. The standalone helper currently requires its local session. No hosted connection or automatic template backup is documented.
