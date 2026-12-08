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

function splitFirstSentence(raw: string, maxLen = 140): string {
  const clean = (raw || "").replace(/\s+/g, " ").trim();
  if (!clean) return "Узкий веб-сценарий без лишних интеграций.";
  if (clean.length <= maxLen) return clean;
  const cut = clean.slice(0, maxLen - 1);
  const dot = cut.lastIndexOf(".");
  if (dot > maxLen * 0.45) return cut.slice(0, dot + 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > maxLen * 0.55 ? cut.slice(0, space) : cut).replace(/[.,;:—-]+$/, "")}…`;
}

export function extractTargetCheck(revenueFormat: string, defaultArpu?: number): string {
  const wedgeMatch = (revenueFormat || "").match(/тестов[а-яё\s]*чек[^$]*(\$[\d,]+(?:\s*(?:[–-]|до)\s*\$?[\d,]+)?(?:\s*\/\s*[a-zа-яё]+)?)/i);
  if (wedgeMatch) return wedgeMatch[1].replace(/\s+до\s+/i, "–");
  if (defaultArpu) return `$${defaultArpu}/мес`;
  const m = (revenueFormat || "").match(/\$[\d,]+(?:\s*(?:[–-]|до)\s*\$?[\d,]+)?(?:\s*\/\s*[a-zа-яё]+)?/i);
  if (m) return m[0].replace(/\s+до\s+/i, "–");
  return "$99–$199/мес";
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
  cut = cut.replace(/\s+(?:и|а|но|или|в|во|с|со|к|по|на|от|до|для|за|из|что|где)$/i, "");
  return cut.replace(/[.,;:—–\-\/\s]+$/, "");
}

export function buildCompactBentoRoute(model: EvaluatedModel): CompactBentoStep[] {
  const bp = model.blueprint90d;
  const checkStr = extractTargetCheck(model.revenueFormat, bp?.defaultArpuUsd);
  const stopText =
    model.teamFitLabel === "Соло"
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

  const payText =
    model.teamFitLabel === "Соло"
      ? `Чек ${checkStr} · оплата без созвонов`
      : `Чек ${checkStr} · пилот с демо`;

  return [
    { label: "1. MVP · День 2", detail: mvpSentence, tone: "default" },
    { label: "2. Трафик · День 7", detail: trafficSentence, tone: "default" },
    { label: "3. Стоп-кран · День 14", detail: stopText, tone: "stopcock" },
    { label: `4. Оплата · ${model.estimatedDaysRange}`, detail: payText, tone: "accent" },
  ];
}

export function formatShortReject(model: EvaluatedModel): { company: string; reason: string } {
  const name = model.exampleCompany || "Модель";
  const shortName = name.includes("Kaspi") ? "Kaspi.kz (СНГ)" : name.split("(")[0].trim();
  const codes = model.dynamicRejectCodes || [];
  const lowReason = (model.primaryRejectReason || "").toLowerCase();

  if (codes.includes("ГЕО") || lowReason.includes("снг")) {
    return { company: shortName, reason: "Гео: рынок СНГ" };
  }
  if (lowReason.includes("крипт") || lowReason.includes("дериватив") || name.toLowerCase().includes("coinbase") || name.toLowerCase().includes("polymarket")) {
    return { company: shortName, reason: "К4: крипта и ставки" };
  }
  if (codes.includes("К4")) {
    return {
      company: shortName,
      reason: lowReason.includes("гос") ? "К4: госсектор" : "К4: трейдинг",
    };
  }
  if (codes.includes("К3") && (lowReason.includes("зарплат") || lowReason.includes("чужих"))) {
    return { company: shortName, reason: "К3: чужие деньги" };
  }
  if (codes.includes("К3")) {
    return {
      company: shortName,
      reason: lowReason.includes("страхов") ? "К3: страхование" : "К3: кредитный риск",
    };
  }
  if (codes.includes("К1")) {
    return {
      company: shortName,
      reason: lowReason.includes("iot") || lowReason.includes("физ") ? "К1: железо/офлайн" : "К1: нужна лицензия",
    };
  }
  if (codes.includes("К5")) {
    return { company: shortName, reason: "К5: потолок <$300M" };
  }
  if (codes.includes("К2")) {
    return { company: shortName, reason: "К2: разовые продажи" };
  }
  return { company: shortName, reason: `${codes[0] || "Фильтр"}: отсев стратегии` };
}

export function build90DayRoute(model: EvaluatedModel): RouteTimelineStep[] {
  const bp = model.blueprint90d;
  const checkStr = extractTargetCheck(model.revenueFormat, bp?.defaultArpuUsd);
  const closeMechanic =
    model.teamFitLabel === "Соло"
      ? "7-дневный триал с картой в Stripe Checkout — без созвонов"
      : "15-минутное демо на живых данных клиента → оплата пилот-счёта";

  const stopTarget =
    model.teamFitLabel === "Соло"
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

export function buildScissors8020(model: EvaluatedModel): Scissors8020 {
  const bp = model.blueprint90d;
  const checkStr = extractTargetCheck(model.revenueFormat, bp?.defaultArpuUsd);
  const isSolo = model.teamFitLabel === "Соло";

  const copyInMvp = [
    bp?.wedgeAgainstGiant
      ? `Главный клин: ${splitFirstSentence(bp.wedgeAgainstGiant, 125)}`
      : `Ключевой сценарий: ${splitFirstSentence(model.name, 110)}`,
    bp?.weeks1_3_mvp
      ? `Рабочее ядро: ${splitFirstSentence(bp.weeks1_3_mvp, 115)}`
      : `Минимальный интерфейс под 1 боль клиента (${splitFirstSentence(model.targetCustomer, 70)})`,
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
    `Собери минимально жизнеспособный клон бизнес-модели ${model.exampleCompany} (${localizeSector(model.sector)}) за 48 часов с фокусом на первую оплату.`,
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

export function buildDevilsAdvocateFlags(model: EvaluatedModel): DevilFlag[] {
  const flags: DevilFlag[] = [];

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
      risk: `Масштаб гиганта (${formatValuationShort(model.companyValuation)}) давит ценой в массовом сегменте.`,
      bypass: "Обход: забираем одну «забытую» вертикаль, где гигант берёт от $400+ и заставляет ждать внедрения.",
    });
  }

  return flags.slice(0, 3);
}

export function buildCompareDecisionMemo(models: EvaluatedModel[]): CompareDecisionMemo | null {
  if (models.length < 2) return null;

  const ranked = [...models].sort((a, b) => {
    const scoreA =
      a.adjustedProbability90d * 1.4 -
      a.estimatedDaysToFirstPay * 0.5 -
      (a.minBudgetUsd > 1200 ? 10 : 0) +
      (a.teamFitLabel === "Соло" ? 6 : 0);
    const scoreB =
      b.adjustedProbability90d * 1.4 -
      b.estimatedDaysToFirstPay * 0.5 -
      (b.minBudgetUsd > 1200 ? 10 : 0) +
      (b.teamFitLabel === "Соло" ? 6 : 0);
    return scoreB - scoreA;
  });

  const winner = ranked[0];
  const others = ranked.slice(1);

  const reasons: string[] = [
    `Максимальный индекс 90 дн. (${winner.adjustedProbability90d} из 100) и расчётное окно 1-й оплаты — ${winner.estimatedDaysRange}`,
    `Бюджет теста ~$${winner.minBudgetUsd} · формат «${winner.teamFitLabel}» — минимальное трение до тестового чека (${extractTargetCheck(winner.revenueFormat, winner.blueprint90d?.defaultArpuUsd)}).`,
  ];
  if (winner.blueprint90d?.wedgeAgainstGiant) {
    reasons.push(`Понятный клин входа: ${splitFirstSentence(winner.blueprint90d.wedgeAgainstGiant, 145)}`);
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

    if (m.teamFitLabel !== "Соло" && winner.teamFitLabel === "Соло") {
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
