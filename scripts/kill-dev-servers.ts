#!/usr/bin/env node

// Free only the e2e preview port (4323). The developer's own dev server
// on 4321 and the dev-server routing suite on 4322 are never touched:
// killing by process name used to take all three down.

import { execSync } from "child_process";

const PREVIEW_PORT = 4323;

try {
  const pids = execSync(`lsof -ti tcp:${PREVIEW_PORT} -sTCP:LISTEN`, { encoding: "utf8" }).split("\n").filter(Boolean);
  for (const pid of pids) process.kill(Number(pid), "SIGTERM");
  if (pids.length > 0) console.log(`Stopped stale e2e preview on port ${PREVIEW_PORT}`);
} catch {
  // lsof exits non-zero when nothing listens on the port.
}
