import {
  canonicalRejectCode,
  Locale,
  localizeRejectCode,
} from "@/lib/i18n-shared";
import { BusinessModelCard, StrategyConfig } from "@/types/radar";

export const DEFAULT_STRATEGY: StrategyConfig = {
  launchRegion: "global_us_eu",
  teamSetup: "solo_self_serve",
  allowPaymentSplit: true,
  sortDirection: "strong_to_weak",
  weights: {
    mvpSpeed: 1.0,
    timeToFirstDollar: 1.0,
    acquisitionEase: 1.0,
    lowFriction: 1.0,
  },
};

export type RejectionReasonTag =
  | "needs_sales"
  | "slow_cycle"
  | "complex_mvp"
  | "high_cac"
  | "compliance_risk"
  | "not_my_niche";

export const REJECTION_REASON_LABELS: Record<RejectionReasonTag, string> = {
  needs_sales: "Нужен B2B-сейлз / звонки",
  slow_cycle: "Слишком длинный цикл сделки",
  complex_mvp: "Сложный MVP на старте",
  high_cac: "Перегретый трафик / высокий CAC",
  compliance_risk: "Риск комплаенса / платежей",
  not_my_niche: "Не моя ниша / нет интереса",
};

export const REJECTION_REASON_LABELS_EN: Record<RejectionReasonTag, string> = {
  needs_sales: "Requires B2B Sales / Calls",
  slow_cycle: "Sales Cycle Too Long",
  complex_mvp: "Heavy MVP at Launch",
  high_cac: "Overheated Ads / High CAC",
  compliance_risk: "Compliance / Payment Risk",
  not_my_niche: "Not My Niche / No Interest",
};

export function getRejectionReasonLabels(
  locale: Locale = "ru"
): Record<RejectionReasonTag, string> {
  return locale === "en" ? REJECTION_REASON_LABELS_EN : REJECTION_REASON_LABELS;
}

export interface OwnerRejection {
  modelId: string;
  company: string;
  sector: string;
  revenueTypeTag: string;
  requiresEnterpriseSales: boolean;
  highUsCompliance: boolean;
  usesPaymentSplit: boolean;
  reason: RejectionReasonTag;
  createdAt: string;
}

export interface BudgetBreakdown {
  baseStack: number;
  prototypeApi: number;
  acquisition: number;
  complianceSales: number;
}

export interface DaysFactors {
  mvpBuildDays: number;
  salesCycleDays: number;
  frictionDays: number;
}

export interface EvaluatedModel extends BusinessModelCard {
  effectivePassed: boolean;
  dynamicRejectCodes: string[];
  dynamicRejectKeys: string[];
  /** Индекс 90 дн. (0–100, рабочий потолок 78–84) */
  adjustedProbability90d: number;
  /** Среднее значение расчётного диапазона дней (для сортировки и фильтров) */
  estimatedDaysToFirstPay: number;
  estimatedDaysMin: number;
  estimatedDaysMax: number;
  estimatedDaysRange: string;
  daysFactors: DaysFactors;
  minBudgetUsd: number;
  budgetBreakdown: BudgetBreakdown;
  capitalLightLabel: string;
  teamFitKey: "solo" | "sales";
  teamFitLabel: string;
  averageConfidence: number;
  ownerDismissed?: OwnerRejection;
  antipatternWarning?: string;
  rankFromTop?: number;
  totalPassedCount?: number;
}

export function computeAverageConfidence(card: BusinessModelCard): number {
  const c = card.criteria;
  const sum =
    c.c1_legal_online.confidence +
    c.c2_recurring.confidence +
    c.c3_no_custody_credit_ins.confidence +
    c.c4_no_trading_gov.confidence +
    c.c5_proven_300m.confidence;
  return Math.round(sum / 5);
}

/**
 * 4-факторный расчёт бюджета 90-дневного теста:
 * 1) Базовый стек ($300)
 * 2) Сложность прототипа / API (+$200..$900)
 * 3) Привлечение первых 50–100 лидов (+$200..$1200)
 * 4) Комплаенс / сплит-биллинг / B2B-сейлз (+$0 для чистого self-serve или +$400..$1800)
 */
export function computeBudgetBreakdown(
  m: BusinessModelCard,
  teamSetup: StrategyConfig["teamSetup"]
): BudgetBreakdown {
  const baseStack = 300;
  const sb = m.scoreBreakdown;

  let prototypeApi = 200;
  if (sb.mvpSpeed <= 15) prototypeApi = 900;
  else if (sb.mvpSpeed <= 18) prototypeApi = 600;
  else if (sb.mvpSpeed <= 20) prototypeApi = 400;

  let acquisition = 200;
  if (sb.acquisitionEase <= 11) acquisition = 1200;
  else if (sb.acquisitionEase <= 14) acquisition = 750;
  else if (sb.acquisitionEase <= 17) acquisition = 400;

  let complianceSales = 0;
  if (sb.lowComplianceFriction <= 12) complianceSales += 400;
  if (m.usesPaymentSplit) complianceSales += 400;
  if (m.highUsCompliance) complianceSales += 600;
  if (m.requiresEnterpriseSales) {
    complianceSales += teamSetup === "solo_self_serve" ? 1300 : 850;
  }
  if (complianceSales > 0) {
    complianceSales = Math.max(400, Math.min(1800, Math.round(complianceSales / 50) * 50));
  }

  return {
    baseStack,
    prototypeApi,
    acquisition,
    complianceSales,
  };
}

