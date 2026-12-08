import modelsData from "@/data/models.json";
import { DEFAULT_STRATEGY, evaluatePortfolio } from "@/lib/scoring";
import { BusinessModelCard, DiscoveryFunnelStats } from "@/types/radar";

export interface StorageStatus {
  configured: boolean;
  connected: boolean;
  provider: "upstash" | "vercel_kv" | "memory";
  label: string;
}

interface DigestHistoryEntry {
  id: string;
  sentAt: string;
}

interface GlobalMemoryStore {
  kv: Map<string, unknown>;
}

const KEY_CUSTOM_MODELS = "vr:custom_models:v1";
const KEY_FUNNEL_STATS = "vr:funnel_stats:v1";
const KEY_TG_RECENT_IDS = "vr:tg_recent_ids:v1";
const BASE_RAW_SCANNED_SEED = 420;
const MAX_STORED_CUSTOM_MODELS = 120;
const MAX_TG_RECENT_ENTRIES = 20;

const globalStoreRef = globalThis as typeof globalThis & {
  __kelpieRadarMemStore?: GlobalMemoryStore;
};

function getMemMap(): Map<string, unknown> {
  if (!globalStoreRef.__kelpieRadarMemStore) {
    globalStoreRef.__kelpieRadarMemStore = { kv: new Map<string, unknown>() };
  }
  return globalStoreRef.__kelpieRadarMemStore.kv;
}

function getKvConfig(): {
  url: string;
  token: string;
  provider: "upstash" | "vercel_kv";
} | null {
  const upstashUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const upstashToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (upstashUrl && upstashToken) {
    return {
      url: upstashUrl.replace(/\/+$/, ""),
      token: upstashToken,
      provider: "upstash",
    };
  }

  const kvUrl = process.env.KV_REST_API_URL?.trim();
  const kvToken = process.env.KV_REST_API_TOKEN?.trim();
  if (kvUrl && kvToken) {
    return {
      url: kvUrl.replace(/\/+$/, ""),
      token: kvToken,
      provider: "vercel_kv",
    };
  }

  return null;
}

export function getStorageStatus(): StorageStatus {
  const cfg = getKvConfig();
  if (!cfg) {
    return {
      configured: false,
      connected: false,
      provider: "memory",
      label: "Резервный кэш в памяти (Redis не подключён)",
    };
  }
  return {
    configured: true,
    connected: true,
    provider: cfg.provider,
    label: "Облачная БД: Upstash Redis (подключена)",
  };
}

