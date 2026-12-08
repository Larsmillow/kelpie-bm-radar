import type { Locale } from "@/lib/i18n-shared";
import { BusinessModelCard } from "@/types/radar";

const EXACT_SECTOR_RU: Record<string, string> = {
  "Vertical SMB SaaS / AI Communications": "Локальный сервис",
  "Vertical SMB SaaS": "Салоны и барбершопы",
  "E-commerce AI Helpdesk": "Поддержка e-commerce",
  "E-Commerce SaaS / Customer Support": "Поддержка e-commerce",
  "Vertical SMB SaaS (Barbershops)": "Онлайн-запись и бьюти",
  "B2B Sales & Productivity SaaS": "Продажи и запись",
  "PLG Productivity SaaS": "Календари и запись",
  "Industrial & Facility B2B SaaS": "Обслуживание и ремонт",
  "Industrial Mobile SaaS (CMMS)": "Обслуживание и ремонт",
  "B2B Productivity & Sales Enablement": "Рабочее видео",
  "Async Video SaaS": "Рабочее видео",
  "AI Customer Service SaaS": "Чат-поддержка B2B",
  "B2B Customer Messaging & AI Support": "Чат-поддержка B2B",
  "Martech & E-Commerce SaaS": "Маркетинг e-commerce",
  "E-commerce Retention / Email & SMS SaaS": "Маркетинг e-commerce",
  "Generative AI / Media & Voice SaaS": "AI-аудио и голос",
  "Generative AI Voice & Audio SaaS": "AI-аудио и голос",
  "B2B Sales Tech / Revenue Intelligence": "Аналитика продаж",
  "Generative AI / Corporate L&D SaaS": "AI-видео и обучение",
  "Enterprise AI Video SaaS": "AI-видео и обучение",
  "AI Marketing SaaS": "AI-контент и маркетинг",
  "AI Marketing Content SaaS": "AI-контент и маркетинг",
  "Retail Martech SaaS": "SMS-маркетинг",
  "B2B FinOps / Procurement SaaS": "Контроль закупок",
  "B2B CFO Stack / Accounting SaaS": "Финансы и счета",
  "HR Tech B2B SaaS": "Найм персонала",
  "SaaS Infrastructure / Retention": "Биллинг и удержание",
  "Construction Tech SaaS": "Стройка и объекты",
  "Developer & Ops Tools SaaS": "Внутренние админки",
  "Security & Compliance SaaS": "Аудит безопасности",
  "Field Service Vertical SaaS": "Выездные бригады",
  "Creator & B2B Media Infrastructure": "Платные рассылки",
  "Fintech / Retail Brokerage": "Брокер и трейдинг",
  "Retail Brokerage / Trading": "Брокер и трейдинг",
  "Crypto / Event Derivatives": "Ставки и крипто",
  "Prediction Market / Crypto": "Ставки и крипто",
  "Financial Data & Charting SaaS": "Аналитика для трейдеров",
  "Trading Analytics SaaS": "Аналитика для трейдеров",
  "Fintech / Consumer Lending": "Рассрочка и кредиты",
  "Consumer Lending / BNPL": "Рассрочка и кредиты",
  Insurtech: "Онлайн-страхование",
  "Insurtech / Digital Carrier": "Онлайн-страхование",
  "Fintech / Payments & Remittance": "Денежные переводы",
  "Cross-Border Payments / Remittance": "Денежные переводы",
  "HR Tech / Global Payroll & EOR": "Зарплаты и EOR",
  "Global EOR & Payroll": "Зарплаты и EOR",
  "Digital Health / Telemedicine": "Телемедицина (рецепты)",
  "Telehealth & Prescription Pharmacy": "Телемедицина (рецепты)",
  "IoT & Fleet Operations": "IoT-датчики и автопарки",
  "Industrial IoT Hardware + SaaS": "IoT-датчики и железо",
  "GovTech / Public Sector SaaS": "Госсектор (B2G)",
  "GovTech / B2G SaaS": "Госсектор (B2G)",
  "Digital Goods Ecommerce": "Разовые шаблоны",
  "Digital Goods One-Off Marketplace": "Разовые шаблоны",
  "Micro-M&A Marketplace": "Продажа бизнесов",
  "M&A Business Marketplace": "Продажа бизнесов",
  "Indie Micro-SaaS": "Микро-утилиты",
  "Micro-SaaS Site Builder": "Микро-конструктор",
  "CIS SuperApp / Fintech": "Финтех-экосистема (рынок СНГ)",
  "Финтех-экосистема (рынок СНГ)": "Финтех-экосистема (рынок СНГ)",
};

