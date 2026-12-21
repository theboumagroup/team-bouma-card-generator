# Recover the card generator on Windows

## Before switching computers or clearing browser data

1. Open Team Bouma Cards in the working browser profile. Choose **Back up templates**. Save the downloaded `Team Bouma Templates.json` in a private backed-up location such as your business Google Drive. Check that the file contains the expected templates. Keep earlier copies until recovery is confirmed.
2. Record font, size, ink, letter and word spacing, and horizontal and vertical offsets separately. Template JSON excludes these preferences. Save any needed Word files separately. The app does not archive one-off messages or session fonts.
3. Check the [shortcut inventory](WINDOWS_INSTALLATION.md#shortcut-inventory-and-evidence). Preserve any required local launcher files privately. A Git clone will not recover browser data or Windows shortcuts.

## Fresh installation

Use the intended Windows account. Install Git, Node 24 with npm 11, a current Chromium browser and both vendor drivers. Confirm Windows PowerShell 5.1, Get-Printer, System.Drawing and Arial are available. See [printing setup](PRINTING.md) for exact queue names. Leave the default office printer unchanged.

In PowerShell, for a new checkout only, run these commands one at a time. Stop on any error.

```powershell
Set-Location $env:USERPROFILE
git clone --branch master https://github.com/theboumagroup/team-bouma-card-generator.git
Set-Location .\team-bouma-card-generator
npm.cmd ci
npm.cmd run build
npm.cmd run print
```

For an existing checkout first check `git status` and `git branch --show-current`. Preserve local changes. On a clean master branch use `git pull --ff-only` to update. Stop the existing helper before reinstalling dependencies. See the [README](../README.md) for the optional legacy Cypress download.

Open the full private console link. Use the same profile and 127.0.0.1 origin going forward. If templates appear missing, check the original profile and whether the old editor used localhost before importing. **Import Templates from JSON** adds copies, even for matching names. Import once, check the list and restore preferences manually.

## Recreate both shortcuts on a replacement PC

Use this only on the replacement computer. The [generator](../scripts/Install-CardShortcuts.ps1) must be present in your reviewed checkout. Until PR #3 lands, the master clone above supports manual startup only. To try the generator on a **new, clean replacement checkout** before merge, switch to `docs/windows-installation-recovery` after cloning and before installing dependencies. After merge, return that checkout to updated master.

1. Stop the manual helper with Ctrl+C. Confirm no listener on port 5000 and check for existing startup entries. A manual server cannot receive the shortcut event. Use the intended account and ensure Node and npm are on its sign-in PATH. Select the intended Chromium browser and profile as the default for HTTP. Check that Windows Script Host COM (`WScript.Shell`), Windows PowerShell and local script execution are allowed. No elevation is required.
2. In Windows PowerShell from the checkout root, review the script and preview both entries. Confirm the resolved known folders, executable, checkout and full commands against the [shortcut table](WINDOWS_INSTALLATION.md#shortcut-inventory-and-evidence).

   ```powershell
   Set-Location (Join-Path $env:USERPROFILE 'team-bouma-card-generator')
   Get-Command node.exe,npm.cmd
   .\scripts\Install-CardShortcuts.ps1 | Format-List *
   ```

3. Run the following once. It checks both destinations before writing, embeds the commands in the links and reads each back. It does not launch either one. If interrupted, inspect both folders for a partial installation before retrying. Preserve existing links outside Startup before any replacement.

   ```powershell
   .\scripts\Install-CardShortcuts.ps1 -Install
   ```

   If script execution is restricted, keep policy intact. Use the manual console method until an approved operator can create the links. For manual creation from a reviewed preview, use **New → Shortcut** in each indicated folder. Enter the quoted TargetPath followed by a space and the entire Arguments value on one line. Name as shown without the `.lnk` suffix. Set **Start in** to WorkingDirectory and **Run** to Minimized in Properties. Verify both with the read-only check. Recreate both links after moving the checkout or changing the inline command. Pulling changes alone cannot update embedded code.

4. With the helper stopped, open **Team Bouma Printing** once. Confirm one listener and record its PID using the [installation check](WINDOWS_INSTALLATION.md#everyday-use). Repeat Startup and confirm the same PID and no browser launch. Open **Team Bouma Cards** and expect the same PID, authenticated printer status and working previews with fictional data. Confirm no new jobs. Also check Desktop alone from a stopped helper. At the next normal sign-in check the listener **before** opening Desktop. Record results in [STATUS.md](../STATUS.md). Physical calibration requires separate approval.
5. If the pair fails, move the new links out of Startup and Desktop, stop only the identified new console and use the manual procedure. Keep the old computer and private backups intact until restore checks pass.

## What stays outside GitHub

Keep versioned private exports after template changes and before migration. Verify the template count and representative messages after import. The importer adds copies to seeded examples and allows 200 templates total and 2 MB per import. Keep licensed custom font originals for re-upload, unsaved text if needed, exported documents, preference values and any driver calibration records separately. Reinstall drivers and check queue names, stock, tray, form and scaling against [PRINTING.md](PRINTING.md). Do not copy credentials, browser sessions, private links or spool files. Rebuild `node_modules` and `dist` from the lockfile and source. Recreate shortcuts under the new account instead of copying old absolute paths.
