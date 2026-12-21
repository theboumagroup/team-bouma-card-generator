# Recover the card generator on Windows

## Before switching computers or clearing browser data

1. Open Team Bouma Cards in the working browser profile. Choose **Back up templates**. Save the downloaded `Team Bouma Templates.json` in a private backed-up location such as your business Google Drive. Check that the file contains the expected templates. Keep earlier copies until recovery is confirmed.
2. Record font, size, ink, letter and word spacing, and horizontal and vertical offsets separately. Template JSON excludes these preferences. Save any needed Word files separately. The app does not archive one-off messages or session fonts.
3. Check the [shortcut inventory](WINDOWS_INSTALLATION.md#local-inventory-still-needed). Preserve any required local launcher files privately. A Git clone will not recover browser data or Windows shortcuts.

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

## Restore sign-in startup

After confirming manual operation, use Windows+R and enter `shell:startup`. Create one shortcut named **Team Bouma Printing** if absent. Use `%SystemRoot%\System32\cmd.exe /d /k npm.cmd run print` as the command, set **Start in** to the full checkout directory and **Run** to Minimized. This is a reconstruction of the documented startup method. The separate authenticated Desktop launcher requires the [local inventory](WINDOWS_INSTALLATION.md#local-inventory-still-needed). The console link works without it.

Stop the manual instance before testing the Startup shortcut. At the next normal sign-in verify one helper before opening any shortcut. Check both printer statuses and previews with fictional data. With approval, test a label and card individually before a combined job. Verify actual paper placement and spacing using [the tested settings](PRINTING.md). Record results in [STATUS.md](../STATUS.md).
