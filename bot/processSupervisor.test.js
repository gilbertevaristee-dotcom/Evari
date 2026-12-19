"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { acquirePidLock, getRestartPlan } = require("./processSupervisor");

test("acquires an exclusive pid lock and releases only its own lock", () => {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "goat-supervisor-"));
	const lockFile = path.join(root, ".bot.pid");
	try {
		const lock = acquirePidLock(lockFile, { pid: 1234, killProcess() {} });
		assert.equal(lock.acquired, true);
		assert.equal(fs.readFileSync(lockFile, "utf8"), "1234");
		lock.release();
		assert.equal(fs.existsSync(lockFile), false);
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
});

test("refuses to start when another supervisor pid is alive", () => {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "goat-supervisor-"));
	const lockFile = path.join(root, ".bot.pid");
	try {
		fs.writeFileSync(lockFile, "5678");
		const lock = acquirePidLock(lockFile, {
			pid: 1234,
			killProcess(pid, signal) {
				assert.equal(pid, 5678);
				assert.equal(signal, 0);
			}
		});
		assert.equal(lock.acquired, false);
		assert.match(lock.reason, /5678/);
		assert.equal(fs.readFileSync(lockFile, "utf8"), "5678");
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
});

test("replaces a stale pid lock", () => {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), "goat-supervisor-"));
	const lockFile = path.join(root, ".bot.pid");
	try {
		fs.writeFileSync(lockFile, "5678");
		const lock = acquirePidLock(lockFile, {
			pid: 1234,
			killProcess() { const error = new Error("gone"); error.code = "ESRCH"; throw error; }
		});
		assert.equal(lock.acquired, true);
		assert.equal(fs.readFileSync(lockFile, "utf8"), "1234");
		lock.release();
	} finally {
		fs.rmSync(root, { recursive: true, force: true });
	}
});

test("uses exponential restart backoff and prunes old attempts", () => {
	const options = { windowMs: 600000, maxRestarts: 5, baseBackoffMs: 5000, maxBackoffMs: 300000 };
	const first = getRestartPlan([], 1000, options);
	assert.equal(first.delayMs, 5000);
	const second = getRestartPlan(first.restartTimes, 2000, options);
	assert.equal(second.delayMs, 10000);
	const third = getRestartPlan(second.restartTimes, 3000, options);
	assert.equal(third.delayMs, 20000);
	const pruned = getRestartPlan([0], 700000, options);
	assert.equal(pruned.attempts, 1);
	assert.equal(pruned.delayMs, 5000);
});

test("stops automatic restart after the configured attempt limit", () => {
	const plan = getRestartPlan([100, 200, 300, 400, 500], 600, {
		windowMs: 1000, maxRestarts: 5, baseBackoffMs: 5000, maxBackoffMs: 300000
	});
	assert.equal(plan.blocked, true);
	assert.equal(plan.delayMs, null);
	assert.equal(plan.attempts, 5);
});