const EXACT_SECTOR_EN: Record<string, string> = {
  "Vertical SMB SaaS / AI Communications": "Local Services SaaS",
  "Vertical SMB SaaS": "Salons & Barbershops",
  "E-commerce AI Helpdesk": "E-commerce Support",
  "E-Commerce SaaS / Customer Support": "E-commerce Support",
  "Vertical SMB SaaS (Barbershops)": "Barbershop Booking SaaS",
  "B2B Sales & Productivity SaaS": "Sales & Scheduling",
  "PLG Productivity SaaS": "Scheduling & Booking",
  "Industrial & Facility B2B SaaS": "Maintenance & CMMS",
  "Industrial Mobile SaaS (CMMS)": "Maintenance & CMMS",
  "B2B Productivity & Sales Enablement": "Async Work Video",
  "Async Video SaaS": "Async Work Video",
  "AI Customer Service SaaS": "B2B Support Chat",
  "B2B Customer Messaging & AI Support": "B2B Support Chat",
  "Martech & E-Commerce SaaS": "E-commerce Marketing",
  "E-commerce Retention / Email & SMS SaaS": "E-commerce Retention",
  "Generative AI / Media & Voice SaaS": "AI Voice & Audio",
  "Generative AI Voice & Audio SaaS": "AI Voice & Audio",
  "B2B Sales Tech / Revenue Intelligence": "Revenue Intelligence",
  "Generative AI / Corporate L&D SaaS": "AI Video & L&D",
  "Enterprise AI Video SaaS": "AI Video & L&D",
  "AI Marketing SaaS": "AI Content & Marketing",
  "AI Marketing Content SaaS": "AI Content & Marketing",
  "Retail Martech SaaS": "SMS Marketing",
  "B2B FinOps / Procurement SaaS": "Spend & Procurement",
  "B2B CFO Stack / Accounting SaaS": "CFO Stack & AR",
  "HR Tech B2B SaaS": "ATS & Recruiting",
  "SaaS Infrastructure / Retention": "Billing & Retention",
  "Construction Tech SaaS": "Construction Tech",
  "Developer & Ops Tools SaaS": "Internal Admin Tools",
  "Security & Compliance SaaS": "Security & Compliance",
  "Field Service Vertical SaaS": "Field Service Ops",
  "Creator & B2B Media Infrastructure": "Paid Newsletters",
  "Fintech / Retail Brokerage": "Brokerage & Trading",
  "Retail Brokerage / Trading": "Brokerage & Trading",
  "Crypto / Event Derivatives": "Crypto & Prediction",
  "Prediction Market / Crypto": "Crypto & Prediction",
  "Financial Data & Charting SaaS": "Trading Analytics",
  "Trading Analytics SaaS": "Trading Analytics",
  "Fintech / Consumer Lending": "Lending & BNPL",
  "Consumer Lending / BNPL": "Lending & BNPL",
  Insurtech: "Digital Insurance",
  "Insurtech / Digital Carrier": "Digital Insurance",
  "Fintech / Payments & Remittance": "Cross-Border Transfers",
  "Cross-Border Payments / Remittance": "Cross-Border Transfers",
  "HR Tech / Global Payroll & EOR": "Global Payroll & EOR",
  "Global EOR & Payroll": "Global Payroll & EOR",
  "Digital Health / Telemedicine": "Telehealth (Rx)",
  "Telehealth & Prescription Pharmacy": "Telehealth (Rx)",
  "IoT & Fleet Operations": "IoT Fleet & Hardware",
  "Industrial IoT Hardware + SaaS": "IoT Fleet & Hardware",
  "GovTech / Public Sector SaaS": "GovTech (B2G)",
  "GovTech / B2G SaaS": "GovTech (B2G)",
  "Digital Goods Ecommerce": "One-Off Templates",
  "Digital Goods One-Off Marketplace": "One-Off Templates",
  "Micro-M&A Marketplace": "M&A Marketplace",
  "M&A Business Marketplace": "M&A Marketplace",
  "Indie Micro-SaaS": "Indie Micro-SaaS",
  "Micro-SaaS Site Builder": "Micro Site Builder",
  "CIS SuperApp / Fintech": "CIS Fintech SuperApp",
  "Финтех-экосистема (рынок СНГ)": "CIS Fintech Ecosystem",
};

