"use strict";

const fs = require("fs");

function isProcessAlive(pid, killProcess) {
	try {
		killProcess(pid, 0);
		return true;
	} catch (error) {
		if (error && error.code === "ESRCH") return false;
		// EPERM means the process exists but cannot be signalled. Treat unknown
		// errors conservatively too, so we never start a duplicate on uncertainty.
		return true;
	}
}

function acquirePidLock(lockFile, options = {}) {
	const fsImpl = options.fsImpl || fs;
	const pid = options.pid || process.pid;
	const killProcess = options.killProcess || process.kill.bind(process);

	for (let attempt = 0; attempt < 2; attempt++) {
		let descriptor;
		try {
			descriptor = fsImpl.openSync(lockFile, "wx", 0o600);
			fsImpl.writeFileSync(descriptor, String(pid));
			fsImpl.closeSync(descriptor);
			descriptor = null;
			return {
				acquired: true,
				release() {
					try {
						const current = Number.parseInt(fsImpl.readFileSync(lockFile, "utf8").trim(), 10);
						if (current === pid) fsImpl.unlinkSync(lockFile);
					} catch (error) {
						if (!error || error.code !== "ENOENT") throw error;
					}
				}
			};
		} catch (error) {
			if (descriptor !== undefined && descriptor !== null) {
				try { fsImpl.closeSync(descriptor); } catch {}
			}
			if (!error || error.code !== "EEXIST") {
				// Keep startup possible on read-only hosts, but make the loss of
				// duplicate-process protection explicit to the caller.
				return {
					acquired: true,
					lockUnavailable: true,
					reason: `Could not create process lock (${error && error.message || "unknown error"}).`,
					release() {}
				};
			}
		}

		let existingPid = null;
		try {
			existingPid = Number.parseInt(fsImpl.readFileSync(lockFile, "utf8").trim(), 10);
		} catch (error) {
			if (error && error.code === "ENOENT") continue;
			return { acquired: false, reason: "Process lock exists but cannot be read; refusing to risk a duplicate instance." };
		}

		if (Number.isSafeInteger(existingPid) && existingPid > 0 && isProcessAlive(existingPid, killProcess)) {
			return { acquired: false, reason: `Another bot supervisor is already running (pid ${existingPid}).` };
		}

		try {
			fsImpl.unlinkSync(lockFile);
		} catch (error) {
			if (!error || error.code !== "ENOENT") {
				return { acquired: false, reason: "A stale process lock could not be removed; refusing to start a duplicate instance." };
			}
		}
	}

	return { acquired: false, reason: "Could not safely acquire the process lock after a concurrent startup attempt." };
}

function getRestartPlan(restartTimes, now, options = {}) {
	const windowMs = options.windowMs || 10 * 60 * 1000;
	const maxRestarts = options.maxRestarts || 5;
	const baseBackoffMs = options.baseBackoffMs || 5000;
	const maxBackoffMs = options.maxBackoffMs || 5 * 60 * 1000;
	const recent = restartTimes.filter(timestamp => now - timestamp < windowMs);

	if (recent.length >= maxRestarts) {
		return { blocked: true, attempts: recent.length, delayMs: null, restartTimes: recent };
	}

	const attempts = recent.length + 1;
	const delayMs = Math.min(baseBackoffMs * (2 ** recent.length), maxBackoffMs);
	return { blocked: false, attempts, delayMs, restartTimes: [...recent, now] };
}

module.exports = { acquirePidLock, getRestartPlan };
