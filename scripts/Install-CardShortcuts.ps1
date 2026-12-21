# Run from the checkout root. Default to a read-only preview.
[CmdletBinding()]
param([switch]$Install)

$ErrorActionPreference = 'Stop'
$root = (Get-Location).Path
foreach ($file in 'package.json','printing/server.mjs','printing/windows.ps1','scripts/build.mjs') {
    if (!(Test-Path -LiteralPath (Join-Path $root $file) -PathType Leaf)) {
        throw 'Run this from the Team Bouma Card Generator checkout root.'
    }
}

# PowerShell -Command takes literal code here. The link exists only at runtime.
$command = @'
$open=OPEN_FLAG;$new=$false;
$e=[Threading.EventWaitHandle]::new($false,'AutoReset','Local\BoumaCardOpen5000',[ref]$new);
if(!$new){if($open){[void]$e.Set()};exit};
$p=New-Object Diagnostics.Process;
$s=$p.StartInfo;
$s.FileName=$env:ComSpec;
$s.Arguments='/d /c npm.cmd run print';
$s.WorkingDirectory=$pwd.Path;
$s.UseShellExecute=$false;
$s.RedirectStandardOutput=$true;
[void]$p.Start();
while($null -ne ($line=$p.StandardOutput.ReadLine())){
    Write-Host $line;
    if($line -cmatch '^http://127\.0\.0\.1:5000/#print=[0-9a-f]{64}$'){
        while(!$p.HasExited){
            if($open -or $e.WaitOne(1000)){$open=$false;Start-Process -FilePath $line}
        }
    }
}
'@
$command = $command -replace '\r?\n *',''
$target = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$plans = foreach ($item in @(
    @{ Folder='Startup'; Name='Team Bouma Printing.lnk'; Flag='$False'
       Description='Team Bouma printing helper'
       IconLocation=',0' }
    @{ Folder='DesktopDirectory'; Name='Team Bouma Cards.lnk'; Flag='$True'
       Description='Open Team Bouma Cards with local printing'
       IconLocation=(Join-Path $env:SystemRoot 'System32\shell32.dll') + ',70' }
)) {
    $folder = [Environment]::GetFolderPath($item.Folder)
    if (!$folder -and $Install) { throw "Missing Windows folder $($item.Folder)" }
    $code = $command.Replace('OPEN_FLAG', $item.Flag)
    [void][scriptblock]::Create($code)
    [pscustomobject]@{
        Folder = $item.Folder
        Directory = $folder
        Name = $item.Name
        TargetPath = $target
        Arguments = '-NoLogo -NoProfile -Command "' + $code + '"'
        WorkingDirectory = $root
        Description = $item.Description
        IconLocation = $item.IconLocation
        Hotkey = ''
        WindowStyle = 7 # Minimized
    }
}
if (!$Install) { return $plans }

if ($env:OS -ne 'Windows_NT' -or !(Test-Path -LiteralPath $target)) {
    throw 'Use Windows PowerShell on the replacement PC.'
}
[void](Get-Command npm.cmd -CommandType Application)
[void](Get-Command node.exe -CommandType Application)
function ConvertTo-ComparableIcon([string]$Icon) {
    $value = [Environment]::ExpandEnvironmentVariables($Icon).Trim()
    if (!$value -or $value -eq ',0') { return ',0' }
    return ($value -replace '\s*,\s*', ',')
}

$shell = New-Object -ComObject WScript.Shell
foreach ($plan in $plans) {
    $path = Join-Path $plan.Directory $plan.Name
    if (Test-Path -LiteralPath $path) { throw "Already exists. Inspect $path first." }
}
foreach ($plan in $plans) {
    $path = Join-Path $plan.Directory $plan.Name
    $link = $shell.CreateShortcut($path)
    $link.TargetPath = $plan.TargetPath
    $link.Arguments = $plan.Arguments
    $link.WorkingDirectory = $plan.WorkingDirectory
    $link.WindowStyle = $plan.WindowStyle
    $link.Description = $plan.Description
    # Leave the Startup icon and both hotkeys at Windows defaults.
    if ($plan.IconLocation -ne ',0') { $link.IconLocation = $plan.IconLocation }
    $link.Save()
    $saved = $shell.CreateShortcut($path)
    foreach ($field in 'TargetPath','WorkingDirectory') {
        if ($saved.$field -ine $plan.$field) { throw "Check $field on $path before use." }
    }
    if ((ConvertTo-ComparableIcon $saved.IconLocation) -ine (ConvertTo-ComparableIcon $plan.IconLocation)) {
        throw "Check IconLocation on $path before use."
    }
    foreach ($field in 'Arguments','WindowStyle','Description','Hotkey') {
        if ($saved.$field -cne $plan.$field) { throw "Check $field on $path before use." }
    }
    Write-Host "Verified $path"
}