export function computeMinBudgetUsd(
  m: BusinessModelCard,
  teamSetup: StrategyConfig["teamSetup"]
): number {
  const bd = computeBudgetBreakdown(m, teamSetup);
  return bd.baseStack + bd.prototypeApi + bd.acquisition + bd.complianceSales;
}

/**
 * Независимая оценка срока до первой оплаты на базе сложности MVP,
 * цикла сделки и регуляторно-сейлзовых задержек (диапазон в днях).
 */
export function computeDaysEstimate(
  m: BusinessModelCard,
  teamSetup: StrategyConfig["teamSetup"],
  locale: Locale = "ru"
): { min: number; max: number; mid: number; rangeLabel: string; factors: DaysFactors } {
  const sb = m.scoreBreakdown;
  const mvpBuildDays = Math.max(8, Math.round(7 + (25 - sb.mvpSpeed) * 1.45));
  const salesCycleDays = Math.max(10, Math.round(8 + (25 - sb.timeToFirstDollar) * 1.95));

  let frictionDays = 0;
  if (sb.lowComplianceFriction <= 11) frictionDays += 4;
  if (m.usesPaymentSplit) frictionDays += 5;
  if (m.highUsCompliance) frictionDays += 7;
  if (m.requiresEnterpriseSales) {
    frictionDays += teamSetup === "solo_self_serve" ? 17 : 8;
  }

  const rawMin = mvpBuildDays + salesCycleDays + frictionDays;
  const min = Math.max(20, Math.min(72, rawMin));
  const spread = m.requiresEnterpriseSales ? 18 : sb.mvpSpeed <= 17 ? 14 : 12;
  const max = Math.min(89, min + spread);
  const mid = Math.round((min + max) / 2);

  return {
    min,
    max,
    mid,
    rangeLabel: locale === "en" ? `${min}–${max}d` : `${min}–${max} дн.`,
    factors: {
      mvpBuildDays,
      salesCycleDays,
      frictionDays,
    },
  };
}

function detectAntipattern(
  m: BusinessModelCard,
  rejections: OwnerRejection[],
  locale: Locale = "ru"
): string | undefined {
  if (!rejections.length) return undefined;
  const others = rejections.filter((r) => r.modelId !== m.id);
  if (!others.length) return undefined;

  const reasonLabels = getRejectionReasonLabels(locale);

  const salesKills = others.filter(
    (r) => r.reason === "needs_sales" || (r.requiresEnterpriseSales && m.requiresEnterpriseSales)
  );
  if (m.requiresEnterpriseSales && salesKills.length >= 1) {
    return locale === "en"
      ? `Antipattern: similar to "${salesKills[0].company}" which you dismissed (${reasonLabels[salesKills[0].reason]})`
      : `Антипаттерн: похоже на «${salesKills[0].company}», которую вы отклонили (${reasonLabels[salesKills[0].reason]})`;
  }

  const slowKills = others.filter((r) => r.reason === "slow_cycle");
  if (slowKills.length >= 1 && m.scoreBreakdown.timeToFirstDollar <= 15) {
    return locale === "en"
      ? `Antipattern: long sales cycle — matches dismissed "${slowKills[0].company}"`
      : `Антипаттерн: долгий цикл сделки — как в отклонённой «${slowKills[0].company}»`;
  }

  const mvpKills = others.filter((r) => r.reason === "complex_mvp");
  if (mvpKills.length >= 1 && m.scoreBreakdown.mvpSpeed <= 15) {
    return locale === "en"
      ? `Antipattern: heavy MVP — previously dismissed via "${mvpKills[0].company}"`
      : `Антипаттерн: тяжёлый MVP — вы уже отклоняли «${mvpKills[0].company}» по этой причине`;
  }

  const compKills = others.filter((r) => r.reason === "compliance_risk");
  if (compKills.length >= 1 && (m.highUsCompliance || m.usesPaymentSplit)) {
    return locale === "en"
      ? `Antipattern: compliance/payment split — matches dismissed "${compKills[0].company}"`
      : `Антипаттерн: комплаенс/сплит — совпадает с отказом по «${compKills[0].company}»`;
  }

  const sectorMatch = others.find((r) => r.sector === m.sector);
  if (sectorMatch) {
    return locale === "en"
      ? `Antipattern: same sector (${m.sector}) as dismissed "${sectorMatch.company}"`
      : `Антипаттерн: тот же сектор (${m.sector}), что и у отклонённой «${sectorMatch.company}»`;
  }

  return undefined;
}

