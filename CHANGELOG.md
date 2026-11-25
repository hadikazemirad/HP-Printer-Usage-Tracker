# Changelog

## 3.3.0
- Removed the single-IP restriction from userscript matching.
- Added manual IP entry/navigation in the panel.
- Switched persistent history to userscript manager GM storage so the same script can access it across printer IPs.
- Added one-time migration from the previous origin-specific localStorage key.
- Stored the IP used for each snapshot and included it in CSV export.
- Kept separate Print/Copy totals, manual and hourly snapshots, and per-row deltas.
- Documented that browser userscripts cannot freely scan a LAN to discover an unknown IP.

## 3.2
- Added manual IP entry/navigation.
- Used printer serial number as the intended storage identity.
- Added documentation about browser IP discovery limits.

## 3.1
- Added per-row differences against the preceding history entry.
- Added delta columns to CSV export.
- Kept the original tracker panel layout and manual/hourly snapshots.
