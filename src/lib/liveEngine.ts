import { getK5UnverifiedNote } from "@/lib/formatters";
import { canonicalRejectCode, Locale, localizeRejectCode } from "@/lib/i18n-shared";
import { BusinessModelCard, RevenueTypeTag } from "@/types/radar";

interface YcCompany {
  id: number;
  name: string;
  slug: string;
  website?: string;
  all_locations?: string;
  one_liner?: string;
  long_description?: string;
  industry?: string;
  subindustry?: string;
  industries?: string[];
  tags?: string[];
  regions?: string[];
  status?: string;
  team_size?: number;
  batch?: string;
  url?: string;
}

interface HnStory {
  objectID?: string;
  title?: string;
  url?: string;
  created_at?: string;
  points?: number;
  story_text?: string;
}

interface SiteTelemetry {
  reachable: boolean;
  finalUrl: string;
  domain: string;
  title: string;
  description: string;
  textSnippet: string;
  hasPricingPage: boolean;
  recurringSignals: string[];
  riskSignals: string[];
}

interface WikipediaEvidence {
  found: boolean;
  title: string;
  url: string;
  extract: string;
}

interface ScaleVerificationResult {
  confirmed300m: boolean;
  evidenceSummary: string;
  extractedValuationLabel: string | null;
  extractedOrderUsdM: number | null;
  matchedSourceLabel: string | null;
}

let ycTopCache: YcCompany[] | null = null;
let ycTopCacheAt = 0;

const CIS_KEYWORDS = [
  "russia",
  "moscow",
  "belarus",
  "minsk",
  "kazakhstan",
  "almaty",
  "astana",
  "uzbekistan",
  "tashkent",
  "kyrgyzstan",
  "bishkek",
  "armenia",
  "yerevan",
  "azerbaijan",
  "baku",
  "tajikistan",
  ".ru",
  ".by",
  ".kz",
  ".uz",
];

export async function getYcTopCompanies(): Promise<YcCompany[]> {
  if (ycTopCache && Date.now() - ycTopCacheAt < 1000 * 60 * 30) {
    return ycTopCache;
  }
  try {
    const res = await fetch("https://yc-oss.github.io/api/companies/top.json", {
      signal: AbortSignal.timeout(6000),
      headers: { "User-Agent": "VentureRadar/1.0" },
    });
    if (res.ok) {
      const data = (await res.json()) as YcCompany[];
      ycTopCache = data;
      ycTopCacheAt = Date.now();
      return data;
    }
  } catch {
    // ignore network timeout
  }
  return ycTopCache || [];
}

async function searchHnPress(query: string): Promise<HnStory[]> {
  try {
    const u = new URL("https://hn.algolia.com/api/v1/search");
    u.searchParams.set("query", query);
    u.searchParams.set("tags", "story");
    u.searchParams.set("hitsPerPage", "6");
    const res = await fetch(u.toString(), {
      signal: AbortSignal.timeout(4500),
    });
    if (res.ok) {
      const json = await res.json();
      return (json.hits || []) as HnStory[];
    }
  } catch {
    // ignore
  }
  return [];
}

async function fetchRecentShowHnStories(): Promise<HnStory[]> {
  try {
    const u = new URL("https://hn.algolia.com/api/v1/search_by_date");
    u.searchParams.set("tags", "show_hn");
    u.searchParams.set("hitsPerPage", "45");
    const res = await fetch(u.toString(), {
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const json = await res.json();
      const hits = (json.hits || []) as HnStory[];
      if (hits.length > 0) return hits;
    }
  } catch {
    // fallback below
  }

  try {
    const u = new URL("https://hn.algolia.com/api/v1/search_by_date");
    u.searchParams.set("query", "Show HN");
    u.searchParams.set("tags", "story");
    u.searchParams.set("hitsPerPage", "45");
    const res = await fetch(u.toString(), {
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const json = await res.json();
      return (json.hits || []) as HnStory[];
    }
  } catch {
    // ignore
  }
  return [];
}

async function queryWikipediaCompany(rawTerm: string): Promise<WikipediaEvidence> {
  const empty: WikipediaEvidence = { found: false, title: "", url: "", extract: "" };
  const cleaned = rawTerm
    .replace(/^https?:\/\/(www\.)?/i, "")
    .split("/")[0]
    .replace(/\.(com|io|ai|co|org|net|app|dev|so)$/i, "")
    .trim();

  if (!cleaned || cleaned.length < 2) return empty;
  // Skip long multi-word Russian niche prompts that are not company names
  if (/[а-яА-ЯёЁ]/.test(cleaned) && cleaned.split(/\s+/).length > 3) {
    return empty;
  }

  try {
    const searchUrl = new URL("https://en.wikipedia.org/w/api.php");
    searchUrl.searchParams.set("action", "query");
    searchUrl.searchParams.set("list", "search");
    searchUrl.searchParams.set("srsearch", `${cleaned} software OR company OR platform`);
    searchUrl.searchParams.set("srlimit", "5");
    searchUrl.searchParams.set("format", "json");

    const sRes = await fetch(searchUrl.toString(), {
      signal: AbortSignal.timeout(4000),
      headers: {
        "User-Agent": "VentureRadarBot/1.0 (https://kelpie-venture-radar.vercel.app)",
      },
    });
    if (!sRes.ok) return empty;
    const sData = (await sRes.json()) as {
      query?: { search?: Array<{ title?: string; snippet?: string }> };
    };
    const hits = sData?.query?.search || [];
    if (!hits.length) return empty;

    const keyToken = cleaned.toLowerCase().split(/\s+/)[0];
    const companyRe =
      /software|company|platform|founded|inc\.|corp|saas|startup|analytics|headquartered|revenue|valuation|y combinator/i;
    const matchedHit =
      hits.find(
        (h) =>
          (h.title || "").toLowerCase().includes(keyToken) &&
          companyRe.test(`${h.title} ${h.snippet || ""}`)
      ) ||
      hits.find(
        (h) =>
          companyRe.test(`${h.title} ${h.snippet || ""}`) &&
          (h.snippet || "").toLowerCase().includes(keyToken)
      ) ||
      hits.find((h) => (h.title || "").toLowerCase().includes(keyToken)) ||
      hits.find((h) => (h.snippet || "").toLowerCase().includes(keyToken));
    if (!matchedHit?.title) return empty;

    const exactTitle = matchedHit.title;

    // Fetch REST summary + intro/full extract in parallel for scale/ARR mentions
    const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(exactTitle.replace(/\s+/g, "_"))}`;
    const extractUrl = new URL("https://en.wikipedia.org/w/api.php");
    extractUrl.searchParams.set("action", "query");
    extractUrl.searchParams.set("prop", "extracts");
    extractUrl.searchParams.set("explaintext", "true");
    extractUrl.searchParams.set("exchars", "6000");
    extractUrl.searchParams.set("titles", exactTitle);
    extractUrl.searchParams.set("format", "json");

    const [sumRes, extRes] = await Promise.allSettled([
      fetch(summaryUrl, {
        signal: AbortSignal.timeout(4000),
        headers: { "User-Agent": "VentureRadarBot/1.0" },
      }),
      fetch(extractUrl.toString(), {
        signal: AbortSignal.timeout(4000),
        headers: { "User-Agent": "VentureRadarBot/1.0" },
      }),
    ]);

    let pageUrl = `https://en.wikipedia.org/wiki/${encodeURIComponent(exactTitle.replace(/\s+/g, "_"))}`;
    let summaryText = "";

    if (sumRes.status === "fulfilled" && sumRes.value.ok) {
      const sumJson = (await sumRes.value.json()) as {
        extract?: string;
        content_urls?: { desktop?: { page?: string } };
      };
      if (sumJson?.content_urls?.desktop?.page) {
        pageUrl = sumJson.content_urls.desktop.page;
      }
      if (sumJson?.extract) {
        summaryText = sumJson.extract;
      }
    }

    let fullExtract = "";
    if (extRes.status === "fulfilled" && extRes.value.ok) {
      const extJson = (await extRes.value.json()) as {
        query?: { pages?: Record<string, { extract?: string }> };
      };
      const pages = extJson?.query?.pages || {};
      const firstPage = Object.values(pages)[0];
      if (firstPage?.extract) {
        fullExtract = firstPage.extract;
      }
    }

    const combinedExtract = (fullExtract || summaryText).replace(/\s+/g, " ").trim().slice(0, 3200);
    if (!combinedExtract) return empty;

    return {
      found: true,
      title: exactTitle,
      url: pageUrl,
      extract: combinedExtract,
    };
  } catch {
    return empty;
  }
}

function evaluatePublicScaleEvidence(params: {
  wiki: WikipediaEvidence;
  ycMatch?: YcCompany;
  siteInfo: SiteTelemetry | null;
  stories?: HnStory[];
  locale?: Locale;
}): ScaleVerificationResult {
  const isEn = params.locale === "en";
  const sources: Array<{ label: string; text: string }> = [];
  if (params.wiki.found && params.wiki.extract) {
    sources.push({ label: `Wikipedia (${params.wiki.title})`, text: params.wiki.extract });
  }
  if (params.ycMatch) {
    const ycText = `${params.ycMatch.one_liner || ""} ${params.ycMatch.long_description || ""} ${params.ycMatch.status || ""}`.trim();
    if (ycText) {
      sources.push({ label: `YC Top Companies (${params.ycMatch.name})`, text: ycText });
    }
  }
  if (params.siteInfo?.reachable) {
    const sText = `${params.siteInfo.title} ${params.siteInfo.description} ${params.siteInfo.textSnippet}`.trim();
    if (sText) {
      sources.push({
        label: isEn ? `Website ${params.siteInfo.domain}` : `Сайт ${params.siteInfo.domain}`,
        text: sText,
      });
    }
  }
  if (params.stories?.length) {
    const hnText = params.stories.map((s) => `${s.title || ""} ${s.story_text || ""}`).join(" ").trim();
    if (hnText) {
      sources.push({ label: "HN Press Index", text: hnText });
    }
  }

  let bestOrderM = 0;
  let bestLabel: string | null = null;
  let matchedSnippet = "";
  let matchedSourceLabel: string | null = null;

  for (const src of sources) {
    const billionRegex = /\$\s*(\d+(?:[.,]\d+)?)\s*(?:billion|bn|b\b)/gi;
    let m: RegExpExecArray | null;
    while ((m = billionRegex.exec(src.text)) !== null) {
      const num = parseFloat(m[1].replace(",", "."));
      if (Number.isFinite(num) && num >= 0.3) {
        const orderM = Math.round(num * 1000);
        if (orderM > bestOrderM) {
          bestOrderM = orderM;
          bestLabel = isEn
            ? `$${num}B (via ${src.label})`
            : `$${num} млрд (по данным ${src.label})`;
          matchedSourceLabel = src.label;
          const idx = Math.max(0, m.index - 45);
          matchedSnippet = src.text.slice(idx, idx + 150).trim();
        }
      }
    }

    const millionRegex = /\$\s*(\d+(?:[.,]\d+)?)\s*(?:million|mn|m\b)/gi;
    while ((m = millionRegex.exec(src.text)) !== null) {
      const num = parseFloat(m[1].replace(",", "."));
      if (Number.isFinite(num) && num >= 300) {
        const orderM = Math.round(num);
        if (orderM > bestOrderM) {
          bestOrderM = orderM;
          bestLabel = isEn
            ? `$${Math.round(num)}M (via ${src.label})`
            : `$${Math.round(num)} млн (по данным ${src.label})`;
          matchedSourceLabel = src.label;
          const idx = Math.max(0, m.index - 45);
          matchedSnippet = src.text.slice(idx, idx + 150).trim();
        }
      }
    }
  }

  if (bestOrderM >= 300 && bestLabel) {
    return {
      confirmed300m: true,
      evidenceSummary: matchedSnippet ? `${matchedSourceLabel}: "${matchedSnippet}"` : bestLabel,
      extractedValuationLabel: bestLabel,
      extractedOrderUsdM: bestOrderM,
      matchedSourceLabel,
    };
  }

  return {
    confirmed300m: false,
    evidenceSummary: getK5UnverifiedNote(params.locale || "ru"),
    extractedValuationLabel: null,
    extractedOrderUsdM: null,
    matchedSourceLabel: null,
  };
}

function normalizeUrlInput(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed) && !trimmed.includes(" ")) {
    return `https://${trimmed}`;
  }
  return null;
}

