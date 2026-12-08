import modelsEnRaw from "@/data/models.en.json";
import {
  canonicalRejectCode,
  Locale,
  localizeRejectCode,
  stripLeadingCyrillicPrefix,
} from "@/lib/i18n-shared";
import {
  formatValuationWithYear,
  getFalsificationTrigger,
  getK5UnverifiedNote,
  localizeSector,
} from "@/lib/formatters";
import { BusinessModelCard } from "@/types/radar";

export interface ModelEnEntry {
  name: string;
  sector: string;
  exampleCompany?: string;
  companyValuation: string;
  howItMakesMoney: string;
  revenueFormat: string;
  targetCustomer: string;
  market: string;
  failurePoint: string;
  sourceTitle: string;
  discoverySource: string;
  whyThisRank: string;
  falsificationTrigger?: string;
  primaryRejectReason?: string;
  edgeCaseNote?: string;
  criteriaNotes: {
    c1_legal_online: string;
    c2_recurring: string;
    c3_no_custody_credit_ins: string;
    c4_no_trading_gov: string;
    c5_proven_300m: string;
  };
  blueprint90d?: {
    wedgeAgainstGiant: string;
    weeks1_3_mvp: string;
    weeks4_6_traction: string;
    weeks7_12_monetization: string;
  };
}

const modelsEnDict = modelsEnRaw as Record<string, ModelEnEntry>;
const HAS_CYRILLIC = /[а-яА-ЯёЁ]/;

const CYR_MAP: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i", й: "y",
  к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f",
  х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
  А: "A", Б: "B", В: "V", Г: "G", Д: "D", Е: "E", Ё: "Yo", Ж: "Zh", З: "Z", И: "I", Й: "Y",
  К: "K", Л: "L", М: "M", Н: "N", О: "O", П: "P", Р: "R", С: "S", Т: "T", У: "U", Ф: "F",
  Х: "Kh", Ц: "Ts", Ч: "Ch", Ш: "Sh", Щ: "Shch", Ъ: "", Ы: "Y", Ь: "", Э: "E", Ю: "Yu", Я: "Ya",
};

function transliterateCyrillic(input: string): string {
  return input.replace(/[а-яА-ЯёЁ]/g, (ch) => CYR_MAP[ch] ?? "");
}

function safeEnText(raw: string | undefined, fallbackEn: string): string {
  if (!raw) return fallbackEn;
  const cleaned = stripLeadingCyrillicPrefix(raw, "en");
  if (!HAS_CYRILLIC.test(cleaned)) return cleaned;
  return fallbackEn;
}

function safeEnCompany(raw: string, override?: string): string {
  const candidate = (override || raw || "").trim();
  if (!candidate) return raw;
  if (!HAS_CYRILLIC.test(candidate)) return candidate;
  if (/Яндекс Плюс/i.test(candidate)) return "Yandex Plus";
  if (/Т-Банк|Тинькофф/i.test(candidate)) return "T-Bank (Tinkoff)";
  if (/Авито/i.test(candidate)) return "Avito";
  if (/2ГИС/i.test(candidate)) return "2GIS";
  if (/Битрикс24/i.test(candidate)) return "Bitrix24";
  if (/СКБ Контур/i.test(candidate)) return "SKB Kontur";
  if (/Kaspi/i.test(candidate)) return "Kaspi.kz / CIS marketplace analytics";
  return transliterateCyrillic(candidate);
}

export function getModelSearchText(model: BusinessModelCard): string {
  const en = modelsEnDict[model.id];
  const parts = [
    model.name,
    model.exampleCompany,
    model.sector,
    localizeSector(model.sector, "ru"),
    localizeSector(model.sector, "en"),
    model.targetCustomer,
    model.howItMakesMoney,
    model.revenueFormat,
    model.market,
    model.primaryRejectReason ?? "",
    model.edgeCaseNote ?? "",
    en?.name ?? "",
    en?.exampleCompany ?? "",
    en?.sector ?? "",
    en?.targetCustomer ?? "",
    en?.howItMakesMoney ?? "",
    en?.revenueFormat ?? "",
    en?.market ?? "",
    en?.primaryRejectReason ?? "",
    en?.edgeCaseNote ?? "",
  ];
  return parts.join(" ").toLowerCase();
}