async function kvGet<T>(key: string): Promise<T | null> {
  const mem = getMemMap();
  const cfg = getKvConfig();

  if (cfg) {
    try {
      const res = await fetch(cfg.url, {
        method: "POST",
        signal: AbortSignal.timeout(4000),
        headers: {
          Authorization: `Bearer ${cfg.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(["GET", key]),
        cache: "no-store",
      });

      if (res.ok) {
        const data = (await res.json()) as { result?: unknown };
        if (data?.result !== undefined && data.result !== null) {
          const parsed =
            typeof data.result === "string"
              ? (JSON.parse(data.result) as T)
              : (data.result as T);
          mem.set(key, parsed);
          return parsed;
        }
      }
    } catch {
      // Silently fall back to in-memory cache
    }
  }

  return mem.has(key) ? (mem.get(key) as T) : null;
}

async function kvSet<T>(key: string, value: T): Promise<void> {
  const mem = getMemMap();
  mem.set(key, value);

  const cfg = getKvConfig();
  if (!cfg) return;

  try {
    await fetch(cfg.url, {
      method: "POST",
      signal: AbortSignal.timeout(4000),
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(["SET", key, JSON.stringify(value)]),
      cache: "no-store",
    });
  } catch {
    // Graceful fallback already persisted in mem map
  }
}

function dedupeCards(cards: BusinessModelCard[]): BusinessModelCard[] {
  const seenIds = new Set<string>();
  const seenCompanies = new Set<string>();
  const result: BusinessModelCard[] = [];

  for (const card of cards) {
    const id = String(card.id || "").trim();
    const companyKey = String(card.exampleCompany || "").toLowerCase().trim();
    if (!id || seenIds.has(id)) continue;
    if (companyKey && seenCompanies.has(companyKey)) continue;
    seenIds.add(id);
    if (companyKey) seenCompanies.add(companyKey);
    result.push(card);
  }
  return result;
}

export function getBaseModels(): BusinessModelCard[] {
  return modelsData as unknown as BusinessModelCard[];
}

export async function getStoredCustomModels(): Promise<BusinessModelCard[]> {
  const saved = await kvGet<BusinessModelCard[]>(KEY_CUSTOM_MODELS);
  if (!Array.isArray(saved)) return [];
  const cleaned = saved.filter(
    (c) => !/^AcmeMicroNotes/i.test(String(c?.exampleCompany || ""))
  );
  if (cleaned.length !== saved.length) {
    kvSet(KEY_CUSTOM_MODELS, cleaned).catch(() => {});
  }
  return cleaned;
}

export async function saveStoredModels(
  newCards: BusinessModelCard[]
): Promise<BusinessModelCard[]> {
  if (!newCards.length) return getStoredCustomModels();
  const baseCompanies = new Set(
    getBaseModels().map((m) => m.exampleCompany.toLowerCase().trim())
  );
  const incoming = newCards.filter(
    (c) => !baseCompanies.has(String(c.exampleCompany || "").toLowerCase().trim())
  );
  const existing = await getStoredCustomModels();
  const merged = dedupeCards([...incoming, ...existing]).slice(0, MAX_STORED_CUSTOM_MODELS);
  await kvSet(KEY_CUSTOM_MODELS, merged);
  return merged;
}

export function mergeBaseAndCustomModels(
  customModels: BusinessModelCard[]
): BusinessModelCard[] {
  const base = getBaseModels();
  const seenIds = new Set(base.map((m) => m.id));
  const seenCompanies = new Set(base.map((m) => m.exampleCompany.toLowerCase().trim()));
  const extras: BusinessModelCard[] = [];

  for (const c of customModels) {
    if (!c?.id) continue;
    const compKey = String(c.exampleCompany || "").toLowerCase().trim();
    if (seenIds.has(c.id)) continue;
    if (compKey && seenCompanies.has(compKey)) continue;
    seenIds.add(c.id);
    if (compKey) seenCompanies.add(compKey);
    extras.push(c);
  }

  return [...base, ...extras];
}

export async function getFunnelStats(
  precomputedAllModels?: BusinessModelCard[]
): Promise<DiscoveryFunnelStats> {
  const allModels =
    precomputedAllModels || mergeBaseAndCustomModels(await getStoredCustomModels());
  const { passedRanked, rejectedList } = evaluatePortfolio(allModels, {
    ...DEFAULT_STRATEGY,
    sortDirection: "strong_to_weak",
  });

  const saved = await kvGet<DiscoveryFunnelStats>(KEY_FUNNEL_STATS);
  const screened = allModels.length;
  const rawScanned = Math.max(
    BASE_RAW_SCANNED_SEED,
    saved?.rawScanned || BASE_RAW_SCANNED_SEED,
    screened
  );

  return {
    rawScanned,
    screened,
    passed: passedRanked.length,
    rejected: rejectedList.length,
    updatedAt: saved?.updatedAt || new Date().toISOString(),
    sourcesLabel: saved?.sourcesLabel || "YC Top Companies + HN Show HN",
  };
}

export async function recordDiscoveryRun(options: {
  rawScannedDelta: number;
  sourcesLabel?: string;
}): Promise<DiscoveryFunnelStats> {
  const customModels = await getStoredCustomModels();
  const allModels = mergeBaseAndCustomModels(customModels);
  const { passedRanked, rejectedList } = evaluatePortfolio(allModels, {
    ...DEFAULT_STRATEGY,
    sortDirection: "strong_to_weak",
  });

  const prev = await kvGet<DiscoveryFunnelStats>(KEY_FUNNEL_STATS);
  const prevRaw = Math.max(BASE_RAW_SCANNED_SEED, prev?.rawScanned || BASE_RAW_SCANNED_SEED);
  const delta = Math.max(1, Math.round(options.rawScannedDelta));
  const nextStats: DiscoveryFunnelStats = {
    rawScanned: Math.max(allModels.length, prevRaw + delta),
    screened: allModels.length,
    passed: passedRanked.length,
    rejected: rejectedList.length,
    updatedAt: new Date().toISOString(),
    sourcesLabel: options.sourcesLabel || prev?.sourcesLabel || "YC Top Companies + HN Show HN",
  };

  await kvSet(KEY_FUNNEL_STATS, nextStats);
  return nextStats;
}

export async function getMergedModelsSnapshot() {
  const customModels = await getStoredCustomModels();
  const allModels = mergeBaseAndCustomModels(customModels);
  const funnelStats = await getFunnelStats(allModels);

  return {
    baseModelsCount: getBaseModels().length,
    customModels,
    allModels,
    funnelStats,
    storage: getStorageStatus(),
  };
}

export async function getRecentDigestModelIds(): Promise<string[]> {
  const entries = await kvGet<DigestHistoryEntry[]>(KEY_TG_RECENT_IDS);
  if (!Array.isArray(entries)) return [];
  const cutoffMs = Date.now() - 5 * 24 * 60 * 60 * 1000;
  return entries
    .filter((e) => e && e.id && Date.parse(e.sentAt || "") > cutoffMs)
    .map((e) => e.id);
}

export const getStoredModels = getStoredCustomModels;
export const getDiscoveryStats = getFunnelStats;

export async function recordDigestSentIds(ids: string[]): Promise<void> {
  const cleanIds = ids.filter(Boolean);
  if (!cleanIds.length) return;
  const now = new Date().toISOString();
  const prev = (await kvGet<DigestHistoryEntry[]>(KEY_TG_RECENT_IDS)) || [];
  const added = cleanIds.map((id) => ({ id, sentAt: now }));
  const merged: DigestHistoryEntry[] = [];
  const seen = new Set<string>();

  for (const entry of [...added, ...prev]) {
    if (!entry?.id || seen.has(entry.id)) continue;
    seen.add(entry.id);
    merged.push(entry);
    if (merged.length >= MAX_TG_RECENT_ENTRIES) break;
  }

  await kvSet(KEY_TG_RECENT_IDS, merged);
}
