// "Nu online" op basis van een heartbeat-tijdstempel (lastActiveAt). De app
// schrijft dat elke ~60s terwijl 'ie zichtbaar vooraan staat; we beschouwen een
// creator als online als de laatste heartbeat minder dan de drempel geleden is.

export const ONLINE_DREMPEL_SEC = 120; // 2 minuten speling (heartbeat elke 60s)

export function isOnline(lastActiveSec?: number, nowMs: number = Date.now(), drempelSec: number = ONLINE_DREMPEL_SEC): boolean {
  if (!lastActiveSec || lastActiveSec <= 0) return false;
  const geleden = nowMs / 1000 - lastActiveSec;
  return geleden >= 0 && geleden < drempelSec;
}