function extractMeta(html: string): { title: string; description: string; textSnippet: string } {
  const tMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const dMatch =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) ||
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i) ||
    html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i);
  const clean = (s?: string) =>
    (s || "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 320);
  const plainBody = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 2200);
  return {
    title: clean(tMatch?.[1]),
    description: clean(dMatch?.[1]),
    textSnippet: plainBody,
  };
}

async function probeWebsite(targetUrl: string): Promise<SiteTelemetry> {
  let domain = "";
  try {
    domain = new URL(targetUrl).hostname.replace(/^www\./, "");
  } catch {
    domain = targetUrl;
  }

  const empty: SiteTelemetry = {
    reachable: false,
    finalUrl: targetUrl,
    domain,
    title: "",
    description: "",
    textSnippet: "",
    hasPricingPage: false,
    recurringSignals: [],
    riskSignals: [],
  };

  try {
    const res = await fetch(targetUrl, {
      signal: AbortSignal.timeout(4500),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36",
      },
      redirect: "follow",
    });
    if (!res.ok) return empty;
    const html = (await res.text()).slice(0, 140000);
    const meta = extractMeta(html);
    let pricingHtml = "";

    try {
      const origin = new URL(res.url || targetUrl).origin;
      const pRes = await fetch(`${origin}/pricing`, {
        signal: AbortSignal.timeout(3000),
        headers: { "User-Agent": "Mozilla/5.0 Chrome/131.0.0.0" },
      });
      if (pRes.ok) {
        pricingHtml = (await pRes.text()).slice(0, 80000);
      }
    } catch {
      // optional
    }

    const combined = `${html}\n${pricingHtml}`.toLowerCase();
    const recTerms = [
      ["subscription", "подписка"],
      ["/mo", "помесячный тариф"],
      ["per month", "ежемесячный биллинг"],
      ["billed annually", "годовой контракт"],
      ["per seat", "оплата за место"],
      ["per user", "per-user тариф"],
      ["free trial", "self-serve триал"],
      ["usage", "usage-based тарификация"],
    ];
    const riskTerms = [
      ["fdic", "банковское хранение/FDIC"],
      ["member sipc", "брокерская лицензия SIPC"],
      ["broker-dealer", "брокер-дилер"],
      ["money transmitter", "лицензия переводов MTL"],
      ["escrow", "эскроу / хранение денег"],
      ["insurance carrier", "страховой риск"],
      ["underwriting", "андеррайтинг / кредит / страховка"],
      ["apr ", "кредитование / займы"],
      ["crypto exchange", "криптотрейдинг"],
      ["forex", "форекс-трейдинг"],
      ["prescription", "рецептурная медицина"],
      ["hipaa", "медицинский комплаенс HIPAA"],
      ["government", "госсектор B2G"],
    ];

    return {
      reachable: true,
      finalUrl: res.url || targetUrl,
      domain: new URL(res.url || targetUrl).hostname.replace(/^www\./, ""),
      title: meta.title,
      description: meta.description,
      textSnippet: meta.textSnippet,
      hasPricingPage: pricingHtml.length > 500 || combined.includes("/pricing"),
      recurringSignals: recTerms.filter(([k]) => combined.includes(k)).map(([, v]) => v),
      riskSignals: riskTerms.filter(([k]) => combined.includes(k)).map(([, v]) => v),
    };
  } catch {
    return empty;
  }
}