export function localizeSector(raw: string, locale: Locale = "ru"): string {
  if (!raw) return locale === "en" ? "B2B Software" : "B2B-сервис";
  const trimmed = raw.trim();

  if (locale === "en") {
    if (EXACT_SECTOR_EN[trimmed]) return EXACT_SECTOR_EN[trimmed];
    if (!/[а-яА-ЯёЁ]/.test(trimmed)) return trimmed;
    const low = trimmed.toLowerCase();
    if (/кадр|hr|найм|рекрут/.test(low)) return "HR & Recruiting";
    if (/финтех|платеж|финанс|кредит|брокер|счет/.test(low)) return "Fintech & Payments";
    if (/мед|клиник|телем|здоров/.test(low)) return "Healthcare";
    if (/аудио|голос/.test(low)) return "AI Voice & Audio";
    if (/видео/.test(low)) return "AI Video & Media";
    if (/разраб|инфра|админ/.test(low)) return "Developer Tools";
    if (/безопасн|аудит/.test(low)) return "Security & Compliance";
    if (/продаж|crm/.test(low)) return "Sales & CRM";
    if (/маркет|sms|рассыл/.test(low)) return "Marketing Tech";
    if (/e-?commerce|магазин|маркетплейс/.test(low)) return "E-commerce";
    if (/аналитик|данн/.test(low)) return "Data & Analytics";
    if (/снг/.test(low)) return "CIS Market (Excluded)";
    if (/гос/.test(low)) return "GovTech (B2G)";
    return "Cloud B2B SaaS";
  }

  if (EXACT_SECTOR_RU[trimmed]) return EXACT_SECTOR_RU[trimmed];
  if (/[а-яА-ЯёЁ]/.test(trimmed)) return trimmed;

  const low = trimmed.toLowerCase();
  if (/\b(human resources|hr|payroll|recruiting)\b/.test(low)) return "HR и кадры";
  if (/\b(fintech|payment|payments|banking|lending|insurtech)\b/.test(low)) return "Финтех и платежи";
  if (/\b(health|healthcare|telehealth|medical|medicine|telemedicine|pharma)\b/.test(low)) return "Медицина";
  if (/\b(voice|audio|speech)\b/.test(low)) return "AI-аудио и голос";
  if (/\b(video)\b/.test(low)) return "AI-видео и медиа";
  if (/\b(developer|devops|infra|api)\b/.test(low)) return "Инструменты разработчиков";
  if (/\b(security|compliance)\b/.test(low)) return "Безопасность";
  if (/\b(sales|crm)\b/.test(low)) return "Продажи и CRM";
  if (/\b(marketing|martech)\b/.test(low)) return "Маркетинг";
  if (/\b(commerce|ecommerce|retail)\b/.test(low)) return "E-commerce";
  if (/\b(analytics|data)\b/.test(low)) return "Аналитика данных";
  if (/\b(ai|machine learning|generative)\b/.test(low)) return "AI-сервис";
  if (/\b(b2b|saas)\b/.test(low)) return "Облачный B2B-сервис";
  return "Онлайн-сервис";
}

export const HEURISTIC_DISCLAIMER =
  "Индекс запуска и диапазон дней — сравнительная эвристика на основе сложности MVP и цикла сделки, а не статистический прогноз. Итоговый срок зависит от канала продаж и платежной инфраструктуры (Stripe / приём оплат).";

export function getHeuristicDisclaimer(locale: Locale = "ru"): string {
  return locale === "en"
    ? "The 90-day index and day ranges are comparative heuristics based on MVP complexity and sales cycle, not statistical guarantees. Actual speed depends on distribution channels and payment rails (Stripe / card acquiring)."
    : HEURISTIC_DISCLAIMER;
}

export const AI_VERDICT_BADGE = "AI-анализ (требует проверки)";

export function getAiVerdictBadge(locale: Locale = "ru"): string {
  return locale === "en" ? "AI Analysis (verify before acting)" : AI_VERDICT_BADGE;
}

export const K5_UNVERIFIED_NOTE =
  "Публичная оценка/ARR не подтверждены автоматически — требуется ручная проверка К5";

export function getK5UnverifiedNote(locale: Locale = "ru"): string {
  return locale === "en"
    ? "Public valuation/ARR not auto-verified — manual K5 review required"
    : K5_UNVERIFIED_NOTE;
}

