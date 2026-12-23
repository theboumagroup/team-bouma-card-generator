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

Use the intended account on the **replacement PC only**. Stop the manual helper with Ctrl+C. Confirm no listener on port 5000 and check for existing startup entries. A manual server cannot receive the shortcut event. Ensure Node and npm are on the sign-in PATH. Select the intended default HTTP browser and confirm which profile opens. Neither method needs elevation.

Check `Get-ExecutionPolicy` in Windows PowerShell. The office account reported `Restricted` on 21 December 2026. **Leave policy unchanged.** Use the manual method below if standalone scripts are blocked. If organizational rules also prevent inline PowerShell or shortcuts, use the manual npm console procedure above where permitted and consult the administrator.

### Manual creation under Restricted policy

This method requires no installer or preview. Use the two Target lines below only in shortcut properties. Do not run them in a terminal.

1. Press Windows+R and enter `shell:startup`. Repeat with `shell:desktop` for the second link. If either named link already exists, stop and inspect it. Windows resolves both folders for the current user even when redirected.
2. In each folder choose **New → Shortcut**. Enter the executable path from the [shortcut table](WINDOWS_INSTALLATION.md#shortcut-inventory-and-evidence) alone, then the corresponding name below without `.lnk`. Right-click the new link, open **Properties → Shortcut** and replace **Target** with its entire line below. Keep every quote and backslash. Check that the end was not truncated.
3. Set **Start in** to the full checkout directory (normally `%USERPROFILE%\team-bouma-card-generator`), **Run** to Minimized and **Shortcut key** to None. Copy each Comment from the table. Leave the Startup icon at its default. For Desktop use **Change Icon** and select the icon at zero-based index 70 in `%SystemRoot%\System32\shell32.dll`. Verify the saved index with the read-only check below.
4. Save the properties without launching either link. Continue to [verification](#verify-the-replacement).

**Team Bouma Printing** in Startup

```text
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -Command "$open=$False;$new=$false;$e=[Threading.EventWaitHandle]::new($false,'AutoReset','Local\BoumaCardOpen5000',[ref]$new);if(!$new){if($open){[void]$e.Set()};exit};$p=New-Object Diagnostics.Process;$s=$p.StartInfo;$s.FileName=$env:ComSpec;$s.Arguments='/d /c npm.cmd run print';$s.WorkingDirectory=$pwd.Path;$s.UseShellExecute=$false;$s.RedirectStandardOutput=$true;[void]$p.Start();while($null -ne ($line=$p.StandardOutput.ReadLine())){Write-Host $line;if($line -cmatch '^http://127\.0\.0\.1:5000/#print=[0-9a-f]{64}$'){while(!$p.HasExited){if($open -or $e.WaitOne(1000)){$open=$false;Start-Process -FilePath $line}}}}"
```

**Team Bouma Cards** on Desktop

```text
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -Command "$open=$True;$new=$false;$e=[Threading.EventWaitHandle]::new($false,'AutoReset','Local\BoumaCardOpen5000',[ref]$new);if(!$new){if($open){[void]$e.Set()};exit};$p=New-Object Diagnostics.Process;$s=$p.StartInfo;$s.FileName=$env:ComSpec;$s.Arguments='/d /c npm.cmd run print';$s.WorkingDirectory=$pwd.Path;$s.UseShellExecute=$false;$s.RedirectStandardOutput=$true;[void]$p.Start();while($null -ne ($line=$p.StandardOutput.ReadLine())){Write-Host $line;if($line -cmatch '^http://127\.0\.0\.1:5000/#print=[0-9a-f]{64}$'){while(!$p.HasExited){if($open -or $e.WaitOne(1000)){$open=$false;Start-Process -FilePath $line}}}}"
```

### Installer where scripts are permitted

1. Confirm Windows Script Host COM (`WScript.Shell`) is available. Use the [generator](../scripts/Install-CardShortcuts.ps1) from a reviewed checkout containing PR #3. Before merge, use the PR branch `docs/windows-installation-recovery` on the new computer only, or use manual creation with the application on master.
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

### Verify the replacement

Use the [read-only property check](WINDOWS_INSTALLATION.md#read-only-check-on-the-office-pc) and compare all fields with the table and commands above. Check descriptions, empty hotkeys and icon indices as well as executable, arguments, working directory and window style. Recreate both links after moving the checkout or changing the inline command. Pulling changes alone cannot update embedded code.

1. With the helper stopped, open **Team Bouma Printing** once. Confirm one listener and record its PID using the [installation check](WINDOWS_INSTALLATION.md#everyday-use). Repeat Startup and confirm the same PID and no browser launch. Open **Team Bouma Cards** and expect the same PID, authenticated printer status and working previews with fictional data. Confirm no new jobs. Also check Desktop alone from a stopped helper. At the next normal sign-in check the listener **before** opening Desktop. Record results in [STATUS.md](../STATUS.md). Physical calibration requires separate approval.
2. If the pair fails, move the new links out of Startup and Desktop, stop only the identified new console and use the manual procedure. Keep the old computer and private backups intact until restore checks pass.

## What stays outside GitHub

Keep versioned private exports after template changes and before migration. Verify the template count and representative messages after import. The importer adds copies to seeded examples and allows 200 templates total and 2 MB per import. Keep licensed custom font originals for re-upload, unsaved text if needed, exported documents, preference values and any driver calibration records separately. Reinstall drivers and check queue names, stock, tray, form and scaling against [PRINTING.md](PRINTING.md). Do not copy credentials, browser sessions, private links or spool files. Rebuild `node_modules` and `dist` from the lockfile and source. Recreate shortcuts under the new account instead of copying old absolute paths.

## Optional pairing recovery

The standalone installation needs neither a paired account nor office files. Never include the office key or journal in templates or Git. They are bound to one computer and production workspace. If the helper is unavailable, reconcile all in-flight actions against queues and physical output before using another route.

For rollback, stop the idle helper, disable the hosted pairing on the application side under separate approval and preserve the protected directory privately outside its active path. Return to the previously recorded clean helper revision, rebuild and use the same Startup/Desktop shortcuts. Verify local authentication, previews and Word export with fictional data. No changes to printers, shortcuts, templates or browser profile are needed.

On replacement, loss, corrupted journal, suspected exposure or stale backup, retire the old key on both ends. Never copy an old pairing, recreate a missing journal under the old key, or run two helpers sharing credentials. Preserve evidence and [enroll afresh](WINDOWS_INSTALLATION.md#optional-hosted-printing) with a new secret after approval.
