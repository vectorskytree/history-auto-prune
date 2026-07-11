const HISTORY_RETENTION_MS = 24 * 60 * 60 * 1000;
const CLEANUP_ALARM_NAME = 'history-auto-prune.cleanup';
const CLEANUP_PERIOD_MINUTES = 60;

async function clearOldHistory(now = Date.now()) {
  const cutoff = now - HISTORY_RETENTION_MS;

  if (cutoff <= 0) {
    throw new Error('Computed history cutoff is invalid.');
  }

  await chrome.history.deleteRange({
    startTime: 0,
    endTime: cutoff
  });
}

async function ensureCleanupAlarm() {
  const existingAlarm = await chrome.alarms.get(CLEANUP_ALARM_NAME);

  if (existingAlarm) {
    return;
  }

  await chrome.alarms.create(CLEANUP_ALARM_NAME, {
    periodInMinutes: CLEANUP_PERIOD_MINUTES
  });
}

async function runCleanup(reason) {
  try {
    await clearOldHistory();
    console.info(`History Auto Prune cleanup completed: ${reason}`);
  } catch (error) {
    console.error(`History Auto Prune cleanup failed: ${reason}`, error);
  }
}

chrome.runtime.onInstalled.addListener(() => {
  ensureCleanupAlarm();
  runCleanup('installed');
});

chrome.runtime.onStartup.addListener(() => {
  ensureCleanupAlarm();
  runCleanup('startup');
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== CLEANUP_ALARM_NAME) {
    return;
  }

  runCleanup('scheduled alarm');
});