const SYSTEM_PROMPT_RU = `Ты — ведущий продуктовый и инвестиционный аналитик венчурного холдинга.
Твоя задача — оценить бизнес-модель (компанию, URL или нишу) по 5 жёстким критериям собственника и оценить сравнительный индекс запуска за 90 дней.

ЖЁСТКИЕ ПРАВИЛА СТИЛЯ И ДОСТОВЕРНОСТИ:
- СТРОГО БЕЗ ЭМОДЗИ. Ни одного эмодзи ни в одном поле.
- Пиши сухим, точным, предметным русским языком. Никакой ИИ-воды ("инновационный", "революционный", "уникальный", "оптимизировать процессы").
- ОЧЕНЬ ВАЖНО ПРО "exampleCompany" и "analogReference":
  * Поле "exampleCompany" должно ВСЕГДА содержать название ИМЕННО проверяемого кандидата/продукта из "userQuery" / "ycRegistryMatch" / "hackerNewsSeed". КАТЕГОРИЧЕСКИ ЗАПРЕЩЕНО подменять "exampleCompany" на имя крупного конкурента (не пиши GitHub, ADP, Salesforce вместо самого кандидата)!
  * КРИТИЧНО ПРО ОЦЕНКУ КОМПАНИИ И К5 ($300M+): ЗАПРЕЩЕНО выдумывать собственные $300M+ или ARR для проверяемой компании! Опирайся ТОЛЬКО на факты из "scaleVerification" / "wikipediaExtract" / "ycRegistryMatch" / "liveSiteTelemetry". Используй 3 чётких состояния К5:
    1) Если scaleVerification.confirmed300m === true: оставь "analogReference": null, пиши статус «Подтверждён ($300M+)» с реальной цифрой и годом из источников, confidence >= 84.
    2) Если scaleVerification.confirmed300m === false, но кандидат (например из YC или Show HN) на ранней стадии воспроизводит бизнес-модель конкретного известного мирового эталона масштаба $300M+ (например, ServiceTitan, Podium, Gorgias, GitHub, Datadog, Figma, Linear и т.п.) — обязательно заполни объект "analogReference": { "companyName": "Реальный эталон $300M+", "valuationWithYear": "$... (год/раунд/ARR/M&A)" }, ставь для c5_proven_300m confidence 74–78 и явно пиши в примечании К5: «Подтверждён по аналогу (<Имя эталона>, <Оценка>)».
    3) Если ни собственные цифры $300M+, ни очевидный глобальный эталон $300M+ не подтверждаются — оставь "analogReference": null, ставь c5_proven_300m.confidence <= 62 (низкая уверенность) и пиши: "${getK5UnverifiedNote("ru")}".
- Если бизнес работает только в СНГ (РФ, Казахстан, Беларусь, Узбекистан и др.) — ставь geoExcluded = true и passedAll = false.
- Особое внимание скрытым ловушкам:
  * К1 (Законно, 100% онлайн, без своей лицензии до первого клиента): отсекай телемедицину с рецептами, банкинг, брокеров, гемблинг, а также модели, требующие физического производства/монтажа IoT-датчиков или офлайн-точек.
  * К2 (Повторяющиеся деньги): проходит подписка (SaaS), usage-based плата или регулярная комиссия с повторяющихся операций; разовые покупки отсекай.
  * К3 (Не берём кредит, страховку или хранение чужих денег): отсекай BNPL, займы, страховки, кошельки, эскроу, EOR-выплаты зарплат через свой баланс. Некастодиальный сплит (Stripe Connect Direct Charges) допустим с пометкой.
  * К4 (Не трейдинг и не госсервис): отсекай крипто/акции/форекс/ставки на события и B2G/муниципальные сервисы.

Верни СТРОГО валидный JSON-объект со следующей структурой (все поля обязательны):
{
  "name": "Чёткое название бизнес-модели на русском (1 строка)",
  "sector": "Короткая категория строго на русском (2-3 слова, например: Локальный сервис, HR и кадры, Аналитика продаж)",
  "exampleCompany": "Точное имя проверяемого продукта или компании-кандидата (НЕ заменять конкурентом-аналогом!)",
  "companyUrl": "https://...",
  "companyValuation": "Подтверждённая оценка / ARR с годом или пометка о проверке К5 / аналоге",
  "valuationOrderUsdM": 300,
  "analogReference": { "companyName": "Имя глобального эталона $300M+ или пустая строка", "valuationWithYear": "$... (год/раунд)" },
  "howItMakesMoney": "На чём конкретно зарабатывает (2 плотных предложения)",
  "revenueFormat": "Формат выручки и типичный чек в $",
  "revenueTypeTag": "b2b_saas | usage_based | non_custodial_split | one_off | financial_risk",
  "requiresEnterpriseSales": false,
  "usesPaymentSplit": false,
  "highUsCompliance": false,
  "targetCustomer": "Кто конкретно платит (ЛПР и размер бизнеса)",
  "market": "География и сегмент рынка (вне СНГ)",
  "regionTag": "US / Global | EU / UK | Global SMB | APAC / AU | CIS (Excluded)",
  "failurePoint": "Конкретная практическая точка отказа на 90-дневном тесте и как её обойти",
  "falsificationTrigger": "1 конкретное условие, при котором итоговый вердикт по этой модели пересматривается",
  "sourceTitle": "Название источника об оценке/модели",
  "sourceUrl": "https://... (используй реальный проверенный URL из переданного контекста)",
  "sourceDate": "YYYY-MM-DD",
  "geoExcluded": false,
  "criteria": {
    "c1_legal_online": { "passed": true, "confidence": 88, "note": "Конкретное обоснование" },
    "c2_recurring": { "passed": true, "confidence": 90, "note": "Конкретное обоснование" },
    "c3_no_custody_credit_ins": { "passed": true, "confidence": 89, "note": "Конкретное обоснование" },
    "c4_no_trading_gov": { "passed": true, "confidence": 92, "note": "Конкретное обоснование" },
    "c5_proven_300m": { "passed": true, "confidence": 85, "note": "Конкретное обоснование с цифрой и годом или пометкой о ручной проверке" }
  },
  "primaryRejectReason": "Если хотя бы один критерий false — чёткая причина отсева, иначе пустая строка",
  "edgeCaseNote": "Если есть пограничный нюанс — укажи коротко, иначе пустая строка",
  "scoreBreakdown": {
    "mvpSpeed": 20,
    "timeToFirstDollar": 20,
    "acquisitionEase": 15,
    "lowComplianceFriction": 13,
    "entryWindow": 10
  },
  "whyThisRank": "Почему у модели именно такой индекс запуска и окно первой оплаты",
  "blueprint90d": {
    "wedgeAgainstGiant": "Узкий клин: за счёт чего новый продукт заберёт первых клиентов у гиганта",
    "weeks1_3_mvp": "Что конкретно собираем в MVP за первые 3 недели (без лишнего)",
    "weeks4_6_traction": "Конкретный канал выхода на первых 50 целевых лидов",
    "weeks7_12_monetization": "Механика получения первой оплаты картой/инвойсом",
    "defaultArpuUsd": 149,
    "defaultLeadsPerMonth": 180,
    "defaultTrialRatePct": 12,
    "defaultPaidConvPct": 28
  }
}`;

