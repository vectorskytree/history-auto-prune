# History Auto Prune

A small Manifest V3 Chrome extension that automatically clears Chrome browsing history older than 24 hours.

## What it does

- Deletes history entries older than 24 hours using `chrome.history.deleteRange()`.
- Runs once when the extension is installed or updated.
- Runs once whenever Chrome starts.
- Schedules an hourly cleanup using `chrome.alarms`.
- Uses `chrome.alarms.get()` before creating the alarm so the service worker does not reset the timer on every restart.

## Permissions

- `history`: required to delete old browsing history.
- `alarms`: required to run cleanup periodically from the MV3 service worker.

## Install locally

1. Open Chrome and go to `chrome://extensions`.
2. Enable Developer mode.
3. Click "Load unpacked".
4. Select this repository folder.

## Verify

1. Open `chrome://extensions`.
2. Find "History Auto Prune".
3. Click "service worker" to inspect logs.
4. Look for `History Auto Prune cleanup completed` messages.

Chrome does not provide an easy local way to create browsing-history entries with arbitrary old timestamps, so functional verification is primarily by checking that the extension loads, the service worker runs without errors, and `chrome.history.deleteRange()` is called with the expected 24-hour cutoff.
