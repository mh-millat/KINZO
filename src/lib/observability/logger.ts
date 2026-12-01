import "server-only";

type LogLevel = "info" | "warn" | "error";

function emitLog(
  level: LogLevel,
  event: string,
  fields?: Record<string, unknown>,
) {
  const payload = {
    ts: new Date().toISOString(),
    level,
    service: "kinzo-web",
    event,
    ...(fields ?? {}),
  };

  const line = JSON.stringify(payload);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export function logInfo(event: string, fields?: Record<string, unknown>) {
  emitLog("info", event, fields);
}

export function logWarn(event: string, fields?: Record<string, unknown>) {
  emitLog("warn", event, fields);
}

export function logError(
  event: string,
  error: unknown,
  fields?: Record<string, unknown>,
) {
  emitLog("error", event, {
    ...(fields ?? {}),
    errorMessage: error instanceof Error ? error.message : String(error),
  });
}

export async function measureSlowOperation<T>(
  operationName: string,
  fn: () => Promise<T>,
  thresholdMs = 500,
): Promise<T> {
  const start = Date.now();
  try {
    return await fn();
  } finally {
    const durationMs = Date.now() - start;
    if (durationMs >= thresholdMs) {
      logWarn("slow_operation", {
        operation: operationName,
        durationMs,
        thresholdMs,
      });
    }
  }
}
