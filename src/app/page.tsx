import VentureRadarWorkspace from "@/components/VentureRadarWorkspace";
import {
  getBaseModels,
  getDiscoveryStats,
  getStorageStatus,
  getStoredModels,
  mergeBaseAndCustomModels,
} from "@/lib/serverStore";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const initialModels = getBaseModels();
  const initialStoredModels = await getStoredModels().catch(() => []);
  const mergedModels = mergeBaseAndCustomModels(initialStoredModels);
  const initialFunnelStats = await getDiscoveryStats(mergedModels).catch(() => ({
    rawScanned: 148,
    screened: mergedModels.length,
    passed: mergedModels.filter((m) => m.passedAll).length,
    rejected: mergedModels.filter((m) => !m.passedAll).length,
    updatedAt: "",
    sourcesLabel: "YC Top Companies + HN Show HN",
  }));
  const initialStorageStatus = getStorageStatus();

  return (
    <VentureRadarWorkspace
      initialModels={initialModels}
      initialStoredModels={initialStoredModels}
      initialFunnelStats={initialFunnelStats}
      initialStorageStatus={initialStorageStatus}
    />
  );
}
