import type { Locale } from "@/lib/i18n-shared";
import { EvaluatedModel } from "@/lib/scoring";
import { formatValuationShort, localizeSector } from "@/lib/formatters";

export interface RouteTimelineStep {
  badge: string;
  title: string;
  text: string;
  tone?: "default" | "accent" | "stopcock";
}

export interface CompactBentoStep {
  label: string;
  detail: string;
  tone?: "default" | "accent" | "stopcock";
}

export interface Scissors8020 {
  copyInMvp: string[];
  cutBrutally: string[];
  cursorPrompt: string;
}

export interface DevilFlag {
  risk: string;
  bypass: string;
}

export interface CompareDecisionMemo {
  winner: EvaluatedModel;
  headline: string;
  reasons: string[];
  postponed: Array<{
    model: EvaluatedModel;
    reason: string;
  }>;
}

const US_GEO_DOMAINS = new Set([
  "getsquire.com",
  "podium.com",
  "servicetitan.com",
  "highradius.com",
  "attentivemobile.com",
  "attentive.com",
  "vendr.com",
  "robinhood.com",
  "kalshi.com",
  "chime.com",
  "affirm.com",
  "stripe.com",
  "hims.com",
  "forhims.com",
]);

export function needsUsGeoNote(domain?: string, regionTag?: string): boolean {
  const d = (domain || "").toLowerCase().replace(/^www\./, "");
  if (US_GEO_DOMAINS.has(d)) return true;
  if (d.endsWith(".us")) return true;
  return regionTag === "US / Global" && d.includes("squire");
}

