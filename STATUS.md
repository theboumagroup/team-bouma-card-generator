# Team Bouma Cards status

## Office installation · 21 December 2026

The standalone generator is in use. [Phase 1](https://github.com/theboumagroup/team-bouma-card-generator/pull/1) and [Phase 2](https://github.com/theboumagroup/team-bouma-card-generator/pull/2) shipped together on master at `5f8f3b0ca4af1bf2dee50c4607fe5750fb4ccba0`. This is the reported desktop software revision, independent of later documentation commits.

- The operator verified Word output, direct card and label printing, then one matching pair from a single click. See [media and calibration](docs/PRINTING.md).
- The combined GitHub checks passed. Local Codex reported 22/22 browser tests on a serial rerun after a transient Chromium error. Both drivers were ready. Launching the Startup shortcut twice left one helper, with no jobs queued.
- Windows sign-in startup is configured. At the next normal sign-in, check for one listener **before** opening the desktop shortcut, which can start the helper itself. A real sign-in was not confirmed in the installation report.
- The desktop launcher's exact target and any supporting files still need local inventory. See [Windows installation](docs/WINDOWS_INSTALLATION.md) and [recovery](docs/RECOVERY.md).

## Deferred work

The main Team Bouma app remains separate. The future workflow should offer several editable messages per occasion, populate names and the current mailing address, then send the reviewed card and label together. The standalone helper currently requires its local session. No hosted connection or automatic template backup is documented.