const SYSTEM_PROMPT_EN = `You are a Principal Product & Venture Strategist.
Evaluate a business model (company, URL, or niche) against the owner's 5 strict gatekeeping criteria and compute a comparative 90-day launch readiness breakdown.

STRICT STYLE & TRUTH RULES:
- ZERO EMOJIS in any field.
- Write concise, factual, US/Stripe-grade business English with ZERO Cyrillic letters and zero AI buzzwords ("innovative", "revolutionary", "seamless").
- CRITICAL ABOUT "exampleCompany" AND "analogReference":
  * "exampleCompany" MUST ALWAYS match the exact candidate product name from "userQuery" / "ycRegistryMatch" / "hackerNewsSeed". NEVER overwrite it with a giant competitor name.
  * K5 ($300M+ SCALE) TRUTH: NEVER invent valuations or ARR. Rely strictly on "scaleVerification" / "wikipediaExtract" / "ycRegistryMatch" / "liveSiteTelemetry":
    1) If scaleVerification.confirmed300m === true: set "analogReference": null, mark "Verified ($300M+)" with real number & year, confidence >= 84.
    2) If confirmed300m === false, but the early-stage candidate mirrors a known $300M+ global category leader (e.g., ServiceTitan, Podium, Gorgias, GitHub, Datadog, Linear), set "analogReference": { "companyName": "...", "valuationWithYear": "$... (year/round/ARR)" }, confidence 74–78, and note "Verified via analog (<Name>, <Valuation>)".
    3) Otherwise: set "analogReference": null, confidence <= 62, and state "${getK5UnverifiedNote("en")}".
- If the business operates primarily in CIS (Russia, Kazakhstan, Belarus, Uzbekistan, etc.), set geoExcluded = true and passedAll = false.
- Enforce K1 (100% legal online without license), K2 (recurring billing), K3 (no custody/credit/insurance), K4 (no trading/gambling/govtech), K5 ($300M+ proven scale).

Return STRICTLY valid JSON matching the exact schema below (all fields in English):
{
  "name": "Crisp 1-line English model title",
  "sector": "Short 2-3 word English category (e.g. Local Services SaaS, ATS & Recruiting)",
  "exampleCompany": "Exact candidate company name",
  "companyUrl": "https://...",
  "companyValuation": "Verified valuation/ARR with year or K5 manual-check note",
  "valuationOrderUsdM": 300,
  "analogReference": { "companyName": "Global $300M+ benchmark or empty", "valuationWithYear": "$... (year)" },
  "howItMakesMoney": "2 crisp sentences explaining monetization mechanics",
  "revenueFormat": "Pricing model and typical USD price range",
  "revenueTypeTag": "b2b_saas | usage_based | non_custodial_split | one_off | financial_risk",
  "requiresEnterpriseSales": false,
  "usesPaymentSplit": false,
  "highUsCompliance": false,
  "targetCustomer": "Exact decision-maker buyer & company size",
  "market": "Target geography & segment (outside CIS)",
  "regionTag": "US / Global | EU / UK | Global SMB | APAC / AU | CIS (Excluded)",
  "failurePoint": "Concrete failure point on a 90-day test and how to mitigate it",
  "falsificationTrigger": "1 concrete condition that would overturn the verdict",
  "sourceTitle": "Source title",
  "sourceUrl": "https://... (real URL from context)",
  "sourceDate": "YYYY-MM-DD",
  "geoExcluded": false,
  "criteria": {
    "c1_legal_online": { "passed": true, "confidence": 88, "note": "Specific rationale in English" },
    "c2_recurring": { "passed": true, "confidence": 90, "note": "Specific rationale in English" },
    "c3_no_custody_credit_ins": { "passed": true, "confidence": 89, "note": "Specific rationale in English" },
    "c4_no_trading_gov": { "passed": true, "confidence": 92, "note": "Specific rationale in English" },
    "c5_proven_300m": { "passed": true, "confidence": 85, "note": "Specific rationale with numbers/year or manual check note" }
  },
  "primaryRejectReason": "Clear English rejection reason if any criterion fails, else empty string",
  "edgeCaseNote": "Brief edge-case note if applicable, else empty string",
  "scoreBreakdown": { "mvpSpeed": 20, "timeToFirstDollar": 20, "acquisitionEase": 15, "lowComplianceFriction": 13, "entryWindow": 10 },
  "whyThisRank": "Concise explanation of 90-day launch index and payment window",
  "blueprint90d": {
    "wedgeAgainstGiant": "Narrow wedge to win early customers from incumbents",
    "weeks1_3_mvp": "Exact lean MVP scope for weeks 1–3",
    "weeks4_6_traction": "Concrete channel for first 50 targeted leads",
    "weeks7_12_monetization": "Mechanics to land first card/invoice payment",
    "defaultArpuUsd": 149,
    "defaultLeadsPerMonth": 180,
    "defaultTrialRatePct": 12,
    "defaultPaidConvPct": 28
  }
}`;

async function callLlmJson(userContext: string, locale: Locale = "ru"): Promise<Record<string, unknown> | null> {
  const sysPrompt = locale === "en" ? SYSTEM_PROMPT_EN : SYSTEM_PROMPT_RU;
  const groqKey = process.env.GROQ_API_KEY;
  if (groqKey) {
    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        signal: AbortSignal.timeout(16000),
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-120b",
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: userContext },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const content = data?.choices?.[0]?.message?.content;
        if (content) return JSON.parse(content);
      }
    } catch {
      // Fall through to Gemini
    }
  }

  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          signal: AbortSignal.timeout(16000),
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: sysPrompt }] },
            contents: [{ role: "user", parts: [{ text: userContext }] }],
            generationConfig: {
              temperature: 0.2,
              responseMimeType: "application/json",
              thinkingConfig: { thinkingBudget: 0 },
            },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const parts = (data?.candidates?.[0]?.content?.parts || []) as Array<{
          thought?: boolean;
          text?: string;
        }>;
        const text =
          parts.find((p) => !p?.thought && typeof p?.text === "string")?.text ||
          parts[parts.length - 1]?.text;
        if (text) return JSON.parse(text);
      }
    } catch {
      // Fall through to deterministic builder
    }
  }

  return null;
}

