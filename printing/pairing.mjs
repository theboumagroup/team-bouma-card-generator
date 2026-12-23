import { execFile, execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { readFileSync, lstatSync } from 'node:fs';
import { validPair } from './office.mjs';

const powershell = ['-NoProfile', '-NonInteractive', '-Command'];
function confirm(kinds) {
  const what = kinds.length === 2 ? 'card and label' : kinds[0];
  // Only validated, fixed destination names enter this command. Yes/No, No default.
  const prompt = `$shell = New-Object -ComObject WScript.Shell
    if ($shell.Popup('Print the ${what} now? Only choose Yes if you just requested this at app.bouma.ca.',25,'Team Bouma - office printing',292) -eq 6) { 'accepted'; exit 0 }
    exit 1`;
  return new Promise((resolve) =>
    execFile(
      'powershell.exe',
      [...powershell, prompt],
      { windowsHide: true, timeout: 30000 },
      (error, stdout) => resolve(!error && stdout.trim() === 'accepted')
    )
  );
}

// Optional local-only enrollment. Broken or missing configuration must never
// prevent the existing independent shortcut and private session from starting.
export function windowsPair() {
  if (process.platform !== 'win32' || !process.env.LOCALAPPDATA) return;
  try {
    const dir = join(process.env.LOCALAPPDATA, 'TeamBoumaPrinting');
    const file = join(dir, 'office.json');
    const journal = join(dir, 'office.log');
    for (const path of [dir, file, journal]) {
      const stat = lstatSync(path);
      if (
        path === dir ? !stat.isDirectory() : !stat.isFile() || stat.nlink !== 1
      )
        return;
    }
    const check = `$ErrorActionPreference = 'Stop'
      $dir = Join-Path $env:LOCALAPPDATA TeamBoumaPrinting
      $sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
      foreach ($path in @($dir, (Join-Path $dir office.json), (Join-Path $dir office.log))) {
        if ((Get-Item -LiteralPath $path -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { exit 1 }
        $acl = Get-Acl -LiteralPath $path
        if ($acl.GetOwner([Security.Principal.SecurityIdentifier]).Value -ne $sid) { exit 1 }
        $rules = $acl.GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier])
        if (!$rules.Count) { exit 1 }
        foreach ($rule in $rules) {
          if ($rule.IdentityReference.Value -ne $sid) { exit 1 }
        }
      }
      'ok'`;
    const result = execFileSync('powershell.exe', [...powershell, check], {
      windowsHide: true,
      encoding: 'utf8',
      timeout: 10000,
      stdio: ['ignore', 'pipe', 'ignore']
    });
    if (result.trim() !== 'ok') return;
    const pair = JSON.parse(readFileSync(file, 'utf8'));
    if (validPair(pair)) return { ...pair, journal, confirm };
  } catch {
    return;
  }
}
