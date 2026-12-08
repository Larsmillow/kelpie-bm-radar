import type { Metadata } from "next";
import { cookies } from "next/headers";
import VentureRadarWorkspace from "@/components/VentureRadarWorkspace";
import { LocaleProvider } from "@/lib/i18n";
import { getDocumentTitle, LOCALE_COOKIE, normalizeLocale } from "@/lib/i18n-shared";
import {
  getBaseModels,
  getDiscoveryStats,
  getStorageStatus,
  getStoredModels,
  mergeBaseAndCustomModels,
} from "@/lib/serverStore";

export const dynamic = "force-dynamic";

type SearchParamsInput = Promise<{ lang?: string }>;

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParamsInput;
}): Promise<Metadata> {
  const sp = await searchParams;
  const cookieStore = await cookies();
  const locale = normalizeLocale(sp?.lang || cookieStore.get(LOCALE_COOKIE)?.value);
  return {
    title: getDocumentTitle(locale),
  };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: SearchParamsInput;
}) {
  const sp = await searchParams;
  const cookieStore = await cookies();
  const initialLocale = normalizeLocale(sp?.lang || cookieStore.get(LOCALE_COOKIE)?.value);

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
    <LocaleProvider initialLocale={initialLocale}>
      <VentureRadarWorkspace
        initialModels={initialModels}
        initialStoredModels={initialStoredModels}
        initialFunnelStats={initialFunnelStats}
        initialStorageStatus={initialStorageStatus}
      />
    </LocaleProvider>
  );
}
