export const NO_SHOW_SECONDS = 180;

export function getRemainingNoShowSeconds(
  calledAtIso: string,
  clockOffsetMs: number,
  nowMs: number = Date.now()
): number {
  const calledAtMs = new Date(calledAtIso).getTime();
  if (!Number.isFinite(calledAtMs)) return NO_SHOW_SECONDS;

  const adjustedNowMs = nowMs + clockOffsetMs;
  const elapsedSeconds = Math.floor((adjustedNowMs - calledAtMs) / 1000);
  return Math.max(0, NO_SHOW_SECONDS - elapsedSeconds);
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
