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

export interface EvaluatedModel extends BusinessModelCard {
  effectivePassed: boolean;
  dynamicRejectCodes: string[];
  adjustedProbability90d: number;
  estimatedDaysToFirstPay: number;
  teamFitLabel: "Соло · Вайбкодер" | "Нужен B2B-сейлз";
  averageConfidence: number;
  rankFromTop?: number; // 1 = highest probability among passed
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

export function evaluatePortfolio(
  models: BusinessModelCard[],
  strategy: StrategyConfig
): {
  passedRanked: EvaluatedModel[];
  rejectedList: EvaluatedModel[];
} {
  const evaluated: EvaluatedModel[] = models.map((m) => {
    const avgConf = computeAverageConfidence(m);
    const dynamicCodes = [...m.rejectedCodes];
    let effectivePassed = m.passedAll;

    if (effectivePassed && !strategy.allowPaymentSplit && m.usesPaymentSplit) {
      effectivePassed = false;
      if (!dynamicCodes.includes("К3-СПЛИТ")) {
        dynamicCodes.push("К3-СПЛИТ");
      }
    }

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

    let pct = maxPossible > 0 ? Math.round((rawWeighted / maxPossible) * 100) : m.baseProbability90d;

    // Strategic modifiers
    if (m.requiresEnterpriseSales) {
      pct += strategy.teamSetup === "solo_self_serve" ? -8 : +6;
    } else if (strategy.teamSetup === "solo_self_serve" && sb.timeToFirstDollar >= 21) {
      pct += 2;
    }

    if (m.highUsCompliance) {
      pct += strategy.launchRegion === "global_us_eu" ? -4 : +4;
    }

    if (m.usesPaymentSplit) {
      pct -= 3;
    }

    pct = Math.max(5, Math.min(94, pct));

    const effectiveProb = effectivePassed ? pct : Math.min(35, m.baseProbability90d);
    const rawDays = Math.round(108 - effectiveProb * 0.92) + (m.requiresEnterpriseSales ? 14 : 0);
    const estimatedDaysToFirstPay = Math.max(18, Math.min(89, rawDays));
    const teamFitLabel: "Соло · Вайбкодер" | "Нужен B2B-сейлз" = m.requiresEnterpriseSales
      ? "Нужен B2B-сейлз"
      : "Соло · Вайбкодер";

    return {
      ...m,
      effectivePassed,
      dynamicRejectCodes: dynamicCodes,
      adjustedProbability90d: effectiveProb,
      estimatedDaysToFirstPay,
      teamFitLabel,
      averageConfidence: avgConf,
    };
  });

  // Assign #1..#N rank among passed (1 = highest probability)
  const passedDesc = evaluated
    .filter((m) => m.effectivePassed)
    .sort((a, b) => {
      if (b.adjustedProbability90d !== a.adjustedProbability90d) {
        return b.adjustedProbability90d - a.adjustedProbability90d;
      }
      return b.averageConfidence - a.averageConfidence;
    });

  const totalPassed = passedDesc.length;
  passedDesc.forEach((m, idx) => {
    m.rankFromTop = idx + 1;
    m.totalPassedCount = totalPassed;
  });

  const passedRanked =
    strategy.sortDirection === "weak_to_strong"
      ? [...passedDesc].reverse()
      : passedDesc;

  const rejectedList = evaluated.filter((m) => !m.effectivePassed);

  return { passedRanked, rejectedList };
}
