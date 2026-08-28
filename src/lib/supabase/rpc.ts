type JsonRecord = Record<string, unknown>;

export function normalizeRpcPayload(data: unknown): JsonRecord {
  if (data == null) {
    return {};
  }

  if (typeof data === "string") {
    try {
      const parsed = JSON.parse(data) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as JsonRecord;
      }
    } catch {
      return {};
    }
  }

  if (typeof data === "object" && !Array.isArray(data)) {
    return data as JsonRecord;
  }

  return {};
}