export type ModelTier = "Тир A" | "Тир B" | "Тир C" | "Tier A" | "Tier B" | "Tier C";

export function getModelTier(score: number, locale: Locale = "ru"): ModelTier {
  if (locale === "en") {
    if (score >= 78) return "Tier A";
    if (score >= 68) return "Tier B";
    return "Tier C";
  }
  if (score >= 78) return "Тир A";
  if (score >= 68) return "Тир B";
  return "Тир C";
}

function normalizeValuationTextEn(s: string): string {
  return s
    .replace(/\s*млрд\.?/gi, "B")
    .replace(/\s*млн\.?/gi, "M")
    .replace(/\s*тыс\.?/gi, "K")
    .replace(/раунд\s*/gi, "")
    .replace(/сделк[аи]\s*/gi, "M&A ")
    .replace(/публичная компания на\s*/gi, "")
    .replace(/Требуется ручная проверка К5[^)]*/gi, "Manual K5 check required")
    .replace(/Ранняя стадия\s*·\s*аналог К5:/gi, "Early stage · K5 analog:")
    .replace(/по данным\s+/gi, "via ")
    .replace(/подтверждено открытыми источниками/gi, "verified via public sources")
    .replace(/\s+/g, " ")
    .trim();
}

export function formatValuationShort(raw: string, locale: Locale = "ru"): string {
  const short = (raw || "").split("(")[0].trim();
  return locale === "en" ? normalizeValuationTextEn(short) : short;
}

export function formatValuationWithYear(raw: string, locale: Locale = "ru"): string {
  const s = (raw || "").trim();
  if (!s) return "";
  if (/требуется ручная проверка|manual k5/i.test(s)) {
    return locale === "en" ? "Manual K5 Check Required" : "Требуется ручная проверка К5";
  }
  if (/аналог\s+к5:|k5 analog:/i.test(s)) {
    return locale === "en" ? normalizeValuationTextEn(s) : s;
  }
  const shortRaw = s.split("(")[0].trim();
  const shortVal = locale === "en" ? normalizeValuationTextEn(shortRaw) : shortRaw;
  const parenMatch = s.match(/\(([^)]+)\)/);
  if (!parenMatch) return shortVal;
  const inside = parenMatch[1];
  const roundMatch = inside.match(/(?:раунд|round|series\s+[a-z]+)[^,;)]*?(20\d{2})/i);
  if (roundMatch) {
    return locale === "en"
      ? `${shortVal} (${roundMatch[1]} round)`
      : `${shortVal} (раунд ${roundMatch[1]})`;
  }
  const years = inside.match(/20\d{2}/g);
  const yearTag = years ? years[years.length - 1] : "";
  if (/M&A|сделк|acqui/i.test(inside) && yearTag) return `${shortVal} (M&A ${yearTag})`;
  if (/NYSE|NASDAQ/i.test(inside)) {
    return `${shortVal} (${inside.replace(/^(?:публичная компания на|public company on)\s+/i, "").trim()})`;
  }
  if (yearTag) return `${shortVal} (${yearTag})`;
  return shortVal;
}

