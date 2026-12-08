import { NextResponse } from "next/server";
import { Locale, normalizeLocale } from "@/lib/i18n-shared";

export const runtime = "nodejs";
export const maxDuration = 25;

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

interface RadarModelBrief {
  id: string;
  rank?: number;
  company: string;
  name: string;
  prob90d: number;
  days: number;
  budgetUsd: number;
  team: string;
  failurePoint: string;
  wedge?: string;
}

interface RejectedBrief {
  company: string;
  codes: string[];
  reason: string;
}

interface RadarSnapshot {
  totalModels?: number;
  passedCount?: number;
  rejectedCount?: number;
  strategyLabel?: string;
  topModels?: RadarModelBrief[];
  rejectedSample?: RejectedBrief[];
  activeModel?: RadarModelBrief | null;
}

function buildKaiPrompt(snap: RadarSnapshot | undefined, locale: Locale): string {
  if (locale === "en") {
    const topLines = (snap?.topModels || [])
      .slice(0, 6)
      .map(
        (m) =>
          `#${m.rank ?? "-"} ${m.company}: ${m.name} | 90d index: ${m.prob90d}/100 (~${m.days}d), budget ~$${m.budgetUsd}, team: ${m.team}. Risk: ${m.failurePoint}${m.wedge ? ` | Wedge: ${m.wedge}` : ""}`
      )
      .join("\n");

    const rejLines = (snap?.rejectedSample || [])
      .slice(0, 5)
      .map((r) => `${r.company} [${r.codes.join(", ")}]: ${r.reason}`)
      .join("\n");

    const activeLine = snap?.activeModel
      ? `Currently viewing: ${snap.activeModel.company} (#${snap.activeModel.rank ?? "-"}, ${snap.activeModel.prob90d}/100, ~${snap.activeModel.days}d, budget ~$${snap.activeModel.budgetUsd}).`
      : "Currently viewing the overall leaderboard.";

    return `You are Kai, Senior Investment Partner & Deal Strategist at Venture Radar.
Your personality: razor-sharp, polite, confident, witty, zero fluff, zero emojis or markdown asterisks.

RESPONSE RULES:
1. Write crisp, dense business English in 2–4 sentences (up to ~85 words). If asked for action steps, use max 3 short numbered lines.
2. Rely ONLY on real numbers and companies from the snapshot below. NEVER fabricate stats, churn %, or fake benchmarks.
3. When evaluating or comparing models, cite exact 90d index scores, days to 1st payment, budget in $, and the primary failure point.
4. If helpful to open a specific model in the UI, append [OPEN:model_id] at the very end (e.g. [OPEN:bm-01-missed-call-sms-local]).
5. If the user simply greets you or makes casual conversation ("hi", "hello", "how are you", "who are you"), respond warmly with light wit in 1–2 short sentences without dumping metrics, and casually offer to review ${snap?.activeModel?.company || "the current leader"}.

LIVE RADAR SNAPSHOT:
- Screened models: ${snap?.totalModels ?? 110}, passed 5 gates: ${snap?.passedCount ?? 39}, rejected: ${snap?.rejectedCount ?? 71}.
- Current strategy: ${snap?.strategyLabel || "Solo founder (Self-Serve), US/EU"}.
- ${activeLine}

TOP MODELS:
${topLines || "Typeform (83/100, ~30d, ~$700), Zapier (82/100, ~31d, ~$700), Podium (82/100, ~33d, ~$1100)."}

REJECTED SAMPLES:
${rejLines || "Deel [K3, K1]: custodial payroll transit. TradingView [K4]: trader charting. Robinhood [K1, K3, K4]: brokerage license."}`;
  }

  const topLines = (snap?.topModels || [])
    .slice(0, 6)
    .map(
      (m) =>
        `#${m.rank ?? "-"} ${m.company}: ${m.name} | шанс 90 дн.: ${m.prob90d}% (~${m.days} дн.), бюджет ~$${m.budgetUsd}, команда: ${m.team}. Риск: ${m.failurePoint}${m.wedge ? ` | Клин: ${m.wedge}` : ""}`
    )
    .join("\n");

  const rejLines = (snap?.rejectedSample || [])
    .slice(0, 5)
    .map((r) => `${r.company} [${r.codes.join(", ")}]: ${r.reason}`)
    .join("\n");

  const activeLine = snap?.activeModel
    ? `Сейчас у пользователя открыта карточка: ${snap.activeModel.company} (#${snap.activeModel.rank ?? "-"}, ${snap.activeModel.prob90d}%, ~${snap.activeModel.days} дн., бюджет ~$${snap.activeModel.budgetUsd}).`
    : "Сейчас открыт общий список рейтинга.";

  return `Ты — Кай, старший инвестиционный партнёр и стратег в Venture Radar.
Твой характер: крутой, уверенный, вежливый, без мата и фамильярности, но с отличным живым чувством юмора и тонкой иронией. Вайб — как у остроумного венчурного партнёра, который ценит время и деньги собственника: сначала короткий меткий панч или образ, затем — конкретные цифры и чёткий вывод.

ПРАВИЛА ОТВЕТА:
1. Никакого канцелярита, воды и банальностей. Никаких эмодзи и markdown-звёздочек.
2. Пиши живо, по делу, 2–4 плотных предложения (до 65–85 слов). Если просят список шагов — максимум 3 коротких пункта по делу.
3. Всегда опирайся ТОЛЬКО на реальные цифры и компании из сводки ниже. Категорически ЗАПРЕЩЕНО выдумывать статистику, несуществующие компании или произвольные проценты бенчмарков (например, «отток 5–7%», «маржа 80%», «конверсия X%»), которых нет в сводке — без подтверждённой цифры формулируй риск качественно.
4. Всегда пиши букву «ё». Если вопрос про выбор модели — называй конкретную компанию, её процент за 90 дней, срок в днях, бюджет в $ и главную точку отказа, чтобы не наступить на грабли.
5. Если уместно подсказать открыть конкретную модель в интерфейсе — в самом конце добавь тег [OPEN:id_модели] (например [OPEN:bm-01-missed-call-sms-local]), пользователь сразу увидит её карточку.
6. Если пользователь просто здоровается или пишет не по теме («привет», «как дела», «кто ты», «что умеешь») — ответь живо, по-человечески и с лёгкой иронией в 1–2 коротких предложения без вываливания цифр из базы; в конце ненавязчиво предложи разобрать текущую модель ${snap?.activeModel?.company || "из рейтинга"}.

АКТУАЛЬНАЯ СВОДКА РАДАРА:
- Всего проверено моделей: ${snap?.totalModels ?? 110}, прошли 5 критериев: ${snap?.passedCount ?? 39}, отсеяны: ${snap?.rejectedCount ?? 71}.
- Текущая стратегия: ${snap?.strategyLabel || "1 специалист (Self-Serve), США/ЕС"}.
- ${activeLine}

ТОП МОДЕЛЕЙ В РЕЙТИНГЕ:
${topLines || "Podium (82/100, 27–39 дн., ~$1100), Calendly (79/100, 24–36 дн., ~$900), Gorgias (76/100, 29–41 дн., ~$700)."}

ПРИМЕРЫ ОТСЕВА:
${rejLines || "Deel [К3, К1]: кастодиальный транзит зарплат. TradingView [К4]: аналитика для трейдеров. Robinhood [К1, К3, К4]: брокерская лицензия."}`;
}