function splitFirstSentence(raw: string, maxLen = 140, locale: Locale = "ru"): string {
  const clean = (raw || "").replace(/\s+/g, " ").trim();
  if (!clean) {
    return locale === "en"
      ? "Focused web workflow without bloated integrations."
      : "Узкий веб-сценарий без лишних интеграций.";
  }
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const dot = cut.lastIndexOf(".");
  if (dot > maxLen * 0.45) return cut.slice(0, dot + 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > maxLen * 0.55 ? cut.slice(0, space) : cut).replace(/[.,;:—-]+$/, "")}…`;
}

export function extractTargetCheck(
  revenueFormat: string,
  defaultArpu?: number,
  locale: Locale = "ru"
): string {
  const wedgeMatch = (revenueFormat || "").match(
    /(?:тестов[а-яё\s]*чек|pilot check|wedge pricing|target check)[^$]*(\$[\d,]+(?:\s*(?:[–-]|до|to)\s*\$?[\d,]+)?(?:\s*\/\s*[a-zа-яё]+)?)/i
  );
  if (wedgeMatch) {
    const rawCheck = wedgeMatch[1].replace(/\s+(?:до|to)\s+/i, "–");
    return locale === "en" ? rawCheck.replace(/\/\s*мес/gi, "/mo") : rawCheck;
  }
  if (defaultArpu) return locale === "en" ? `$${defaultArpu}/mo` : `$${defaultArpu}/мес`;
  const m = (revenueFormat || "").match(
    /\$[\d,]+(?:\s*(?:[–-]|до|to)\s*\$?[\d,]+)?(?:\s*\/\s*[a-zа-яё]+)?/i
  );
  if (m) {
    const rawCheck = m[0].replace(/\s+(?:до|to)\s+/i, "–");
    return locale === "en" ? rawCheck.replace(/\/\s*мес/gi, "/mo") : rawCheck;
  }
  return locale === "en" ? "$99–$199/mo" : "$99–$199/мес";
}

function cleanClause(raw: string, maxLen: number): string {
  const clean = (raw || "")
    .replace(/\([^)]{10,}\)/g, "")
    .replace(/->|→/g, " — ")
    .replace(/\s+/g, " ")
    .trim();
  if (clean.length <= maxLen) return clean;
  const sub = clean.slice(0, maxLen);
  for (const sep of [". ", "; ", " — ", ", "]) {
    const idx = sub.lastIndexOf(sep);
    if (idx >= Math.floor(maxLen * 0.4)) {
      return sub.slice(0, idx).replace(/[.,;:—–-\s]+$/, "");
    }
  }
  const space = sub.lastIndexOf(" ");
  let cut = space > maxLen * 0.45 ? sub.slice(0, space) : sub;
  cut = cut.replace(/\s+(?:и|а|но|или|в|во|с|со|к|по|на|от|до|для|за|из|что|где|and|or|in|to|for|with|of|on)$/i, "");
  return cut.replace(/[.,;:—–\-\/\s]+$/, "");
}

export function buildCompactBentoRoute(
  model: EvaluatedModel,
  locale: Locale = "ru"
): CompactBentoStep[] {
  const bp = model.blueprint90d;
  const checkStr = extractTargetCheck(model.revenueFormat, bp?.defaultArpuUsd, locale);
  const isSolo = model.teamFitKey === "solo";

  if (locale === "en") {
    const stopText = isSolo
      ? "fewer than 2 demos or 3 replies from 50 outreach touches"
      : "< 2 demos from 50 decision-maker emails";
    const mvpSentence = cleanClause(bp?.weeks1_3_mvp || `Focused web core: ${model.name}`, 66);
    const trafficSentence = cleanClause(
      bp?.weeks4_6_traction || `50 targeted touches (${model.targetCustomer})`,
      58
    );
    const payText = isSolo
      ? `Price ${checkStr} · self-serve checkout`
      : `Price ${checkStr} · demo-led pilot`;
    return [
      { label: "1. MVP · Day 2", detail: mvpSentence, tone: "default" },
      { label: "2. Traffic · Day 7", detail: trafficSentence, tone: "default" },
      { label: "3. Kill Switch · Day 14", detail: stopText, tone: "stopcock" },
      { label: `4. Paid · ${model.estimatedDaysRange}`, detail: payText, tone: "accent" },
    ];
  }

  const stopText = isSolo
    ? "меньше 2 демо или 3 ответов с 50 касаний"
    : "< 2 демо с 50 писем ЛПР";

  const mvpSentence = cleanClause(
    bp?.weeks1_3_mvp || `Узкое веб-ядро: ${model.name}`,
    66
  );

  const trafficSentence = cleanClause(
    bp?.weeks4_6_traction || `50 персональных касаний ЛПР (${model.targetCustomer})`,
    58
  );

  const payText = isSolo
    ? `Чек ${checkStr} · оплата без созвонов`
    : `Чек ${checkStr} · пилот с демо`;

  return [
    { label: "1. MVP · День 2", detail: mvpSentence, tone: "default" },
    { label: "2. Трафик · День 7", detail: trafficSentence, tone: "default" },
    { label: "3. Стоп-кран · День 14", detail: stopText, tone: "stopcock" },
    { label: `4. Оплата · ${model.estimatedDaysRange}`, detail: payText, tone: "accent" },
  ];
}

export function formatShortReject(
  model: EvaluatedModel,
  locale: Locale = "ru"
): { company: string; reason: string } {
  const name = model.exampleCompany || (locale === "en" ? "Model" : "Модель");
  const shortName = name.includes("Kaspi")
    ? locale === "en"
      ? "Kaspi.kz (CIS)"
      : "Kaspi.kz (СНГ)"
    : name.split("(")[0].trim();
  const keys = model.dynamicRejectKeys || [];
  const lowReason = (model.primaryRejectReason || "").toLowerCase();

  if (locale === "en") {
    if (keys.includes("GEO") || lowReason.includes("cis")) {
      return { company: shortName, reason: "GEO: CIS Market" };
    }
    if (
      lowReason.includes("crypto") ||
      lowReason.includes("predict") ||
      name.toLowerCase().includes("coinbase") ||
      name.toLowerCase().includes("polymarket")
    ) {
      return { company: shortName, reason: "K4: Crypto & Betting" };
    }
    if (keys.includes("K4")) {
      return {
        company: shortName,
        reason: lowReason.includes("gov") || lowReason.includes("public") ? "K4: GovTech B2G" : "K4: Trading",
      };
    }
    if (keys.includes("K3")) {
      return {
        company: shortName,
        reason: lowReason.includes("insur")
          ? "K3: Insurance"
          : lowReason.includes("payroll")
          ? "K3: Funds Custody"
          : "K3: Credit Risk",
      };
    }
    if (keys.includes("K1")) {
      return {
        company: shortName,
        reason: lowReason.includes("iot") || lowReason.includes("hardware") ? "K1: Hardware/Offline" : "K1: License Needed",
      };
    }
    if (keys.includes("K5")) return { company: shortName, reason: "K5: Scale <$300M" };
    if (keys.includes("K2")) return { company: shortName, reason: "K2: One-off Sales" };
    return { company: shortName, reason: `${keys[0] || "Filter"}: Strategy Reject` };
  }

  if (keys.includes("GEO") || lowReason.includes("снг")) {
    return { company: shortName, reason: "Гео: рынок СНГ" };
  }
  if (
    lowReason.includes("крипт") ||
    lowReason.includes("дериватив") ||
    name.toLowerCase().includes("coinbase") ||
    name.toLowerCase().includes("polymarket")
  ) {
    return { company: shortName, reason: "К4: крипта и ставки" };
  }
  if (keys.includes("K4")) {
    return {
      company: shortName,
      reason: lowReason.includes("гос") ? "К4: госсектор" : "К4: трейдинг",
    };
  }
  if (keys.includes("K3") && (lowReason.includes("зарплат") || lowReason.includes("чужих"))) {
    return { company: shortName, reason: "К3: чужие деньги" };
  }
  if (keys.includes("K3")) {
    return {
      company: shortName,
      reason: lowReason.includes("страхов") ? "К3: страхование" : "К3: кредитный риск",
    };
  }
  if (keys.includes("K1")) {
    return {
      company: shortName,
      reason: lowReason.includes("iot") || lowReason.includes("физ") ? "К1: железо/офлайн" : "К1: нужна лицензия",
    };
  }
  if (keys.includes("K5")) {
    return { company: shortName, reason: "К5: потолок <$300M" };
  }
  if (keys.includes("K2")) {
    return { company: shortName, reason: "К2: разовые продажи" };
  }
  return { company: shortName, reason: `${model.dynamicRejectCodes[0] || "Фильтр"}: отсев стратегии` };
}

export function build90DayRoute(
  model: EvaluatedModel,
  locale: Locale = "ru"
): RouteTimelineStep[] {
  const bp = model.blueprint90d;
  const checkStr = extractTargetCheck(model.revenueFormat, bp?.defaultArpuUsd, locale);
  const isSolo = model.teamFitKey === "solo";

  if (locale === "en") {
    const closeMechanic = isSolo
      ? "7-day trial with card upfront in Stripe Checkout — zero sales calls"
      : "15-minute live data demo → paid pilot invoice";
    const stopTarget = isSolo
      ? "fewer than 2 demo calls or 3 qualified replies from 50 personalized touches (re-angle the offer or shut down the test)"
      : "fewer than 2 demos from 50 decision-maker touches (pivot segment or trigger Day-14 kill switch)";
    return [
      {
        badge: "1. Day 2 · MVP",
        title: "What to build first",
        text: bp?.weeks1_3_mvp || `Focused web module solving one workflow: ${model.name}.`,
        tone: "default",
      },
      {
        badge: "2. Day 7 · Traffic",
        title: "First 50 outreach touches",
        text: bp?.weeks4_6_traction || `Targeted list of 50 decision-makers (${model.targetCustomer}) with a personalized 60-sec demo.`,
        tone: "default",
      },
      {
        badge: "3. Day 14 · Kill Switch",
        title: "Hard stop threshold",
        text: stopTarget,
        tone: "stopcock",
      },
      {
        badge: `4. Paid · ${model.estimatedDaysRange}`,
        title: `Target pricing ${checkStr}`,
        text: bp?.weeks7_12_monetization || `${closeMechanic}.`,
        tone: "accent",
      },
    ];
  }

  const closeMechanic = isSolo
    ? "7-дневный триал с картой в Stripe Checkout — без созвонов"
    : "15-минутное демо на живых данных клиента → оплата пилот-счёта";

  const stopTarget = isSolo
    ? "меньше 2 демо-звонков или 3 целевых ответов с 50 персонализированных касаний (переупаковываем оффер или закрываем тест без доплат)"
    : "меньше 2 демо-звонков с 50 персонализированных касаний ЛПР (меняем сегмент/заход или закрываем гипотезу на 14-й день)";

  return [
    {
      badge: "1. День 2 · MVP",
      title: "Что собираем первым",
      text: bp?.weeks1_3_mvp || `Узкий веб-модуль с одним главным сценарием: ${model.name}.`,
      tone: "default",
    },
    {
      badge: "2. День 7 · Трафик",
      title: "Первые 50 касаний",
      text: bp?.weeks4_6_traction || `Точечный список из 50 ЛПР (${model.targetCustomer}) и персональное короткое демо.`,
      tone: "default",
    },
    {
      badge: "3. День 14 · Стоп-кран",
      title: "Жёсткий порог остановки",
      text: stopTarget,
      tone: "stopcock",
    },
    {
      badge: `4. Оплата · ${model.estimatedDaysRange}`,
      title: `Тестовый чек ${checkStr}`,
      text: bp?.weeks7_12_monetization || `${closeMechanic}.`,
      tone: "accent",
    },
  ];
}

export function buildScissors8020(
  model: EvaluatedModel,
  locale: Locale = "ru"
): Scissors8020 {
  const bp = model.blueprint90d;
  const checkStr = extractTargetCheck(model.revenueFormat, bp?.defaultArpuUsd, locale);
  const isSolo = model.teamFitKey === "solo";

  if (locale === "en") {
    const copyInMvp = [
      bp?.wedgeAgainstGiant
        ? `Primary wedge: ${splitFirstSentence(bp.wedgeAgainstGiant, 125, "en")}`
        : `Core workflow: ${splitFirstSentence(model.name, 110, "en")}`,
      bp?.weeks1_3_mvp
        ? `Working core: ${splitFirstSentence(bp.weeks1_3_mvp, 115, "en")}`
        : `Minimal UI solving 1 high-pain job (${splitFirstSentence(model.targetCustomer, 70, "en")})`,
      `Instant Stripe Checkout / card-upfront trial at ${checkStr}`,
    ];

    const cutBrutally = [
      "Custom billing engine, granular RBAC roles, SOC 2, and enterprise SSO",
      isSolo
        ? "Native iOS/Android mobile apps and 20+ nice-to-have integrations"
        : "Bespoke onboarding per client and endless unpaid pilots",
      "Holding customer funds in custody, vanity analytics dashboards, and SEO blogs",
    ];

    const cursorPrompt = [
      `You are a Senior Full-Stack Engineer (Next.js App Router + TypeScript + Supabase + Stripe Checkout).`,
      `Build an ultra-focused MVP wedge inspired by ${model.exampleCompany} (${localizeSector(model.sector, "en")}) in 48 hours optimized for first paid conversion.`,
      ``,
      `1. NICHE & BUYER: ${model.targetCustomer} (${model.market}).`,
      `2. NARROW WEDGE AGAINST INCUMBENT: ${bp?.wedgeAgainstGiant || model.name}.`,
      `3. CORE MVP (SINGLE WORKFLOW ONLY): ${bp?.weeks1_3_mvp || model.howItMakesMoney}.`,
      `4. MONETIZATION: Stripe Checkout (${model.revenueFormat}, target price ${checkStr}).`,
      `5. HARD CONSTRAINTS: No regulatory licenses or fund custody (K1/K3), zero bloated settings portals — user hits first value within 3 minutes of signup.`,
      `6. BENCHMARK REFERENCE: ${model.companyUrl}.`,
      ``,
      `Start with the SQL schema, the single core API route, Stripe webhook handler, and one clean single-page workspace.`,
    ].join("\n");

    return { copyInMvp, cutBrutally, cursorPrompt };
  }

  const copyInMvp = [
    bp?.wedgeAgainstGiant
      ? `Главный клин: ${splitFirstSentence(bp.wedgeAgainstGiant, 125, "ru")}`
      : `Ключевой сценарий: ${splitFirstSentence(model.name, 110, "ru")}`,
    bp?.weeks1_3_mvp
      ? `Рабочее ядро: ${splitFirstSentence(bp.weeks1_3_mvp, 115, "ru")}`
      : `Минимальный интерфейс под 1 боль клиента (${splitFirstSentence(model.targetCustomer, 70, "ru")})`,
    `Моментальный Stripe Checkout / привязка карты на чек ${checkStr}`,
  ];

  const cutBrutally = [
    "Свой биллинг с нуля, сложные роли/RBAC, SOC2 и корпоративный SSO",
    isSolo
      ? "Нативные iOS/Android приложения и 20+ второстепенных интеграций"
      : "Ручная кастомизация под каждого клиента и долгие бесплатные пилоты",
    "Хранение клиентских денег на своём счёте, дашборды ради отчётов и SEO-блог",
  ];

  const cursorPrompt = [
    `Ты Senior Full-Stack разработчик (Next.js App Router + TypeScript + Supabase + Stripe Checkout).`,
    `Собери минимально жизнеспособный клон бизнес-модели ${model.exampleCompany} (${localizeSector(model.sector, "ru")}) за 48 часов с фокусом на первую оплату.`,
    ``,
    `1. НИША И КЛИЕНТ: ${model.targetCustomer} (${model.market}).`,
    `2. УЗКИЙ КЛИН ПРОТИВ ГИГАНТА: ${bp?.wedgeAgainstGiant || model.name}.`,
    `3. ЯДРО MVP (ТОЛЬКО 1 ГЛАВНЫЙ СЦЕНАРИЙ): ${bp?.weeks1_3_mvp || model.howItMakesMoney}.`,
    `4. МОНЕТИЗАЦИЯ: Stripe Checkout (${model.revenueFormat}, целевой чек ${checkStr}).`,
    `5. ЖЁСТКИЕ ОГРАНИЧЕНИЯ: никаких лицензий/кастодиалки (К1/К3), без сложного админ-портала и лишних настроек — пользователь получает ценность за 3 минуты после регистрации.`,
    `6. ИСТОЧНИК ВДОХНОВЕНИЯ: ${model.companyUrl}.`,
    ``,
    `Начни со схемы базы (SQL), API-роута ключевой фичи, Stripe webhook и чистого одностраничного рабочего экрана.`,
  ].join("\n");

  return { copyInMvp, cutBrutally, cursorPrompt };
}

export function buildDevilsAdvocateFlags(
  model: EvaluatedModel,
  locale: Locale = "ru"
): DevilFlag[] {
  const flags: DevilFlag[] = [];

  if (locale === "en") {
    if (model.failurePoint) {
      const parts = model.failurePoint.split(/(?:Mitigated by|Bypass:|Fixed by|Solved via|Workaround:)/i);
      if (parts.length > 1) {
        flags.push({
          risk: parts[0].trim().replace(/[.\s]+$/, ""),
          bypass: `Bypass: ${parts.slice(1).join(" ").trim().replace(/^[:\s-]+/, "")}`,
        });
      } else {
        flags.push({
          risk: model.failurePoint,
          bypass: "Bypass: validate demand manually with 10 pilot buyers before building heavy backend infrastructure.",
        });
      }
    }

    if (model.requiresEnterpriseSales) {
      flags.push({
        risk: "Long B2B procurement cycles and endless committee approvals without payment commitment.",
        bypass: "Bypass: enforce a prepaid 14-day pilot with explicit acceptance criteria instead of free demos.",
      });
    } else {
      flags.push({
        risk: "Cold outreach channels burn out quickly when sending generic templates into noisy SMB inboxes.",
        bypass: "Bypass: send a personalized 45-second teardown showing the exact revenue leak on their own website.",
      });
    }

    if (model.usesPaymentSplit) {
      flags.push({
        risk: "Risk of triggering payment facilitator / custody scrutiny if funds pass through your balance.",
        bypass: "Bypass: route all splits strictly through Stripe Connect Direct Charges so funds never touch your account.",
      });
    } else if (model.highUsCompliance) {
      flags.push({
        risk: "Strict US data compliance or carrier registration rules (e.g., A2P 10DLC / EIN).",
        bypass: "Bypass: avoid storing sensitive PII in the MVP — operate on tokenized webhooks and web/WhatsApp flows first.",
      });
    } else if (model.edgeCaseNote) {
      flags.push({
        risk: model.edgeCaseNote,
        bypass: "Bypass: stay hyper-focused on one high-intent sub-segment where incumbents are bloated.",
      });
    } else {
      flags.push({
        risk: `Incumbent scale (${formatValuationShort(model.companyValuation, "en")}) creates strong pricing pressure in broad markets.`,
        bypass: "Bypass: dominate one neglected vertical where the incumbent forces $400+/mo annual contracts.",
      });
    }

    return flags.slice(0, 3);
  }

  if (model.failurePoint) {
    const parts = model.failurePoint.split(/(?:Обходится|Лечится|Решается|Закрывается)/i);
    if (parts.length > 1) {
      flags.push({
        risk: parts[0].trim().replace(/[.\s]+$/, ""),
        bypass: `Обход: ${parts.slice(1).join(" ").trim().replace(/^[:\s-]+/, "")}`,
      });
    } else {
      flags.push({
        risk: model.failurePoint,
        bypass: "Обход: проверяем гипотезу на 10 ручных клиентах до написания сложного бэкенда.",
      });
    }
  }

  if (model.requiresEnterpriseSales) {
    flags.push({
      risk: "Длинный цикл B2B-продаж и риск застрять в бесконечных согласованиях без оплаты.",
      bypass: "Обход: ставим предоплаченный 14-дневный пилот с критерием приёмки вместо «демо ради демо».",
    });
  } else {
    flags.push({
      risk: "Холодные каналы быстро выгорают, если писать общим шаблоном в перегретую аудиторию.",
      bypass: "Обход: отправляем персональный 45-секундный разбор конкретной проблемы с сайта клиента.",
    });
  }

  if (model.usesPaymentSplit) {
    flags.push({
      risk: "Риск попасть под требования платёжного агрегатора при транзите выручки через свой баланс.",
      bypass: "Обход: проводим все сплиты строго через Stripe Connect Direct Charges (не касаемся денег).",
    });
  } else if (model.highUsCompliance) {
    flags.push({
      risk: "Повышенные требования к безопасности данных и локальному праву США.",
      bypass: "Обход: не храним чувствительные ПДн в MVP — работаем поверх токенизированных вебхуков.",
    });
  } else if (model.edgeCaseNote) {
    flags.push({
      risk: model.edgeCaseNote,
      bypass: "Обход: держим фокус на узком платёжеспособном подсегменте, где гигант переусложнён.",
    });
  } else {
    flags.push({
      risk: `Масштаб гиганта (${formatValuationShort(model.companyValuation, "ru")}) давит ценой в массовом сегменте.`,
      bypass: "Обход: забираем одну «забытую» вертикаль, где гигант берёт от $400+ и заставляет ждать внедрения.",
    });
  }

  return flags.slice(0, 3);
}

export function buildCompareDecisionMemo(
  models: EvaluatedModel[],
  locale: Locale = "ru"
): CompareDecisionMemo | null {
  if (models.length < 2) return null;

  const ranked = [...models].sort((a, b) => {
    const scoreA =
      a.adjustedProbability90d * 1.4 -
      a.estimatedDaysToFirstPay * 0.5 -
      (a.minBudgetUsd > 1200 ? 10 : 0) +
      (a.teamFitKey === "solo" ? 6 : 0);
    const scoreB =
      b.adjustedProbability90d * 1.4 -
      b.estimatedDaysToFirstPay * 0.5 -
      (b.minBudgetUsd > 1200 ? 10 : 0) +
      (b.teamFitKey === "solo" ? 6 : 0);
    return scoreB - scoreA;
  });

  const winner = ranked[0];
  const others = ranked.slice(1);

  if (locale === "en") {
    const reasons: string[] = [
      `Highest 90-day launch index (${winner.adjustedProbability90d}/100) with estimated 1st payment in ${winner.estimatedDaysRange}`,
      `Test budget ~$${winner.minBudgetUsd} · "${winner.teamFitLabel}" mode — lowest friction to target pricing (${extractTargetCheck(winner.revenueFormat, winner.blueprint90d?.defaultArpuUsd, "en")}).`,
    ];
    if (winner.blueprint90d?.wedgeAgainstGiant) {
      reasons.push(`Clear market wedge: ${splitFirstSentence(winner.blueprint90d.wedgeAgainstGiant, 145, "en")}`);
    }

    const postponed = others.map((m) => {
      if (m.minBudgetUsd < winner.minBudgetUsd) {
        return {
          model: m,
          reason: `Cheaper to test (~$${m.minBudgetUsd} vs ~$${winner.minBudgetUsd}), but trails on 90-day launch index (${m.adjustedProbability90d} vs ${winner.adjustedProbability90d}) and payment window (${m.estimatedDaysRange}) — keep #2 in queue.`,
        };
      }

      const diffs: string[] = [];
      const dayDiff = m.estimatedDaysToFirstPay - winner.estimatedDaysToFirstPay;
      if (dayDiff >= 4) {
        diffs.push(`first payment is ${dayDiff}d slower (${m.estimatedDaysRange} vs ${winner.estimatedDaysRange})`);
      }

      const budgetDiff = m.minBudgetUsd - winner.minBudgetUsd;
      if (budgetDiff >= 250) {
        const ratio = (m.minBudgetUsd / Math.max(1, winner.minBudgetUsd)).toFixed(1);
        diffs.push(
          Number(ratio) >= 1.4
            ? `test budget is ${ratio}x higher (~$${m.minBudgetUsd} vs ~$${winner.minBudgetUsd})`
            : `higher startup budget (~$${m.minBudgetUsd} vs ~$${winner.minBudgetUsd})`
        );
      }

      if (m.teamFitKey !== "solo" && winner.teamFitKey === "solo") {
        diffs.push("requires B2B outbound sales instead of fast solo self-serve");
      } else if (m.scoreBreakdown.acquisitionEase < winner.scoreBreakdown.acquisitionEase) {
        diffs.push(
          `harder initial 50–100 lead acquisition (${m.scoreBreakdown.acquisitionEase}/20 vs ${winner.scoreBreakdown.acquisitionEase}/20)`
        );
      }

      if (!diffs.length) {
        diffs.push(
          `lower overall 90-day index (${m.adjustedProbability90d} vs ${winner.adjustedProbability90d}) and slower path to recurring billing (${m.estimatedDaysRange})`
        );
      }
      return {
        model: m,
        reason: `Defer: ${diffs.join("; ")}.`,
      };
    });

    return {
      winner,
      headline: `Launch ${winner.exampleCompany} tomorrow`,
      reasons,
      postponed,
    };
  }

  const reasons: string[] = [
    `Максимальный индекс 90 дн. (${winner.adjustedProbability90d} из 100) и расчётное окно 1-й оплаты — ${winner.estimatedDaysRange}`,
    `Бюджет теста ~$${winner.minBudgetUsd} · формат «${winner.teamFitLabel}» — минимальное трение до тестового чека (${extractTargetCheck(winner.revenueFormat, winner.blueprint90d?.defaultArpuUsd, "ru")}).`,
  ];
  if (winner.blueprint90d?.wedgeAgainstGiant) {
    reasons.push(`Понятный клин входа: ${splitFirstSentence(winner.blueprint90d.wedgeAgainstGiant, 145, "ru")}`);
  }

  const postponed = others.map((m) => {
    if (m.minBudgetUsd < winner.minBudgetUsd) {
      return {
        model: m,
        reason: `Дешевле в тесте (~$${m.minBudgetUsd} против ~$${winner.minBudgetUsd}), но уступает по общему индексу запуска (${m.adjustedProbability90d} против ${winner.adjustedProbability90d}) и окну 1-й оплаты (${m.estimatedDaysRange}) — держим вторым в очереди.`,
      };
    }

    const diffs: string[] = [];
    const dayDiff = m.estimatedDaysToFirstPay - winner.estimatedDaysToFirstPay;
    if (dayDiff >= 4) {
      diffs.push(`первая оплата на ${dayDiff} дн. дольше (${m.estimatedDaysRange} против ${winner.estimatedDaysRange})`);
    }

    const budgetDiff = m.minBudgetUsd - winner.minBudgetUsd;
    if (budgetDiff >= 250) {
      const ratio = (m.minBudgetUsd / Math.max(1, winner.minBudgetUsd)).toFixed(1);
      diffs.push(
        Number(ratio) >= 1.4
          ? `бюджет теста в ${ratio}× выше (~$${m.minBudgetUsd} против ~$${winner.minBudgetUsd})`
          : `выше бюджет старта (~$${m.minBudgetUsd} против ~$${winner.minBudgetUsd})`
      );
    }

    if (m.teamFitKey !== "solo" && winner.teamFitKey === "solo") {
      diffs.push("требует B2B-сейлза вместо быстрого solo self-serve");
    } else if (m.scoreBreakdown.acquisitionEase < winner.scoreBreakdown.acquisitionEase) {
      diffs.push(
        `сложнее канал первых 50–100 лидов (${m.scoreBreakdown.acquisitionEase}/20 против ${winner.scoreBreakdown.acquisitionEase}/20)`
      );
    }

    if (!diffs.length) {
      diffs.push(
        `уступает по общему индексу запуска (${m.adjustedProbability90d} против ${winner.adjustedProbability90d}) и требует дольше времени на выход к регулярным оплатам (${m.estimatedDaysRange})`
      );
    }
    return {
      model: m,
      reason: `Отложить: ${diffs.join("; ")}.`,
    };
  });

  return {
    winner,
    headline: `Завтра запускаем ${winner.exampleCompany}`,
    reasons,
    postponed,
  };
}