export function buildRankReasonLine(
  model: {
    rankFromTop?: number | null;
    adjustedProbability90d: number;
    scoreBreakdown: BusinessModelCard["scoreBreakdown"];
    estimatedDaysRange: string;
    minBudgetUsd: number;
    requiresEnterpriseSales?: boolean;
  },
  locale: Locale = "ru"
): string {
  const rank = model.rankFromTop ?? 1;
  const tier = getModelTier(model.adjustedProbability90d, locale);
  const sb = model.scoreBreakdown;

  if (locale === "en") {
    const candidates = [
      {
        ratio: (sb?.mvpSpeed ?? 0) / 25,
        phrase: "a lean MVP ships without bloated architecture",
      },
      {
        ratio: (sb?.timeToFirstDollar ?? 0) / 25,
        phrase: `fast path to 1st payment (${model.estimatedDaysRange})`,
      },
      {
        ratio: (sb?.acquisitionEase ?? 0) / 20,
        phrase: "direct access to decision-makers without long procurement",
      },
      {
        ratio: (sb?.lowComplianceFriction ?? 0) / 15,
        phrase: "no fintech or medical licenses required at launch",
      },
      {
        ratio: (sb?.entryWindow ?? 0) / 15,
        phrase: "wide pricing wedge against expensive incumbents",
      },
    ].sort((a, b) => b.ratio - a.ratio);

    const topTwo = candidates.slice(0, 2).map((c) => c.phrase);
    return `#${rank} in ranking (${tier}) because ${topTwo[0]} and ${topTwo[1]}.`;
  }

  const candidates = [
    {
      ratio: (sb?.mvpSpeed ?? 0) / 25,
      phrase: "узкий MVP собирается без лишней архитектуры",
    },
    {
      ratio: (sb?.timeToFirstDollar ?? 0) / 25,
      phrase: `быстрый выход на 1-ю оплату (${model.estimatedDaysRange})`,
    },
    {
      ratio: (sb?.acquisitionEase ?? 0) / 20,
      phrase: "прямой доступ к ЛПР без долгих согласований",
    },
    {
      ratio: (sb?.lowComplianceFriction ?? 0) / 15,
      phrase: "не требуются финтех- или медлицензии на старте",
    },
    {
      ratio: (sb?.entryWindow ?? 0) / 15,
      phrase: "широкое ценовое окно клина против дорогих гигантов",
    },
  ].sort((a, b) => b.ratio - a.ratio);

  const topTwo = candidates.slice(0, 2).map((c) => c.phrase);
  return `№${rank} в рейтинге (${tier}), потому что ${topTwo[0]} и ${topTwo[1]}.`;
}

export function getConfidenceTierShort(
  confidence: number,
  locale: Locale = "ru"
): string {
  if (locale === "en") {
    if (confidence >= 85) return "High";
    if (confidence >= 70) return "Medium";
    return "Low";
  }
  if (confidence >= 85) return "Высокая";
  if (confidence >= 70) return "Средняя";
  return "Низкая";
}

export function formatConfidenceTier(confidence: number, locale: Locale = "ru"): string {
  if (locale === "en") {
    if (confidence >= 85) return "High (≥85%)";
    if (confidence >= 70) return "Medium (70–84%)";
    return "Low (<70%)";
  }
  if (confidence >= 85) return "Высокая (≥85%)";
  if (confidence >= 70) return "Средняя (70–84%)";
  return "Низкая (<70%)";
}

export function getConfidenceTone(confidence: number): "pass" | "warn" | "fail" {
  if (confidence >= 85) return "pass";
  if (confidence >= 70) return "warn";
  return "fail";
}

export function getFalsificationTrigger(
  model: Pick<
    BusinessModelCard,
    | "falsificationTrigger"
    | "passedAll"
    | "rejectedCodes"
    | "requiresEnterpriseSales"
    | "usesPaymentSplit"
  >,
  locale: Locale = "ru"
): string {
  const existing = (model.falsificationTrigger || "").trim();
  if (existing && (locale === "ru" || !/[а-яА-ЯёЁ]/.test(existing))) {
    return existing;
  }
  if (locale === "en") {
    if (!model.passedAll) {
      return `Verdict is reconsidered if the model eliminates barriers across (${model.rejectedCodes.join(", ") || "K1–K5"}) without licensing, fund custody, or CIS market dependency.`;
    }
    if (model.usesPaymentSplit) {
      return "Re-evaluate if Stripe Connect demands direct escrow licensing/KYC or freezes payouts during early transactions.";
    }
    if (model.requiresEnterpriseSales) {
      return "Re-evaluate if B2B buyers reject a short paid pilot and require an annual contract with full SOC 2 audit upfront.";
    }
    return "Re-evaluate if initial sales require direct bank/regulator contracts or CAC exceeds 3 months of subscription revenue.";
  }
  if (!model.passedAll) {
    return `Вердикт пересматривается, если модель полностью устранит барьеры по критериям (${model.rejectedCodes.join(", ") || "К1–К5"}) без лицензий, хранения денег и гео-привязки к СНГ.`;
  }
  if (model.usesPaymentSplit) {
    return "Если платёжный провайдер (Stripe Connect) потребует прямую лицензию/KYC эскроу или заморозит выплаты при первых транзакциях.";
  }
  if (model.requiresEnterpriseSales) {
    return "Если B2B-клиенты откажутся от короткого платного пилота и потребуют годовой договор с аудитом безопасности SOC 2 на старте.";
  }
  return "Если для первых продаж потребуются прямые договоры с регулятором/банками или стоимость привлечения превысит 3 месяца подписки.";
}
