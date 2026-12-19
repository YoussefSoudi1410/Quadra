import type { MethodCategory, MethodId } from '../engine/registry';

export interface HistoryRecord {
  id: string;
  name: string;
  methodId: MethodId;
  methodName: string;
  category: MethodCategory;
  equation: string;
  params: Record<string, string>;
  points?: Array<{ x: string; y: string }>;
  resultValue: number | null;
  finalError: number | null;
  iterations: number;
  converged: boolean;
  message: string;
  executionMs: number;
  timestamp: string;
  saved: boolean;
}

const HISTORY_KEY = 'quadra_history_v1';
const MAX_HISTORY_ITEMS = 250;

export function loadHistory(): HistoryRecord[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoryRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveHistory(records: HistoryRecord[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(records.slice(0, MAX_HISTORY_ITEMS)));
  } catch {
    // Ignore quota errors
  }
}

export function addHistoryRecord(
  record: Omit<HistoryRecord, 'id' | 'timestamp' | 'saved'>
): HistoryRecord[] {
  const existing = loadHistory();
  const next: HistoryRecord = {
    ...record,
    id: `qr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    saved: false,
  };
  const updated = [next, ...existing].slice(0, MAX_HISTORY_ITEMS);
  saveHistory(updated);
  return updated;
}

export function toggleSavedRecord(id: string): HistoryRecord[] {
  const updated = loadHistory().map((r) =>
    r.id === id ? { ...r, saved: !r.saved } : r
  );
  saveHistory(updated);
  return updated;
}

export function renameRecord(id: string, name: string): HistoryRecord[] {
  const trimmed = name.trim();
  if (!trimmed) return loadHistory();
  const updated = loadHistory().map((r) =>
    r.id === id ? { ...r, name: trimmed } : r
  );
  saveHistory(updated);
  return updated;
}

export function deleteHistoryRecord(id: string): HistoryRecord[] {
  const updated = loadHistory().filter((r) => r.id !== id);
  saveHistory(updated);
  return updated;
}

export function clearAllHistory(keepSaved = false): HistoryRecord[] {
  const updated = keepSaved ? loadHistory().filter((r) => r.saved) : [];
  saveHistory(updated);
  return updated;
}

export function exportHistoryJson(): string {
  return JSON.stringify(
    {
      application: 'QUADRA',
      exportedAt: new Date().toISOString(),
      records: loadHistory(),
    },
    null,
    2
  );
}

export function importHistoryJson(rawJson: string): HistoryRecord[] {
  const parsed = JSON.parse(rawJson);
  const incoming: HistoryRecord[] = Array.isArray(parsed)
    ? parsed
    : Array.isArray(parsed?.records)
      ? parsed.records
      : [];
  if (!incoming.length) throw new Error('No valid history records found in file');
  const existing = loadHistory();
  const seen = new Set(existing.map((r) => r.id));
  const merged = [...existing];
  for (const rec of incoming) {
    if (rec && rec.id && rec.methodId && !seen.has(rec.id)) {
      merged.push(rec);
      seen.add(rec.id);
    }
  }
  merged.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  saveHistory(merged);
  return merged;
}
