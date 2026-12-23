$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$request = [Console]::In.ReadToEnd() | ConvertFrom-Json
$label = $request.kind -ceq 'label'
if (!$label -and $request.kind -cne 'card') { throw 'Unknown destination' }
$name = if ($label) { 'DYMO LabelWriter 450' } else { 'Canon TS700 series' }
$queue = Get-Printer -Name $name
if ($queue.DriverName -ne $name -or $queue.PrinterStatus -notin 'Normal','Printing','Busy','Processing') {
    throw 'Check printer or driver'
}
$doc = New-Object Drawing.Printing.PrintDocument
try {
    $doc.PrintController = New-Object Drawing.Printing.StandardPrintController
    $doc.DocumentName = 'Team Bouma ' + $request.kind
    $printer = $doc.PrinterSettings
    $printer.PrinterName = $name
    if (!$printer.IsValid -or $printer.PrintToFile) { throw 'Invalid queue' }
    $printer.Copies = 1
    if ($printer.CanDuplex) { $printer.Duplex = 'Simplex' }
    $page = $doc.DefaultPageSettings
    $page.Landscape = $label
    $page.Color = !$label
    if ($label) {
        $paper = $printer.PaperSizes | Where-Object PaperName -eq '30252 Address'
        $target = [Drawing.RectangleF]::new(26,10,310,90)
    } else {
        $paper = $printer.PaperSizes | Where-Object { $_.Width -eq 700 -and $_.Height -eq 1000 }
        $tray = $printer.PaperSources | Where-Object SourceName -eq 'Rear Tray'
        if (!$tray) { throw 'Rear tray unavailable' }
        $page.PaperSource = $tray
        $target = [Drawing.RectangleF]::new((50 + $request.x / 0.254),(550 + $request.y / 0.254),600,400)
    }
    if (!$paper) { throw 'Missing stock' }
    $page.PaperSize = $paper
    $bounds = $page.Bounds
    if ($label -and ($bounds.Width -ne 350 -or $bounds.Height -ne 109)) { throw 'Unexpected label format' }
    # GDI uses hundredths of an inch relative to the printable origin.
    $target.Offset(-$page.HardMarginX, -$page.HardMarginY)
    $measure = $printer.CreateMeasurementGraphics($page)
    try {
        if (!$measure.VisibleClipBounds.Contains($target)) { throw 'Outside printable area' }
    } finally { $measure.Dispose() }
    if ($request.mode -ceq 'status') { return }
    $stream = [IO.MemoryStream]::new([Convert]::FromBase64String($request.png))
    $image = [Drawing.Image]::FromStream($stream)
    if ($image.Width -ne 3*$target.Width -or $image.Height -ne 3*$target.Height) { throw 'Wrong raster size' }
    $draw = {
        param($sender,$eventArgs)
        $eventArgs.Graphics.DrawImage($image,$target)
        $eventArgs.HasMorePages = $false
    }
    if ($request.mode -ceq 'verify') {
        # Exercise the same handler on a memory surface, without calling Print.
        $bitmap = [Drawing.Bitmap]::new($bounds.Width*3,$bounds.Height*3)
        $graphics = [Drawing.Graphics]::FromImage($bitmap)
        try {
            $graphics.ScaleTransform(3,3)
            & $draw $doc ([pscustomobject]@{ Graphics=$graphics; HasMorePages=$true })
        } finally { $graphics.Dispose(); $bitmap.Dispose() }
        return
    }
    if ($request.mode -cne 'print') { throw 'Invalid operation' }
    $doc.add_PrintPage($draw)
    $officeSubmitting = $true
    [Console]::WriteLine('submitting')
    $doc.Print()
    [Console]::WriteLine('queued')
} finally {
    if ($image) { $image.Dispose() }
    if ($stream) { $stream.Dispose() }
    $doc.Dispose()
}
