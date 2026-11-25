# HP E52645 Print & Copy Usage Tracker

A userscript for the Usage page of the **HP LaserJet Flow MFP E52645**. It tracks Print and Copy totals independently and treats all media sizes/types as one total per category.

## Install

1. Install Violentmonkey or Greasemonkey in your browser.
2. Install `HP_E52645_Usage_Tracker.user.js` from this repository.
3. Open the printer's Usage page, for example:

   `http://169.254.44.226/hp/device/InternalPages/Index?id=UsagePage`

The userscript is matched against the Usage page path on any host/IP.

## Features

- Separate Print and Copy totals.
- Manual snapshots.
- Hourly automatic snapshots while the Usage page remains open and the browser allows the tab to run.
- Per-record differences from the previous saved snapshot.
- CSV export with timestamp, type, totals, deltas, and IP.
- Manual IP change/navigation from the panel.
- Extension GM storage, shared across matched printer IPs for this userscript.

## IP changes and discovery limitations

The script does not hard-code a single printer IP. It runs on the matching Usage page at any IP. Enter the new IPv4 address in the panel and navigate to its Usage page.

A regular browser userscript cannot freely scan the local network to discover an unknown IP. Use your router's DHCP/client list, a DHCP reservation, or a separate network discovery tool to find the new address.

## Legacy history migration

On first run, v3.3 attempts to migrate the old origin-specific localStorage data for the current origin. Browser localStorage is isolated by origin, so to migrate old data stored under the previous printer IP, run v3.3 once on that old IP while the old data is still available. It will then be copied to GM storage and shared across IPs.

The configured device identifier is `MXBC17FH7F`. Change `DEVICE_ID` in the userscript if using a different printer.

## Counter DOM IDs

- Print: `UsagePage.ImpressionsByMediaSizeTable.Print.TotalTotal`
- Copy: `UsagePage.ImpressionsByMediaSizeTable.Copy.TotalTotal`

These IDs were taken from the target device's Usage page and may need updating if the printer firmware/UI changes.

## Repository contents

- `HP_E52645_Usage_Tracker.user.js` — installable userscript
- `README.md` — English documentation
- `README_FA.md` — Persian documentation
- `CHANGELOG.md` — release notes
- `LICENSE` — MIT license

## License

MIT. See `LICENSE`.
