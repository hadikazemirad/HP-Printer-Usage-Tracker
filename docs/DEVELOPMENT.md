# Development notes

## Runtime
This is a browser userscript, not a compiled application. There is no Makefile or build step. Edit `HP_E52645_Usage_Tracker.user.js`, increment the userscript `@version`, update `CHANGELOG.md`, and test it in Violentmonkey/Greasemonkey.

## Test checklist
1. Open the printer Usage page and confirm both counters are shown.
2. Press Update and confirm no history row is added.
3. Press Register and confirm a manual history row is added.
4. Change one or both printer counters (or test against known sample data) and verify row deltas.
5. Export CSV and check the totals, deltas, timestamps, and IP.
6. Navigate to the same device at a different IP and confirm the history remains available through GM storage.
7. Leave the Usage page open for one hour to verify hourly auto-snapshot.
8. Verify the userscript does not run on other `InternalPages/Index` pages unless `id=UsagePage`.

## Known constraints
- Automatic snapshots require the Usage page to remain open.
- Browser background-tab throttling may delay hourly checks.
- IP discovery is not automatic; the new IP must be known and entered or obtained from the router/network tools.
- Legacy localStorage is origin-specific. To migrate old data, run this version on the old IP/origin once before switching to the new IP.
- The DOM IDs are device/UI-specific and may change with firmware.
