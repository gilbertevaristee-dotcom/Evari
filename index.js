/**
 * @author NTKhang
 * ! The source code is written by NTKhang, please don't change the author's name everywhere. Thank you for using
 * ! Official source code: https://github.com/ntkhang03/Goat-Bot-V2
 * ! If you do not download the source code from the above address, you are using an unknown version and at risk of having your account hacked
 *
 * English:
 * ! Please do not change the below code, it is very important for the project.
 * It is my motivation to maintain and develop the project for free.
 * ! If you change it, you will be banned forever
 * Thank you for using
 *
 * Vietnamese:
 * ! Vui lòng không thay đổi mã bên dưới, nó rất quan trọng đối với dự án.
 * Nó là động lực để tôi duy trì và phát triển dự án miễn phí.
 * ! Nếu bạn thay đổi nó, bạn sẽ bị cấm vĩnh viễn
 * Cảm ơn bạn đã sử dụng
 */

const { spawn } = require("child_process");
const path = require("path");
const log = require("./logger/log.js");
const {
	acquirePidLock,
	getRestartPlan
} = require("./bot/processSupervisor");

const lock = acquirePidLock(path.join(__dirname, ".bot.pid"));
if (!lock.acquired) {
	log.err("STARTUP", lock.reason || "Another bot instance is already running; refusing to start a duplicate.");
	process.exit(1);
}
if (lock.lockUnavailable) {
	log.warn("STARTUP", lock.reason || "Process lock unavailable; duplicate-process protection is disabled on this host.");
}

// Keep the lock for the lifetime of the supervisor, not the login child.
process.on("exit", lock.release);

const RESTART_WINDOW_MS = 10 * 60 * 1000;
const MAX_RESTARTS_PER_WINDOW = 5;
const BASE_BACKOFF_MS = 5000;
const MAX_BACKOFF_MS = 5 * 60 * 1000;

let restartTimes = [];
let currentChild = null;
let restartTimer = null;
let shuttingDown = false;

function stopChild() {
	if (!currentChild || currentChild.exitCode !== null || currentChild.signalCode !== null) return;
	try {
		currentChild.kill("SIGTERM");
	} catch (error) {
		log.warn("STARTUP", "Could not stop login worker cleanly", error);
	}
}

function shutdown(signal) {
	if (shuttingDown) return;
	shuttingDown = true;
	if (restartTimer) {
		clearTimeout(restartTimer);
		restartTimer = null;
	}
	stopChild();
	if (signal) process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("exit", () => shutdown());

function scheduleRestart() {
	const plan = getRestartPlan(restartTimes, Date.now(), {
		windowMs: RESTART_WINDOW_MS,
		maxRestarts: MAX_RESTARTS_PER_WINDOW,
		baseBackoffMs: BASE_BACKOFF_MS,
		maxBackoffMs: MAX_BACKOFF_MS
	});
	restartTimes = plan.restartTimes;

	if (plan.blocked) {
		log.err(
			"RESTART",
			`Refusing to restart: ${plan.attempts} restart attempts in the last ${RESTART_WINDOW_MS / 60000} minutes. Check the Facebook session and logs, then restart manually.`
		);
		return;
	}

	log.info("RESTART", `Restarting Project... (attempt ${plan.attempts}, waiting ${Math.round(plan.delayMs / 1000)}s)`);
	restartTimer = setTimeout(() => {
		restartTimer = null;
		startProject();
	}, plan.delayMs);
}

function startProject() {
	if (shuttingDown) return;

	let child;
	try {
		// No shell: pass the executable and arguments directly.
		child = spawn(process.execPath, ["OmegA.js"], {
			cwd: __dirname,
			stdio: "inherit"
		});
	} catch (error) {
		log.err("STARTUP", "Could not spawn the bot worker", error);
		scheduleRestart();
		return;
	}

	currentChild = child;
	child.once("error", error => {
		log.err("STARTUP", "Bot worker process error", error);
	});
	child.once("close", code => {
		if (currentChild === child) currentChild = null;
		if (shuttingDown || code !== 2) return;
		scheduleRestart();
	});
}

startProject();

const express = require("express");
const app = express();

app.get("/", (req, res) => {
	res.send("Bot is running!");
});

const PORT = process.env.PORT || 3000;
const uptimeServer = app.listen(PORT, "0.0.0.0", () => {
	log.info("UPTIME", `Uptime server running on port ${PORT}`);
});
uptimeServer.on("error", err => {
	if (err.code === "EADDRINUSE")
		log.warn("UPTIME", `Port ${PORT} is already in use — uptime server disabled`);
	else
		log.err("UPTIME", "Uptime server error", err);
});