function sanitizeCard(
  raw: Record<string, unknown>,
  fallbackUrl: string,
  fallbackSourceUrl: string,
  fallbackSourceTitle: string,
  fallbackSourceDate: string,
  discoverySource: string,
  scaleCheck: ScaleVerificationResult,
  meta?: {
    isHeuristicFallback?: boolean;
    sourceVerifiedHttp?: boolean;
    hasPublicExistence?: boolean;
    pinnedCompanyName?: string;
    locale?: Locale;
  }
): BusinessModelCard {
  const locale: Locale = meta?.locale || "ru";
  const isEn = locale === "en";
  const k5Unverified = getK5UnverifiedNote(locale);
  const cObj = (raw.criteria || {}) as Record<string, Record<string, unknown>>;
  const mkCrit = (k: string, defNote: string) => ({
    passed: Boolean(cObj[k]?.passed ?? true),
    confidence: Math.max(50, Math.min(95, Number(cObj[k]?.confidence) || 78)),
    note: String(cObj[k]?.note || defNote),
  });

  const resolvedCompanyName =
    (meta?.pinnedCompanyName && meta.pinnedCompanyName.trim()) ||
    String(raw.exampleCompany || "").trim() ||
    "SaaS Startup";

  const analogObj =
    raw.analogReference && typeof raw.analogReference === "object"
      ? (raw.analogReference as { companyName?: unknown; valuationWithYear?: unknown })
      : null;
  const analogName = String(analogObj?.companyName || "").trim();
  const analogVal = String(analogObj?.valuationWithYear || "").trim();
  const targetCompanyLower = resolvedCompanyName.toLowerCase().trim();
  const hasPublicExistence = meta?.hasPublicExistence ?? true;
  const isValidAnalog =
    !scaleCheck.confirmed300m &&
    hasPublicExistence &&
    analogName.length >= 2 &&
    !/^(нет|none|null|n\/a|unknown|не найден)/i.test(analogName) &&
    analogName.toLowerCase() !== targetCompanyLower &&
    /\$\s*(?:[3-9]\d{2}|\d{4,})\s*(?:m|mn|млн)|\$\s*\d+(?:[.,]\d+)?\s*(?:b|bn|billion|млрд)/i.test(
      analogVal
    );

  const k5Crit = mkCrit("c5_proven_300m", k5Unverified);
  if (scaleCheck.confirmed300m) {
    k5Crit.passed = true;
    k5Crit.confidence = Math.max(84, k5Crit.confidence);
    if (isEn) {
      if (!/^verified\s*\(\$300m\+\)/i.test(k5Crit.note)) {
        k5Crit.note = `Verified ($300M+): ${k5Crit.note}`;
      }
    } else if (!/^подтверждён\s*\(\$300m\+\)/i.test(k5Crit.note)) {
      k5Crit.note = `Подтверждён ($300M+): ${k5Crit.note}`;
    }
  } else if (isValidAnalog) {
    k5Crit.passed = true;
    k5Crit.confidence = Math.min(80, Math.max(72, k5Crit.confidence));
    k5Crit.note = isEn
      ? `Verified via analog (${analogName}, ${analogVal}): early-stage company mirroring a $300M+ benchmark.`
      : `Подтверждён по аналогу (${analogName}, ${analogVal}): сама компания на ранней стадии, бизнес-модель подтверждена эталоном $300M+.`;
  } else {
    k5Crit.passed = false;
    k5Crit.confidence = hasPublicExistence ? Math.min(k5Crit.confidence, 62) : 54;
    k5Crit.note = k5Unverified;
  }

  const criteria = isEn
    ? {
        c1_legal_online: mkCrit("c1_legal_online", "Verified via product profile and live website."),
        c2_recurring: mkCrit("c2_recurring", "Verified recurring billing mechanics."),
        c3_no_custody_credit_ins: mkCrit("c3_no_custody_credit_ins", "Verified zero balance-sheet custody or credit risk."),
        c4_no_trading_gov: mkCrit("c4_no_trading_gov", "Verified commercial B2B customer scope."),
        c5_proven_300m: k5Crit,
      }
    : {
        c1_legal_online: mkCrit("c1_legal_online", "Проверено по профилю продукта и сайта."),
        c2_recurring: mkCrit("c2_recurring", "Проверена модель регулярной монетизации."),
        c3_no_custody_credit_ins: mkCrit("c3_no_custody_credit_ins", "Проверено отсутствие балансового риска и эскроу."),
        c4_no_trading_gov: mkCrit("c4_no_trading_gov", "Проверен сектор клиентов."),
        c5_proven_300m: k5Crit,
      };

  const geoExcluded = Boolean(raw.geoExcluded);
  const rawRejects: string[] = [];
  if (geoExcluded) rawRejects.push("ГЕО");
  if (!criteria.c1_legal_online.passed) rawRejects.push("К1");
  if (!criteria.c2_recurring.passed) rawRejects.push("К2");
  if (!criteria.c3_no_custody_credit_ins.passed) rawRejects.push("К3");
  if (!criteria.c4_no_trading_gov.passed) rawRejects.push("К4");
  if (!criteria.c5_proven_300m.passed) rawRejects.push("К5");
  const rejectedCodes = rawRejects.map((c) => localizeRejectCode(canonicalRejectCode(c), locale));

  const passedAll = rejectedCodes.length === 0;

  const sbRaw = (raw.scoreBreakdown || {}) as Record<string, unknown>;
  const scoreBreakdown = {
    mvpSpeed: Math.max(2, Math.min(isValidAnalog ? 20 : 25, Number(sbRaw.mvpSpeed) || 18)),
    timeToFirstDollar: Math.max(2, Math.min(isValidAnalog ? 20 : 25, Number(sbRaw.timeToFirstDollar) || 18)),
    acquisitionEase: Math.max(2, Math.min(20, Number(sbRaw.acquisitionEase) || 14)),
    lowComplianceFriction: Math.max(0, Math.min(15, Number(sbRaw.lowComplianceFriction) || 12)),
    entryWindow: Math.max(2, Math.min(isValidAnalog ? 12 : 15, Number(sbRaw.entryWindow) || 9)),
  };

  const baseProbability90d =
    scoreBreakdown.mvpSpeed +
    scoreBreakdown.timeToFirstDollar +
    scoreBreakdown.acquisitionEase +
    scoreBreakdown.lowComplianceFriction +
    scoreBreakdown.entryWindow;

  const compUrl = String(raw.companyUrl || fallbackUrl || "https://www.ycombinator.com/companies");
  let domain = "ycombinator.com";
  try {
    domain = new URL(compUrl).hostname.replace(/^www\./, "");
  } catch {
    domain = compUrl;
  }

  const validRevTags: RevenueTypeTag[] = [
    "b2b_saas",
    "usage_based",
    "non_custodial_split",
    "one_off",
    "financial_risk",
  ];
  const revTag = validRevTags.includes(raw.revenueTypeTag as RevenueTypeTag)
    ? (raw.revenueTypeTag as RevenueTypeTag)
    : "b2b_saas";

  const bpRaw = (raw.blueprint90d || {}) as Record<string, unknown>;

  const finalCompanyValuation = scaleCheck.confirmed300m
    ? String(
        raw.companyValuation ||
          scaleCheck.extractedValuationLabel ||
          (isEn
            ? "$300M+ (verified via public sources)"
            : "$300M+ (подтверждено открытыми источниками)")
      )
    : isValidAnalog
    ? isEn
      ? `Early stage · K5 analog: ${analogName} (${analogVal})`
      : `Ранняя стадия · аналог К5: ${analogName} (${analogVal})`
    : isEn
    ? "Manual K5 Check Required (valuation/ARR unverified)"
    : "Требуется ручная проверка К5 (оценка/ARR не подтверждены)";

  const finalOrderUsdM = scaleCheck.confirmed300m
    ? Math.max(300, Number(raw.valuationOrderUsdM) || scaleCheck.extractedOrderUsdM || 300)
    : isValidAnalog
    ? Math.max(300, Number(raw.valuationOrderUsdM) || 300)
    : Math.min(250, Math.max(10, Number(raw.valuationOrderUsdM) || 50));

  return {
    id: `live-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: String(raw.name || (isEn ? "Cloud B2B SaaS Model" : "Облачная B2B SaaS-модель")),
    sector: String(raw.sector || "B2B Software"),
    exampleCompany: resolvedCompanyName || domain,
    companyUrl: compUrl,
    companyDomain: domain,
    companyValuation: finalCompanyValuation,
    valuationOrderUsdM: finalOrderUsdM,
    howItMakesMoney: String(
      raw.howItMakesMoney ||
        (isEn
          ? "Recurring B2B SaaS subscription for cloud workflow automation."
          : "Регулярная подписка с бизнес-клиентов за облачную автоматизацию.")
    ),
    revenueFormat: String(raw.revenueFormat || (isEn ? "B2B SaaS subscription" : "B2B SaaS подписка")),
    revenueTypeTag: revTag,
    requiresEnterpriseSales: Boolean(raw.requiresEnterpriseSales),
    usesPaymentSplit: Boolean(raw.usesPaymentSplit),
    highUsCompliance: Boolean(raw.highUsCompliance),
    targetCustomer: String(raw.targetCustomer || (isEn ? "Small and Midsize Businesses (SMB)" : "Малый и средний бизнес (SMB)")),
    market: String(raw.market || (isEn ? "US / EU (Global outside CIS)" : "США / ЕС (глобальный рынок вне СНГ)")),
    regionTag: geoExcluded ? "CIS (Excluded)" : "US / Global",
    failurePoint: String(
      raw.failurePoint ||
        (isEn
          ? "Bloated onboarding when copying too many incumbent features — mitigated by launching a lean self-serve single-workflow MVP."
          : "Длинный онбординг при попытке охватить весь функционал лидера рынка — решается узким самообслуживаемым MVP одной ключевой функции.")
    ),
    falsificationTrigger: String(
      raw.falsificationTrigger ||
        (passedAll
          ? isEn
            ? "If outbound pilots demand >3-week enterprise onboarding or closed ERP integrations before upfront payment."
            : "Если в реальном аутриче клиенты потребуют онбординг >3 недель или интеграцию с закрытой ERP без предоплаты."
          : isEn
          ? `Verdict overturned if barriers (${rejectedCodes.join(", ")}) are removed and $300M+ benchmark is confirmed.`
          : `Вердикт пересматривается при полном устранении причин отсева (${rejectedCodes.join(", ")}) и подтверждении эталона $300M+.`)
    ),
    sourceTitle: String(raw.sourceTitle || fallbackSourceTitle),
    sourceUrl: String(fallbackSourceUrl || raw.sourceUrl || compUrl),
    sourceDate: String(raw.sourceDate || fallbackSourceDate).slice(0, 10),
    sourceVerifiedHttp: Boolean(meta?.sourceVerifiedHttp),
    discoverySource,
    criteria,
    geoExcluded,
    passedAll,
    rejectedCodes,
    primaryRejectReason: passedAll
      ? undefined
      : String(
          raw.primaryRejectReason ||
            (isEn
              ? `Failed criteria: ${rejectedCodes.join(", ")}`
              : `Не пройдены критерии: ${rejectedCodes.join(", ")}`)
        ),
    edgeCaseNote: raw.edgeCaseNote ? String(raw.edgeCaseNote) : undefined,
    scoreBreakdown,
    baseProbability90d: passedAll
      ? Math.min(84, Math.round(baseProbability90d * 0.9))
      : Math.min(28, baseProbability90d),
    whyThisRank: String(
      raw.whyThisRank ||
        (isEn
          ? "Comparative index weighted by MVP build speed, self-serve card payment friction, and low regulatory barriers."
          : "Сравнительный индекс рассчитан по скорости сборки MVP, простоте первой карточной оплаты и отсутствию регуляторных барьеров.")
    ),
    blueprint90d: passedAll
      ? {
          wedgeAgainstGiant: String(
            bpRaw.wedgeAgainstGiant ||
              (isEn
                ? "Focused vertical wedge with 10-minute self-serve onboarding and zero annual contracts."
                : "Узкая специализация под один сегмент SMB с запуском за 10 минут без годовых Enterprise-договоров.")
          ),
          weeks1_3_mvp: String(
            bpRaw.weeks1_3_mvp ||
              (isEn
                ? "Build core workflow, self-serve onboarding, and Stripe Checkout."
                : "Сборка ядра продукта, self-serve онбординга и биллинга Stripe.")
          ),
          weeks4_6_traction: String(
            bpRaw.weeks4_6_traction ||
              (isEn
                ? "Direct decision-maker outreach with personalized short product demos."
                : "Прямой аутрич по базе ЛПР с персонализированным демо.")
          ),
          weeks7_12_monetization: String(
            bpRaw.weeks7_12_monetization ||
              (isEn
                ? "Convert trial pilots into flat $99–$249/mo recurring subscriptions."
                : "Перевод триалов в ежемесячную подписку $99–$249/мес.")
          ),
          defaultArpuUsd: Number(bpRaw.defaultArpuUsd) || 149,
          defaultLeadsPerMonth: Number(bpRaw.defaultLeadsPerMonth) || 180,
          defaultTrialRatePct: Number(bpRaw.defaultTrialRatePct) || 12,
          defaultPaidConvPct: Number(bpRaw.defaultPaidConvPct) || 28,
        }
      : undefined,
    isLiveScanned: true,
    isHeuristicFallback: Boolean(meta?.isHeuristicFallback),
  };
}

export async function scanSingleQuery(
  query: string,
  ycPrefetched?: YcCompany,
  hnPrefetched?: { title: string; url?: string; date?: string },
  locale: Locale = "ru"
): Promise<{
  card: BusinessModelCard;
  telemetryLog: string[];
}> {
  const isEn = locale === "en";
  const telemetryLog: string[] = [];
  const qClean = query.trim();
  telemetryLog.push(isEn ? `Query received: "${qClean}"` : `Запрос принят: "${qClean}"`);

  // 1. Check YC Top Companies Registry
  const ycList = await getYcTopCompanies();
  const qLow = qClean.toLowerCase().replace(/^https?:\/\/(www\.)?/, "").split("/")[0];
  const matchedYc =
    ycPrefetched ||
    ycList.find(
      (c) =>
        c.name.toLowerCase() === qLow ||
        c.slug.toLowerCase() === qLow ||
        (c.website && c.website.toLowerCase().includes(qLow) && qLow.length >= 4)
    ) ||
    ycList.find(
      (c) =>
        qLow.length >= 4 &&
        (`${c.name} ${c.one_liner || ""} ${(c.tags || []).join(" ")}`).toLowerCase().includes(qLow)
    );

  if (matchedYc) {
    telemetryLog.push(
      isEn
        ? `Matched in Y Combinator Top Companies registry: ${matchedYc.name} (${matchedYc.batch || "YC"}, status: ${matchedYc.status || "Active"})`
        : `Найден профиль в глобальном реестре Y Combinator Top Companies: ${matchedYc.name} (${matchedYc.batch || "YC"}, статус: ${matchedYc.status || "Active"})`
    );
  } else {
    telemetryLog.push(
      isEn
        ? "No direct match in YC Top Companies — querying Wikipedia API & public press"
        : "Прямого совпадения в YC Top Companies нет — запрашиваю Wikipedia API и открытые пресс-источники"
    );
  }

  // 2. Probe URL + Wikipedia Search/Summary API + HN Press Index in parallel
  const candidateUrl =
    normalizeUrlInput(qClean) || hnPrefetched?.url || (matchedYc?.website ? matchedYc.website : null);
  const wikiLookupTerm = matchedYc?.name || qClean;
  const hnSearchTerm = matchedYc ? `${matchedYc.name}` : qClean;

  const [siteInfo, wikiInfo, stories] = await Promise.all([
    candidateUrl ? probeWebsite(candidateUrl) : Promise.resolve(null),
    hnPrefetched && !matchedYc
      ? Promise.resolve({ found: false, title: "", url: "", extract: "" })
      : queryWikipediaCompany(wikiLookupTerm),
    searchHnPress(hnSearchTerm),
  ]);

  if (siteInfo) {
    if (siteInfo.reachable) {
      telemetryLog.push(
        isEn
          ? `Site telemetry ${siteInfo.domain}: HTTP 200, /pricing=${siteInfo.hasPricingPage ? "detected" : "none"}, revenue signals: ${siteInfo.recurringSignals.join(", ") || "implicit"}`
          : `Телеметрия сайта ${siteInfo.domain}: HTTP 200, /pricing=${siteInfo.hasPricingPage ? "обнаружен" : "нет"}, сигналы выручки: ${siteInfo.recurringSignals.join(", ") || "неявные"}`
      );
    } else {
      telemetryLog.push(
        isEn
          ? `Site ${candidateUrl} blocked (Cloudflare/antibot) or unreachable — relying on Wikipedia API & press index`
          : `Сайт ${candidateUrl} закрыт (Cloudflare/антибот) или недоступен — опираемся на Wikipedia API и пресс-индекс`
      );
    }
  }

  if (wikiInfo.found) {
    telemetryLog.push(
      isEn
        ? `Wikipedia Search/Summary API: matched "${wikiInfo.title}"`
        : `Wikipedia Search/Summary API: найдена статья "${wikiInfo.title}"`
    );
  } else {
    telemetryLog.push(
      isEn
        ? "Wikipedia Search/Summary API: no dedicated company article found"
        : "Wikipedia Search/Summary API: отдельная статья о компании не найдена"
    );
  }

  // 3. Deterministic K5 ($300M+) scale fact extraction before LLM
  const scaleVerification = evaluatePublicScaleEvidence({
    wiki: wikiInfo,
    ycMatch: matchedYc,
    siteInfo,
    stories,
    locale,
  });

  if (scaleVerification.confirmed300m) {
    telemetryLog.push(
      isEn
        ? `K5 Status: Verified ($300M+) — ${scaleVerification.extractedValuationLabel}`
        : `Статус К5: Подтверждён ($300M+) — ${scaleVerification.extractedValuationLabel}`
    );
  } else {
    telemetryLog.push(
      isEn
        ? "K5 Status: no direct $300M+ numbers in open sources — checking global $300M+ analog or marking Manual Review"
        : "Статус К5: прямые цифры $300M+ в открытой выдаче не найдены — проверяем наличие глобального аналога $300M+ или ставим «Требуется ручная проверка К5»"
    );
  }

  const bestStory = stories.find((s) => s.url) || stories[0];
  if (bestStory?.url) {
    telemetryLog.push(
      isEn
        ? `Matched HN Algolia source: "${(bestStory.title || "").slice(0, 70)}" (${(bestStory.created_at || "").slice(0, 10)})`
        : `Найден источник в HN Algolia: "${(bestStory.title || "").slice(0, 70)}" (${(bestStory.created_at || "").slice(0, 10)})`
    );
  }

  const verifiedSourceUrl =
    (wikiInfo.found ? wikiInfo.url : "") ||
    (matchedYc?.slug ? `https://www.ycombinator.com/companies/${matchedYc.slug}` : "") ||
    hnPrefetched?.url ||
    bestStory?.url ||
    siteInfo?.finalUrl ||
    `https://hn.algolia.com/?q=${encodeURIComponent(qClean)}`;

  const verifiedSourceTitle = wikiInfo.found
    ? `Wikipedia — ${wikiInfo.title}`
    : matchedYc
    ? `Y Combinator Official Company Profile — ${matchedYc.name} (${matchedYc.status || "Top Company"})`
    : hnPrefetched?.title
    ? `Hacker News (Show HN) — ${hnPrefetched.title}`
    : bestStory?.title
    ? `Press / HN Index — ${bestStory.title}`
    : siteInfo?.title
    ? `${siteInfo.domain} — ${siteInfo.title}`
    : `Open Web Search Index — ${qClean}`;

  const verifiedSourceDate =
    hnPrefetched?.date?.slice(0, 10) ||
    (bestStory?.created_at ? bestStory.created_at.slice(0, 10) : "") ||
    new Date().toISOString().slice(0, 10);

  const verifiedCompanyUrl =
    siteInfo?.finalUrl ||
    matchedYc?.website ||
    hnPrefetched?.url ||
    bestStory?.url ||
    (wikiInfo.found ? wikiInfo.url : "") ||
    "https://www.ycombinator.com/companies";

  // 4. Synthesize via LLM grounded strictly on verified public telemetry
  const contextPayload = JSON.stringify(
    {
      userQuery: qClean,
      scaleVerification,
      wikipediaExtract: wikiInfo.found
        ? { title: wikiInfo.title, url: wikiInfo.url, extract: wikiInfo.extract.slice(0, 1600) }
        : null,
      ycRegistryMatch: matchedYc
        ? {
            name: matchedYc.name,
            website: matchedYc.website,
            locations: matchedYc.all_locations,
            oneLiner: matchedYc.one_liner,
            description: (matchedYc.long_description || "").slice(0, 700),
            industries: matchedYc.industries,
            tags: matchedYc.tags,
            status: matchedYc.status,
            teamSize: matchedYc.team_size,
          }
        : null,
      liveSiteTelemetry: siteInfo
        ? {
            reachable: siteInfo.reachable,
            domain: siteInfo.domain,
            title: siteInfo.title,
            description: siteInfo.description,
            hasPricingPage: siteInfo.hasPricingPage,
            recurringSignals: siteInfo.recurringSignals,
            riskSignals: siteInfo.riskSignals,
          }
        : null,
      hackerNewsSeed: hnPrefetched || null,
      pressMentions: stories.slice(0, 4).map((s) => ({
        title: s.title,
        url: s.url,
        date: s.created_at?.slice(0, 10),
      })),
      verifiedSourceUrl,
      verifiedSourceDate,
    },
    null,
    2
  );

  const llmJson = await callLlmJson(contextPayload, locale);

  if (llmJson) {
    telemetryLog.push(
      isEn
        ? "K1–K5 audit and comparative launch index computed"
        : "Структурный аудит К1–К5 и расчёт сравнительного индекса завершены"
    );
    const card = sanitizeCard(
      llmJson,
      verifiedCompanyUrl,
      verifiedSourceUrl,
      verifiedSourceTitle,
      verifiedSourceDate,
      hnPrefetched
        ? isEn
          ? "Show HN + Wikipedia API + Audit"
          : "Show HN + Wikipedia API + аудит"
        : matchedYc
        ? isEn
          ? "YC Registry + Wikipedia API + Site Telemetry"
          : "Реестр YC + Wikipedia API + телеметрия сайта"
        : wikiInfo.found
        ? isEn
          ? "Wikipedia API + Site Telemetry"
          : "Wikipedia API + телеметрия сайта"
        : isEn
        ? "Open Sources + Press Index"
        : "Открытые источники + пресс-индекс",
      scaleVerification,
      {
        locale,
        isHeuristicFallback: false,
        sourceVerifiedHttp: Boolean(siteInfo?.reachable || bestStory?.url || matchedYc || wikiInfo.found),
        hasPublicExistence: Boolean(
          siteInfo?.reachable || stories.length > 0 || matchedYc || wikiInfo.found || hnPrefetched
        ),
        pinnedCompanyName:
          matchedYc?.name ||
          (hnPrefetched ? extractShowHnProductName(hnPrefetched.title) : undefined),
      }
    );
    return { card, telemetryLog };
  }

  // 5. Deterministic fallback if external LLM is unreachable
  telemetryLog.push(
    isEn
      ? "External LLM unavailable — applied heuristic estimate without LLM (low confidence)"
      : "Внешняя LLM недоступна — применена резервная эвристика без LLM (низкая уверенность)"
  );
  const combinedLow = `${qClean} ${wikiInfo.extract} ${matchedYc?.long_description || ""} ${matchedYc?.industries?.join(" ") || ""} ${siteInfo?.title || ""} ${siteInfo?.description || ""}`.toLowerCase();
  const isCis = CIS_KEYWORDS.some((k) => combinedLow.includes(k));
  const isTradingGov = /trading|forex|crypto exchange|brokerage|govtech|municipality|трейдинг|форекс|госзакуп|госсервис/i.test(combinedLow);
  const isCreditInsCustody = /lending|loan|bnpl|insurance|insurtech|escrow|remittance|neobank|payroll|кредит|страхов|эскроу|кошелек/i.test(combinedLow);
  const isLicensed = isTradingGov || isCreditInsCustody || /telehealth|prescription|pharmacy|hipaa|bank|телемедицин|аптек|лицензи/i.test(combinedLow);
  const isOneOff = /one-off|template store|разовая продажа/i.test(combinedLow);
  const has300m = scaleVerification.confirmed300m;
  const k5NoteFallback = getK5UnverifiedNote(locale);

  const fallbackRaw: Record<string, unknown> = isEn
    ? {
        name: matchedYc
          ? `${matchedYc.one_liner || matchedYc.name} (${matchedYc.name} model)`
          : hnPrefetched?.title
          ? hnPrefetched.title.replace(/^Show HN:\s*/i, "").slice(0, 96)
          : `Cloud Product in Niche: ${qClean}`,
        sector: matchedYc?.industries?.join(" / ") || "B2B Software",
        exampleCompany: matchedYc?.name || siteInfo?.domain || qClean,
        companyUrl: verifiedCompanyUrl,
        companyValuation: scaleVerification.confirmed300m
          ? scaleVerification.extractedValuationLabel || "$300M+ (verified via public sources)"
          : k5NoteFallback,
        valuationOrderUsdM: scaleVerification.extractedOrderUsdM || 50,
        howItMakesMoney:
          matchedYc?.long_description?.slice(0, 260) ||
          siteInfo?.description ||
          "Recurring B2B/SMB subscription for automating a targeted operational workflow.",
        revenueFormat: "B2B SaaS Subscription ($49–$299/mo)",
        revenueTypeTag: isCreditInsCustody ? "financial_risk" : isOneOff ? "one_off" : "b2b_saas",
        targetCustomer: "Small and midsize businesses globally",
        market: matchedYc?.all_locations || "US / EU (Global outside CIS)",
        failurePoint:
          "Risk of delaying launch by rebuilding secondary features instead of shipping one core self-serve workflow in 3 weeks.",
        falsificationTrigger: scaleVerification.confirmed300m
          ? "If pilot prospects demand multi-week security audits or custom contracts before card payment."
          : "If manual K5 audit finds no profitable $300M+ benchmark operating this model.",
        sourceTitle: verifiedSourceTitle,
        sourceUrl: verifiedSourceUrl,
        sourceDate: verifiedSourceDate,
        geoExcluded: isCis,
        criteria: {
          c1_legal_online: {
            passed: !isLicensed,
            confidence: 58,
            note: isLicensed
              ? "Heuristic: detected keywords for licensed/regulated operations (manual check required)."
              : "Heuristic: no obvious licensing triggers detected in public text (manual review advised).",
          },
          c2_recurring: {
            passed: !isOneOff,
            confidence: 62,
            note: isOneOff ? "Heuristic: one-off transaction." : "Heuristic: likely recurring subscription revenue.",
          },
          c3_no_custody_credit_ins: {
            passed: !isCreditInsCustody,
            confidence: 56,
            note: isCreditInsCustody
              ? "Heuristic: detected lending, insurance, or custody signals."
              : "Heuristic: direct software without obvious custody risk (manual check advised).",
          },
          c4_no_trading_gov: {
            passed: !isTradingGov,
            confidence: 64,
            note: isTradingGov ? "Heuristic: resembles trading or public sector." : "Heuristic: commercial non-government sector.",
          },
          c5_proven_300m: {
            passed: has300m,
            confidence: scaleVerification.confirmed300m ? 82 : 55,
            note: scaleVerification.confirmed300m
              ? `Auto-verified: ${scaleVerification.evidenceSummary}`
              : k5NoteFallback,
          },
        },
        scoreBreakdown: {
          mvpSpeed: 13,
          timeToFirstDollar: 12,
          acquisitionEase: 10,
          lowComplianceFriction: isLicensed ? 2 : 9,
          entryWindow: 7,
        },
        whyThisRank:
          "Heuristic estimate (No LLM): scores and confidence capped at 55–65% pending manual verification.",
      }
    : {
        name: matchedYc
          ? `${matchedYc.one_liner || matchedYc.name} (модель ${matchedYc.name})`
          : hnPrefetched?.title
          ? hnPrefetched.title.replace(/^Show HN:\s*/i, "").slice(0, 96)
          : `Облачный продукт в нише: ${qClean}`,
        sector: matchedYc?.industries?.join(" / ") || "B2B Software",
        exampleCompany: matchedYc?.name || siteInfo?.domain || qClean,
        companyUrl: verifiedCompanyUrl,
        companyValuation: scaleVerification.confirmed300m
          ? scaleVerification.extractedValuationLabel || "$300M+ (подтверждено открытыми источниками)"
          : k5NoteFallback,
        valuationOrderUsdM: scaleVerification.extractedOrderUsdM || 50,
        howItMakesMoney:
          matchedYc?.long_description?.slice(0, 260) ||
          siteInfo?.description ||
          "Регулярная подписка с корпоративных или SMB-клиентов за автоматизацию целевого рабочего процесса.",
        revenueFormat: "B2B SaaS подписка ($49–$299 / мес)",
        revenueTypeTag: isCreditInsCustody ? "financial_risk" : isOneOff ? "one_off" : "b2b_saas",
        targetCustomer: "Малый и средний бизнес на глобальном рынке",
        market: matchedYc?.all_locations || "США / ЕС (вне СНГ)",
        failurePoint:
          "Риск затянуть разработку копированием второстепенных функций лидера вместо запуска одной ключевой self-serve фичи за 3 недели.",
        falsificationTrigger: scaleVerification.confirmed300m
          ? "Если клиенты потребуют длинный корпоративный аудит безопасности или прямой договор до первого платежа."
          : "Если при ручной проверке К5 не найдётся ни одного прибыльного эталона категории масштаба $300M+.",
        sourceTitle: verifiedSourceTitle,
        sourceUrl: verifiedSourceUrl,
        sourceDate: verifiedSourceDate,
        geoExcluded: isCis,
        criteria: {
          c1_legal_online: {
            passed: !isLicensed,
            confidence: 58,
            note: isLicensed
              ? "Эвристика: обнаружены слова-маркеры лицензируемой деятельности (требует ручной проверки)."
              : "Эвристика: явных триггеров лицензирования в тексте не найдено (нужна ручная проверка).",
          },
          c2_recurring: {
            passed: !isOneOff,
            confidence: 62,
            note: isOneOff ? "Эвристика: разовая продажа." : "Эвристика: вероятна подписная или регулярная выручка.",
          },
          c3_no_custody_credit_ins: {
            passed: !isCreditInsCustody,
            confidence: 56,
            note: isCreditInsCustody
              ? "Эвристика: обнаружены признаки кредита, страховки или хранения денег."
              : "Эвристика: прямой софт без явных признаков кастодиалки (требует ручной проверки).",
          },
          c4_no_trading_gov: {
            passed: !isTradingGov,
            confidence: 64,
            note: isTradingGov ? "Эвристика: похоже на трейдинг или госсектор." : "Эвристика: коммерческий негосударственный сегмент.",
          },
          c5_proven_300m: {
            passed: has300m,
            confidence: scaleVerification.confirmed300m ? 82 : 55,
            note: scaleVerification.confirmed300m
              ? `Подтверждено автоматически: ${scaleVerification.evidenceSummary}`
              : k5NoteFallback,
          },
        },
        scoreBreakdown: {
          mvpSpeed: 13,
          timeToFirstDollar: 12,
          acquisitionEase: 10,
          lowComplianceFriction: isLicensed ? 2 : 9,
          entryWindow: 7,
        },
        whyThisRank:
          "Оценка эвристикой (без LLM): баллы и уверенность 55–65% занижены до ручной верификации модели.",
      };

  const card = sanitizeCard(
    fallbackRaw,
    verifiedCompanyUrl,
    verifiedSourceUrl,
    verifiedSourceTitle,
    verifiedSourceDate,
    isEn ? "Heuristic Estimate (No LLM)" : "Оценка эвристикой (без LLM)",
    scaleVerification,
    {
      locale,
      isHeuristicFallback: true,
      sourceVerifiedHttp: Boolean(siteInfo?.reachable || bestStory?.url || matchedYc || wikiInfo.found),
    }
  );
  return { card, telemetryLog };
}

function extractShowHnProductName(title: string): string {
  const withoutPrefix = title.replace(/^(?:Show|Launch)\s+HN:\s*/i, "").trim();
  const split = withoutPrefix.split(/\s+(?:–|—|-|:|\|)\s+/)[0]?.trim() || withoutPrefix;
  return split.slice(0, 48);
}

export async function discoverBatchFromWeb(
  sectorFilter: string,
  excludeNames: string[],
  locale: Locale = "ru"
): Promise<{
  cards: BusinessModelCard[];
  passedCards: BusinessModelCard[];
  rejectedCards: BusinessModelCard[];
  rawBatchScanned: number;
  evaluatedCount: number;
  sourceSummary: string;
}> {
  const [ycList, hnStories] = await Promise.all([
    getYcTopCompanies(),
    fetchRecentShowHnStories(),
  ]);

  const excludedSet = new Set(excludeNames.map((n) => n.toLowerCase().trim()));
  const rawBatchScanned = ycList.length + hnStories.length;

  const ycCandidates = ycList.filter((c) => {
    const nm = c.name.toLowerCase().trim();
    if (excludedSet.has(nm)) return false;
    const loc = (c.all_locations || "").toLowerCase();
    if (CIS_KEYWORDS.some((k) => loc.includes(k))) return false;

    const hay = `${c.industry || ""} ${c.subindustry || ""} ${(c.industries || []).join(" ")} ${(c.tags || []).join(" ")} ${c.one_liner || ""}`.toLowerCase();
    if (sectorFilter === "b2b_saas") {
      return hay.includes("b2b") || hay.includes("saas") || hay.includes("productivity") || hay.includes("sales");
    }
    if (sectorFilter === "fintech_trap") {
      return hay.includes("fintech") || hay.includes("payments") || hay.includes("banking") || hay.includes("insurance");
    }
    if (sectorFilter === "health_trap") {
      return hay.includes("health") || hay.includes("medical") || hay.includes("biotech");
    }
    if (sectorFilter === "devtools") {
      return hay.includes("developer") || hay.includes("engineering") || hay.includes("analytics") || hay.includes("data");
    }
    return true;
  });

  const hnCandidates = hnStories.filter((s) => {
    if (!s.title || !s.url) return false;
    if (!/^https?:\/\//i.test(s.url)) return false;
    const prodName = extractShowHnProductName(s.title).toLowerCase();
    if (!prodName || excludedSet.has(prodName)) return false;
    const low = `${s.title} ${s.url}`.toLowerCase();
    if (CIS_KEYWORDS.some((k) => low.includes(k))) return false;
    if (sectorFilter === "fintech_trap") {
      return /fintech|pay|bank|crypto|insur|trading|credit|finance/i.test(low);
    }
    if (sectorFilter === "health_trap") {
      return /health|med|clinic|bio|patient|doctor/i.test(low);
    }
    return true;
  });

  const pickedYc = ycCandidates.slice(0, 2);
  const pickedHn = hnCandidates.slice(0, 1);

  const scanJobs: Array<Promise<{ card: BusinessModelCard; telemetryLog: string[] }>> = [
    ...pickedYc.map((c) => scanSingleQuery(c.name, c, undefined, locale)),
    ...pickedHn.map((s) => {
      const cleanName = extractShowHnProductName(s.title || "");
      return scanSingleQuery(
        cleanName,
        undefined,
        {
          title: s.title || cleanName,
          url: s.url,
          date: s.created_at,
        },
        locale
      );
    }),
  ];

  const results = await Promise.all(scanJobs);
  const cards = results.map((r) => r.card);
  const passedCards = cards.filter((c) => c.passedAll);
  const rejectedCards = cards.filter((c) => !c.passedAll);

  return {
    cards,
    passedCards,
    rejectedCards,
    rawBatchScanned,
    evaluatedCount: cards.length,
    sourceSummary:
      locale === "en"
        ? `Screened ${rawBatchScanned} candidates (YC: ${ycList.length}, Show HN: ${hnStories.length}) → deep audit ${cards.length} (passed ${passedCards.length}, rejected ${rejectedCards.length})`
        : `Просмотрено ${rawBatchScanned} кандидатов (YC: ${ycList.length}, Show HN: ${hnStories.length}) → глубокий разбор ${cards.length} (допущено ${passedCards.length}, отсеяно ${rejectedCards.length})`,
  };
}
