# Compatibility and runtime notes

## Startup supervisor hardening

- Branch: `fca/e2ee-inbox-fix`
- Reference: `nirzon-islam/Bot-by-Nirzon` (`main`), a copy/fork of the EryXen GoatBot-Pro source.
- OmegA child entrypoint remains `OmegA.js`; the FCA provider, login flow, E2EE inbox bridge, and AutoSeen implementation are not changed by this patch.
- Adds an exclusive `.bot.pid` supervisor lock. A live PID blocks a second instance; stale locks are reclaimed; an existing but unreadable lock fails closed. If the host filesystem cannot create the lock, startup remains available and logs that duplicate-process protection is unavailable.
- Adds exponential restart backoff (5 seconds doubling to a 5-minute cap) and stops automatic restarts after five attempts in a rolling ten-minute window.
- Stops the active child worker when the supervisor receives SIGINT/SIGTERM and releases only its own PID lock on exit.
- Adds unit coverage for lock acquisition, live/stale PID handling, backoff, window pruning, and restart limits.
- Adds a branch-scoped GitHub Actions workflow to syntax-check the supervisor and run its unit tests on Node.js 20.

### Evidence boundary

This is a source-level startup reliability change. It does not establish or fix Messenger Seen/read-receipt acceptance. Live Railway shutdown/restart behavior still requires deployment verification. The branch-scoped CI run must pass before this patch is considered validated.