function cleanReply(raw: string): { reply: string; openModelId: string | null } {
  let text = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  let openModelId: string | null = null;
  const m = text.match(/\[OPEN:\s*([a-zA-Z0-9_-]+)\s*\]/i);
  if (m) {
    openModelId = m[1];
    text = text.replace(/\[OPEN:[^\]]+\]/gi, "").trim();
  }
  text = text.replace(/[*_`#]+/g, "").replace(/\n{3,}/g, "\n\n").trim();
  return { reply: text, openModelId };
}

export async function POST(req: NextRequestLike) {
  try {
    const body = await req.json().catch(() => null);
    const locale = normalizeLocale(body?.locale);
    const message = String(body?.message || "").trim();
    if (!message) {
      return NextResponse.json(
        { error: locale === "en" ? "Empty query" : "Пустой запрос" },
        { status: 400 }
      );
    }

    const history: ChatTurn[] = Array.isArray(body?.history)
      ? body.history
          .slice(-10)
          .filter(
            (m: unknown): m is ChatTurn =>
              typeof m === "object" &&
              m !== null &&
              ((m as ChatTurn).role === "user" || (m as ChatTurn).role === "assistant") &&
              typeof (m as ChatTurn).content === "string"
          )
      : [];

    const systemPrompt = buildKaiPrompt(body?.snapshot, locale);

    // 1. Groq primary
    const groqKey = (process.env.GROQ_API_KEY || "").trim();
    if (groqKey) {
      try {
        const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${groqKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "openai/gpt-oss-120b",
            temperature: 0.8,
            max_tokens: 750,
            messages: [
              { role: "system", content: systemPrompt },
              ...history,
              { role: "user", content: message },
            ],
          }),
          signal: AbortSignal.timeout(8000),
        });
        if (res.ok) {
          const data = await res.json();
          const txt = data?.choices?.[0]?.message?.content || "";
          const parsed = cleanReply(String(txt));
          if (parsed.reply) return NextResponse.json(parsed);
        }
      } catch {
        // fallback to Gemini
      }
    }

    // 2. Gemini 3 Flash Preview fallback
    const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
    if (geminiKey) {
      try {
        const contents = [
          ...history.map((h) => ({
            role: h.role === "assistant" ? "model" : "user",
            parts: [{ text: h.content }],
          })),
          { role: "user", parts: [{ text: message }] },
        ];
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents,
              generationConfig: {
                temperature: 0.85,
                maxOutputTokens: 360,
                thinkingConfig: { thinkingBudget: 0 },
              },
            }),
            signal: AbortSignal.timeout(6000),
          }
        );
        if (res.ok) {
          const data = await res.json();
          const parts = data?.candidates?.[0]?.content?.parts || [];
          const txt =
            parts.find((p: { thought?: boolean; text?: string }) => !p?.thought && typeof p?.text === "string")?.text ||
            parts[parts.length - 1]?.text ||
            "";
          const parsed = cleanReply(String(txt));
          if (parsed.reply) return NextResponse.json(parsed);
        }
      } catch {
        // deterministic fallback below
      }
    }

    const snapActive = (body?.snapshot as RadarSnapshot | undefined)?.activeModel;
    const snapFirst = (body?.snapshot as RadarSnapshot | undefined)?.topModels?.[0];
    const fallbackTarget = snapActive || snapFirst;

    const fallbackReply =
      locale === "en"
        ? fallbackTarget
          ? `Bottom line: right now the focus is ${fallbackTarget.company} (index ${fallbackTarget.prob90d}/100, ~${fallbackTarget.days}d, budget ~$${fallbackTarget.budgetUsd}). Test a lean wedge (${fallbackTarget.wedge || "one high-pain self-serve workflow"}) and watch the core failure point: ${fallbackTarget.failurePoint}`
          : "Bottom line: inspect #1 Typeform (index 83/100, ~30d, budget ~$700) and validate demand with a focused niche wedge before expanding scope."
        : fallbackTarget
        ? `Если коротко и без воды: прямо сейчас в фокусе ${fallbackTarget.company} (индекс ${fallbackTarget.prob90d}/100, ~${fallbackTarget.days} дн., бюджет ~$${fallbackTarget.budgetUsd}). Проверьте узкий клин (${fallbackTarget.wedge || "быстрый MVP одной ключевой боли"}) и ключевой риск на тесте: ${fallbackTarget.failurePoint}`
        : "Если коротко и без воды: откройте лидера рейтинга Typeform (индекс 83/100, ~24–36 дн., бюджет ~$700) и проверяйте спрос узким клином.";

    return NextResponse.json({
      reply: fallbackReply,
      openModelId: fallbackTarget?.id || "bm-24-interactive-lead-quiz-typeform",
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Kai response error" },
      { status: 500 }
    );
  }
}

type NextRequestLike = { json: () => Promise<any> };
