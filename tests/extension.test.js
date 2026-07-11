const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));

assert.equal(manifest.manifest_version, 3);
assert.equal(manifest.background.service_worker, 'service_worker.js');
assert.deepEqual([...manifest.permissions].sort(), ['alarms', 'history']);
for (const iconPath of Object.values(manifest.icons)) {
  assert.ok(fs.existsSync(path.join(root, iconPath)), `missing icon: ${iconPath}`);
}

const serviceWorker = fs.readFileSync(path.join(root, 'service_worker.js'), 'utf8');
const calls = [];
const listeners = {
  installed: null,
  startup: null,
  alarm: null
};

const context = {
  console,
  chrome: {
    history: {
      async deleteRange(range) {
        calls.push(['deleteRange', range]);
      }
    },
    alarms: {
      async get(name) {
        calls.push(['alarms.get', name]);
        return undefined;
      },
      async create(name, options) {
        calls.push(['alarms.create', name, options]);
      },
      onAlarm: {
        addListener(listener) {
          listeners.alarm = listener;
        }
      }
    },
    runtime: {
      onInstalled: {
        addListener(listener) {
          listeners.installed = listener;
        }
      },
      onStartup: {
        addListener(listener) {
          listeners.startup = listener;
        }
      }
    }
  }
};

vm.runInNewContext(serviceWorker, context, { filename: 'service_worker.js' });

assert.equal(typeof context.clearOldHistory, 'function');
assert.equal(typeof context.ensureCleanupAlarm, 'function');
assert.equal(typeof listeners.installed, 'function');
assert.equal(typeof listeners.startup, 'function');
assert.equal(typeof listeners.alarm, 'function');
assert.ok(!calls.some(([name]) => name === 'alarms.create'), 'alarm must not be created at top level');

(async () => {
  await context.clearOldHistory(48 * 60 * 60 * 1000);
  assert.equal(
    JSON.stringify(calls.at(-1)),
    JSON.stringify(['deleteRange', { startTime: 0, endTime: 24 * 60 * 60 * 1000 }])
  );

  await context.ensureCleanupAlarm();
  assert.equal(
    JSON.stringify(calls.slice(-2)),
    JSON.stringify([
      ['alarms.get', 'history-auto-prune.cleanup'],
      ['alarms.create', 'history-auto-prune.cleanup', { periodInMinutes: 60 }]
    ])
  );

  console.log('All extension checks passed.');
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
