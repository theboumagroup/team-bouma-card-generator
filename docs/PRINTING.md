# Direct printing on Windows

Use Node 24, npm 11, Windows PowerShell 5.1 with Get-Printer and System.Drawing, Arial, a current Chromium browser and the two vendor drivers below. Run npm ci once as described in the README. No Word, DYMO application, cloud service, administrator session or execution policy change is needed.

1. Stop any development server using port 5000. From the checkout run `npm run print` in PowerShell (use `npm.cmd run print` if script execution is restricted).
2. Open the entire private 127.0.0.1 link shown in the console. Keep it private. The page removes the token fragment, so reopen the console link after refresh. Ctrl+C stops the helper and invalidates its link.
3. Use the same browser profile. Storage is per origin. If Phase 1 used localhost instead of 127.0.0.1, export templates from the original origin and import once here, then copy preferences including offsets manually.
4. Enter first names for the greeting and the full name or company separately. Only the current mailing fields feed the label and the optional {address} token. The property is reference only. Use a two-letter province and a Canadian postal code. Check both previews before selecting Print Card, Print Label or Print Card & Label.
5. Check printers refreshes driver availability. If one submission fails, fix that queue, check again and use its individual button. For an uncertain result check both the Windows queue and physical output first. Never blindly resubmit both.

The office desktop is configured to start the helper at Windows sign-in. Check for an existing helper before starting one manually. A fresh clone does not install shortcuts. See [office installation](WINDOWS_INSTALLATION.md) and [recovery instructions](RECOVERY.md).

## Stock and calibration

On 21 December 2026 both queues and their identically named Windows x64 drivers were installed, normal and empty. Driver model 3 does not identify the vendor package release. Record the approved package source and release separately during recovery. Queue status alone cannot establish connectivity, loaded stock, scaling or physical alignment.

[windows.ps1](../printing/windows.ps1) selects Canon by width 700 and height 1000 in hundredths of an inch and source name `Rear Tray`. It selects DYMO by paper name `30252 Address`. The earlier RawKind numbers 173 and 304 below are historical driver identifiers. They can vary on replacement drivers. Verify names, dimensions and printable bounds before relying on earlier calibration.

- Canon TS700 series (same driver name), Rear Tray, native 7 by 10 inch portrait stock (kind 173), simplex at actual size. Load the card with the preprinted **"Thank You" side facing down**. Confirm driver scaling and borderless enlargement are off. The 600 DPI driver receives the same 1800 by 1200 transparent image as Word at 6 by 4 inches, starting 0.5 inches from the left and 5.5 from the top plus saved offsets. Both renderers reserve 5 extra CSS pixels at the inner left edge to accommodate handwriting overhang seen on Windows. Recheck wrapping on tight messages.
- Use the README Word calibration procedure. Compare direct and Word output on folded stock. Positive offsets move right and down, up to 6 mm either way. Fix scaling in the driver first. A driver may refuse extreme offsets if they exceed printable bounds.
- DYMO LabelWriter 450 (same driver name), loaded 30251 stock, nominal 3.5 by 1.125 inches. This driver has no 30251 entry. The selected 30252 Address form (kind 304) reports 3.50 by 1.09 inches in landscape. Its measured printable area is 3.21 by 0.997 inches starting at 0.23 and 0.04 inches. The 930 by 270 image prints at 300 DPI starting at 0.26 and 0.10 inches. Preview shows the same image on nominal stock assuming centred media. Arial starts at 15 pt for three lines or 12.5 pt for four. It decreases in half points to 8 as needed to fit the measured text. Shorten lines or remove secondary information if necessary. Postal formatting does not verify delivery.
- Mike verified the DYMO 30251 label at 15 pt and the Canon card at 18 pt Homemade Apple in dark blue with zero offsets. The card printed on the correct panel with the expected spacing, font and colour. Mike confirmed that a single **Print Card & Label** click produced one correct card and one matching label. Both Windows queues cleared. Stop if labels skip or shift. Check the roll and driver form before adjusting the target and matching preview in code.

If unavailable, check the spooler, paused/offline queues, stock, driver names and Rear Tray. Queue and form choices are fixed in printing/windows.ps1. Update the displayed names and repeat verification if reconfiguring. The helper never changes Windows defaults. A driver can report ready while the device is offline. Successful PrintDocument completion means Windows accepted submission. Neither device has established physical completion reporting here.

## Architecture and verification

Node serves only listed assets on IPv4 loopback. POST /status and /print require exact Host and Origin, JSON and a random per-run bearer token. Keep the console and browser trusted. No CORS or external listener is enabled. Each print request carries a UUID, kind, numeric x and y offsets in mm and a bounded base64 PNG of the required dimensions. The helper sends only those fields and a fixed operation via stdin to a fixed PowerShell script. StandardPrintController draws using physical units corrected for hard margins. There is no caller-supplied command, path, printer or copy count.

The browser validates both outputs before dispatch, locks controls and warns about repeated identical output. The server remembers promises by ID and kind in memory until restart, releasing pre-submission failures. Separate queues cannot be atomic. Reload loses the browser duplicate warning. No client records or images are intentionally saved by the helper. Windows spooling, browser history, downloaded files and saved templates remain under local control.

Run npm test for simulated submissions. With the named drivers installed, set $env:VERIFY_DRIVERS='1' before npm test to also check driver bounds, decode images and exercise drawing on a memory bitmap. Neither suite calls Print. See the README for Python and browser requirements.

## Proposed hosted integration only

Keep this listener private. A future desktop agent could pair with Mike's authenticated account using a short-lived pairing code and hold a revocable device credential in Windows Credential Manager. After browser review, the hosted app would authorize one job for that device. Have the agent fetch pending jobs over outbound authenticated HTTPS, validate the device, expiry, unique ID and permitted action, render locally using the shared layout logic, and report each queue outcome separately. Keep a durable minimal ID and outcome record for replay prevention and expire personal payloads promptly. Never expose the local bearer token to the hosted page.

Proposed payload fields are jobId, firstNames, mailingName, currentMailingAddress (street, optional line2, municipality, province, postalCode), propertyAddress, finalMessage, formatting (font, size, ink, letter, word, x, y) and action (card, label or both). Require explicit mailing information for labels. Use the finalized message verbatim. Reject unsupported fonts or overflow before dispatch. Retry only the requested failed destination under the original job ID. No hosted connection is implemented.