export function localizeModel(model: BusinessModelCard, locale: Locale): BusinessModelCard {
  if (locale === "ru") {
    return model;
  }

  const en = modelsEnDict[model.id];
  const localizedRejectedCodes = model.rejectedCodes.map((c) =>
    localizeRejectCode(canonicalRejectCode(c), "en")
  );

  if (en) {
    return {
      ...model,
      name: en.name || model.name,
      sector: en.sector || localizeSector(model.sector, "en"),
      exampleCompany: safeEnCompany(model.exampleCompany, en.exampleCompany),
      companyValuation: en.companyValuation || formatValuationWithYear(model.companyValuation, "en"),
      howItMakesMoney: en.howItMakesMoney || model.howItMakesMoney,
      revenueFormat: en.revenueFormat || model.revenueFormat,
      targetCustomer: en.targetCustomer || model.targetCustomer,
      market: en.market || model.market,
      failurePoint: en.failurePoint || model.failurePoint,
      sourceTitle: en.sourceTitle || model.sourceTitle,
      discoverySource: en.discoverySource || model.discoverySource,
      whyThisRank: en.whyThisRank || model.whyThisRank,
      falsificationTrigger: en.falsificationTrigger || getFalsificationTrigger(model, "en"),
      primaryRejectReason: en.primaryRejectReason ?? (model.primaryRejectReason ? safeEnText(model.primaryRejectReason, `Failed gate (${localizedRejectedCodes.join(", ") || "K1–K5"})`) : undefined),
      edgeCaseNote: en.edgeCaseNote ?? (model.edgeCaseNote ? safeEnText(model.edgeCaseNote, "Verified edge case note.") : undefined),
      rejectedCodes: localizedRejectedCodes,
      criteria: {
        c1_legal_online: {
          ...model.criteria.c1_legal_online,
          note: en.criteriaNotes?.c1_legal_online || safeEnText(model.criteria.c1_legal_online.note, "K1 check evaluated."),
        },
        c2_recurring: {
          ...model.criteria.c2_recurring,
          note: en.criteriaNotes?.c2_recurring || safeEnText(model.criteria.c2_recurring.note, "K2 recurring check evaluated."),
        },
        c3_no_custody_credit_ins: {
          ...model.criteria.c3_no_custody_credit_ins,
          note: en.criteriaNotes?.c3_no_custody_credit_ins || safeEnText(model.criteria.c3_no_custody_credit_ins.note, "K3 risk/custody check evaluated."),
        },
        c4_no_trading_gov: {
          ...model.criteria.c4_no_trading_gov,
          note: en.criteriaNotes?.c4_no_trading_gov || safeEnText(model.criteria.c4_no_trading_gov.note, "K4 trading/GovTech check evaluated."),
        },
        c5_proven_300m: {
          ...model.criteria.c5_proven_300m,
          note: en.criteriaNotes?.c5_proven_300m || safeEnText(model.criteria.c5_proven_300m.note, getK5UnverifiedNote("en")),
        },
      },
      blueprint90d: model.blueprint90d
        ? {
            ...model.blueprint90d,
            wedgeAgainstGiant: en.blueprint90d?.wedgeAgainstGiant || safeEnText(model.blueprint90d.wedgeAgainstGiant, "Narrow workflow wedge targeting underserved SMBs."),
            weeks1_3_mvp: en.blueprint90d?.weeks1_3_mvp || safeEnText(model.blueprint90d.weeks1_3_mvp, "Ship lean self-serve MVP with Stripe checkout."),
            weeks4_6_traction: en.blueprint90d?.weeks4_6_traction || safeEnText(model.blueprint90d.weeks4_6_traction, "Acquire first 10 paying accounts via targeted outbound & SEO."),
            weeks7_12_monetization: en.blueprint90d?.weeks7_12_monetization || safeEnText(model.blueprint90d.weeks7_12_monetization, "Optimize retention, annual plans, and expansion MRR."),
          }
        : undefined,
    };
  }

  // Fallback for dynamic Redis / live-scanned cards created in RU mode
  return {
    ...model,
    name: HAS_CYRILLIC.test(model.name) ? transliterateCyrillic(model.name) : model.name,
    sector: localizeSector(model.sector, "en"),
    exampleCompany: safeEnCompany(model.exampleCompany),
    companyValuation: formatValuationWithYear(model.companyValuation, "en"),
    howItMakesMoney: safeEnText(model.howItMakesMoney, "Recurring B2B/B2C subscription or usage-based fee."),
    revenueFormat: safeEnText(model.revenueFormat, "Recurring subscription + Stripe billing"),
    targetCustomer: safeEnText(model.targetCustomer, "Global SMB / commercial teams"),
    market: safeEnText(model.market, model.regionTag || "US / Global"),
    failurePoint: safeEnText(model.failurePoint, "Slow distribution or high CAC if wedge is too broad."),
    sourceTitle: safeEnText(model.sourceTitle, `${safeEnCompany(model.exampleCompany)} · Public Profile`),
    discoverySource: safeEnText(model.discoverySource, "Live Web Scan"),
    whyThisRank: safeEnText(model.whyThisRank, "Scored by MVP speed, self-serve payment path, acquisition ease, and compliance friction."),
    falsificationTrigger: getFalsificationTrigger(model, "en"),
    primaryRejectReason: model.primaryRejectReason
      ? safeEnText(model.primaryRejectReason, `Failed gate (${localizedRejectedCodes.join(", ") || "K1–K5"})`)
      : undefined,
    edgeCaseNote: model.edgeCaseNote
      ? safeEnText(model.edgeCaseNote, "Verified edge case note.")
      : undefined,
    rejectedCodes: localizedRejectedCodes,
    criteria: {
      c1_legal_online: {
        ...model.criteria.c1_legal_online,
        note: safeEnText(model.criteria.c1_legal_online.note, model.criteria.c1_legal_online.passed ? "Fully online without pre-launch licensing." : "Requires regulated license or offline delivery."),
      },
      c2_recurring: {
        ...model.criteria.c2_recurring,
        note: safeEnText(model.criteria.c2_recurring.note, model.criteria.c2_recurring.passed ? "Predictable recurring subscription revenue." : "Predominantly one-off revenue."),
      },
      c3_no_custody_credit_ins: {
        ...model.criteria.c3_no_custody_credit_ins,
        note: safeEnText(model.criteria.c3_no_custody_credit_ins.note, model.criteria.c3_no_custody_credit_ins.passed ? "Zero fund custody, credit, or underwriting risk." : "Involves custody, credit, or insurance risk."),
      },
      c4_no_trading_gov: {
        ...model.criteria.c4_no_trading_gov,
        note: safeEnText(model.criteria.c4_no_trading_gov.note, model.criteria.c4_no_trading_gov.passed ? "Non-trading commercial software." : "Trading or public-sector GovTech exposure."),
      },
      c5_proven_300m: {
        ...model.criteria.c5_proven_300m,
        note: safeEnText(model.criteria.c5_proven_300m.note, model.criteria.c5_proven_300m.passed ? "Validated $300M+ benchmark company." : getK5UnverifiedNote("en")),
      },
    },
    blueprint90d: model.blueprint90d
      ? {
          ...model.blueprint90d,
          wedgeAgainstGiant: safeEnText(model.blueprint90d.wedgeAgainstGiant, "Narrow workflow wedge targeting underserved SMBs."),
          weeks1_3_mvp: safeEnText(model.blueprint90d.weeks1_3_mvp, "Ship lean self-serve MVP with Stripe checkout."),
          weeks4_6_traction: safeEnText(model.blueprint90d.weeks4_6_traction, "Acquire first 10 paying accounts via targeted outbound & SEO."),
          weeks7_12_monetization: safeEnText(model.blueprint90d.weeks7_12_monetization, "Optimize retention, annual plans, and expansion MRR."),
        }
      : undefined,
  };
}