export function evaluatePortfolio(
  models: BusinessModelCard[],
  strategy: StrategyConfig,
  ownerRejections: OwnerRejection[] = [],
  locale: Locale = "ru"
): {
  passedRanked: EvaluatedModel[];
  rejectedList: EvaluatedModel[];
} {
  const rejectionMap = new Map(ownerRejections.map((r) => [r.modelId, r]));

  const evaluated: EvaluatedModel[] = models.map((m) => {
    const avgConf = computeAverageConfidence(m);
    const dynamicKeys = m.rejectedCodes.map((c) => canonicalRejectCode(c));
    let effectivePassed = m.passedAll;

    if (effectivePassed && !strategy.allowPaymentSplit && m.usesPaymentSplit) {
      effectivePassed = false;
      if (!dynamicKeys.includes("K3-SPLIT")) {
        dynamicKeys.push("K3-SPLIT");
      }
    }

    const dynamicCodes = dynamicKeys.map((k) => localizeRejectCode(k, locale));

    const sb = m.scoreBreakdown;
    const w = strategy.weights;

    const rawWeighted =
      sb.mvpSpeed * w.mvpSpeed +
      sb.timeToFirstDollar * w.timeToFirstDollar +
      sb.acquisitionEase * w.acquisitionEase +
      (sb.lowComplianceFriction + sb.entryWindow) * w.lowFriction;

    const maxPossible =
      25 * w.mvpSpeed +
      25 * w.timeToFirstDollar +
      20 * w.acquisitionEase +
      30 * w.lowFriction;

    const normalized = maxPossible > 0 ? (rawWeighted / maxPossible) * 100 : m.baseProbability90d;

    let indexScore = Math.round(normalized * 0.9);

    if (m.requiresEnterpriseSales) {
      indexScore += strategy.teamSetup === "solo_self_serve" ? -9 : +5;
    } else if (strategy.teamSetup === "solo_self_serve" && sb.timeToFirstDollar >= 22) {
      indexScore += 2;
    }

    if (m.highUsCompliance) {
      indexScore += strategy.launchRegion === "global_us_eu" ? -5 : +3;
    }

    if (m.usesPaymentSplit) {
      indexScore -= 4;
    }

    if (sb.mvpSpeed <= 16) {
      indexScore -= 3;
    }

    if (m.isHeuristicFallback) {
      indexScore = Math.min(58, indexScore);
    }

    indexScore = Math.max(8, Math.min(84, indexScore));

    const effectiveIndex = effectivePassed ? indexScore : Math.min(32, m.baseProbability90d);
    const daysEst = computeDaysEstimate(m, strategy.teamSetup, locale);
    const budgetBreakdown = computeBudgetBreakdown(m, strategy.teamSetup);
    const minBudgetUsd =
      budgetBreakdown.baseStack +
      budgetBreakdown.prototypeApi +
      budgetBreakdown.acquisition +
      budgetBreakdown.complianceSales;

    const teamFitKey: "solo" | "sales" = m.requiresEnterpriseSales ? "sales" : "solo";
    const teamFitLabel =
      locale === "en"
        ? teamFitKey === "solo"
          ? "Solo"
          : "+ B2B Sales"
        : teamFitKey === "solo"
        ? "Соло"
        : "B2B-сейлз";

    const capitalLightLabel =
      minBudgetUsd <= 950 ? "Ultra-Light" : minBudgetUsd <= 1800 ? "Lean" : "Cap-Heavy";

    const ownerDismissed = rejectionMap.get(m.id);
    const antipatternWarning = ownerDismissed
      ? undefined
      : detectAntipattern(m, ownerRejections, locale);

    return {
      ...m,
      effectivePassed,
      dynamicRejectCodes: dynamicCodes,
      dynamicRejectKeys: dynamicKeys,
      adjustedProbability90d: effectiveIndex,
      estimatedDaysToFirstPay: daysEst.mid,
      estimatedDaysMin: daysEst.min,
      estimatedDaysMax: daysEst.max,
      estimatedDaysRange: daysEst.rangeLabel,
      daysFactors: daysEst.factors,
      minBudgetUsd,
      budgetBreakdown,
      capitalLightLabel,
      teamFitKey,
      teamFitLabel,
      averageConfidence: avgConf,
      ownerDismissed,
      antipatternWarning,
    };
  });

  const passedDesc = evaluated
    .filter((m) => m.effectivePassed)
    .sort((a, b) => {
      if (Boolean(a.ownerDismissed) !== Boolean(b.ownerDismissed)) {
        return a.ownerDismissed ? 1 : -1;
      }
      if (b.adjustedProbability90d !== a.adjustedProbability90d) {
        return b.adjustedProbability90d - a.adjustedProbability90d;
      }
      if (a.estimatedDaysToFirstPay !== b.estimatedDaysToFirstPay) {
        return a.estimatedDaysToFirstPay - b.estimatedDaysToFirstPay;
      }
      return b.averageConfidence - a.averageConfidence;
    });

  const totalPassed = passedDesc.length;
  passedDesc.forEach((m, idx) => {
    m.rankFromTop = idx + 1;
    m.totalPassedCount = totalPassed;
  });

  const passedRanked =
    strategy.sortDirection === "weak_to_strong" ? [...passedDesc].reverse() : passedDesc;

  const rejectedList = evaluated.filter((m) => !m.effectivePassed);

  return { passedRanked, rejectedList };
}
