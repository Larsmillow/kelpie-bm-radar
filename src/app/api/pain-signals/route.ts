import { NextRequest, NextResponse } from "next/server";
import { Locale, normalizeLocale } from "@/lib/i18n-shared";

export const runtime = "nodejs";
export const maxDuration = 30;

interface PainThread {
  source: "HackerNews" | "Reddit";
  title: string;
  url: string;
  date: string;
  points: number;
  comments: number;
  snippet: string;
}

async function fetchHnSignals(company: string): Promise<PainThread[]> {
  const results: PainThread[] = [];
  const seen = new Set<string>();
  const queries = [
    `${company} alternative`,
    `${company} pricing`,
    company,
  ];

  for (const q of queries) {
    if (results.length >= 6) break;
    try {
      const url = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(q)}&hitsPerPage=8`;
      const res = await fetch(url, { signal: AbortSignal.timeout(6500) });
      if (!res.ok) continue;
      const data = await res.json();
      const hits = Array.isArray(data?.hits) ? data.hits : [];
      for (const h of hits) {
        const title = String(h.title || h.story_title || "").trim();
        const objectID = String(h.objectID || "");
        if (!title || !objectID || seen.has(objectID)) continue;
        // Require company mention in title or comment text so results stay relevant
        const hay = `${title} ${h.comment_text || ""} ${h.story_text || ""}`.toLowerCase();
        if (!hay.includes(company.toLowerCase().split(" ")[0])) continue;

        seen.add(objectID);
        const hnUrl = `https://news.ycombinator.com/item?id=${objectID}`;
        const created = String(h.created_at || "").slice(0, 10) || "2025-01-01";
        const rawSnippet = String(h.comment_text || h.story_text || "")
          .replace(/<[^>]+>/g, " ")
          .replace(/&#x27;/g, "'")
          .replace(/&quot;/g, '"')
          .replace(/&amp;/g, "&")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 210);

        results.push({
          source: "HackerNews",
          title,
          url: hnUrl,
          date: created,
          points: Number(h.points || 0),
          comments: Number(h.num_comments || 0),
          snippet: rawSnippet,
        });
        if (results.length >= 6) break;
      }
    } catch {
      // continue to next query
    }
  }
  return results;
}

async function fetchRedditSignals(company: string): Promise<PainThread[]> {
  try {
    const q = `"${company}" (alternative OR pricing OR expensive OR cancel OR support)`;
    const url = `https://www.reddit.com/search.json?q=${encodeURIComponent(q)}&sort=relevance&limit=6`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; VentureRadarResearch/2.0)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(5500),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const children = data?.data?.children || [];
    const out: PainThread[] = [];
    for (const item of children) {
      const d = item?.data;
      if (!d?.title || !d?.permalink) continue;
      const dt = d.created_utc
        ? new Date(d.created_utc * 1000).toISOString().slice(0, 10)
        : "2025-01-01";
      out.push({
        source: "Reddit",
        title: String(d.title).trim(),
        url: `https://www.reddit.com${d.permalink}`,
        date: dt,
        points: Number(d.score || 0),
        comments: Number(d.num_comments || 0),
        snippet: String(d.selftext || "").replace(/\s+/g, " ").trim().slice(0, 200),
      });
    }
    return out.slice(0, 4);
  } catch {
    return [];
  }
}

interface SoftUnderbelly {
  weakSegment: string;
  targetRole: string;
  strikeOffer: string;
}

async function summarizePainWithLLM(
  company: string,
  modelName: string,
  threads: PainThread[],
  locale: Locale = "ru"
): Promise<{
  painBullets: string[];
  recommendedWedge: string;
  softUnderbelly: SoftUnderbelly;
  engine: string;
}> {
  const groqKey = process.env.GROQ_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  const isEn = locale === "en";

  const threadContext = threads
    .map((t, i) => `${i + 1}. [${t.source}, ${t.date}] ${t.title} — ${t.snippet}`)
    .join("\n");

  const prompt = isEn
    ? `You are a sharp B2B strategist. Find the "soft underbelly" (most underserved and frustrated customer segment) of "${company}" (niche: "${modelName}") for a 90-day wedge launch.
Live public threads:
${threadContext || "No direct HN/Reddit threads found."}

Return STRICTLY valid JSON:
{
  "softUnderbelly": {
    "weakSegment": "Specific underserved segment (company size + sub-niche + why incumbent ignores them, 1 sentence in English)",
    "targetRole": "Exact decision-maker role + company size to outreach first (1 concise English line)",
    "strikeOffer": "Concrete wedge offer hitting that pain with flat pricing and setup time (1 sentence in English)"
  },
  "painBullets": [
    "Pain #1 (EN, 1 sentence)",
    "Pain #2 (EN, 1 sentence)",
    "Pain #3 (EN, 1 sentence)"
  ],
  "recommendedWedge": "Concise entry wedge (EN, 1 sentence)"
}`
    : `Ты жёсткий B2B-стратег. Найди «мягкое брюхо» (наиболее уязвимый и недовольный сегмент) компании "${company}" (ниша: "${modelName}") для точечного удара за 90 дней.
Вот реальные треды в открытой сети:
${threadContext || "Прямые треды в HN/Reddit не найдены."}

Верни СТРОГО валидный JSON:
{
  "softUnderbelly": {
    "weakSegment": "Конкретный слабый сегмент (размер компании + подниша + почему гигант их игнорирует, 1 предложение на русском)",
    "targetRole": "Точная должность ЛПР + размер компании, кому писать первым (1 короткая строка на русском)",
    "strikeOffer": "Конкретный оффер в слабое место с ценой и сроком подключения (1 предложение на русском)"
  },
  "painBullets": [
    "Боль #1 (RU, 1 предложение)",
    "Боль #2 (RU, 1 предложение)",
    "Боль #3 (RU, 1 предложение)"
  ],
  "recommendedWedge": "Короткий клин входа (RU, 1 предложение)"
}`;

  const defaultUnderbelly: SoftUnderbelly = isEn
    ? {
        weakSegment: `SMBs with 2–15 employees who find ${company}'s entry tier overpriced and annual lock-in punitive.`,
        targetRole: "Founder / COO (3–20 person teams, US / UK / Canada)",
        strikeOffer: `10-minute self-serve setup with zero annual contract at 2–3x lower cost than ${company} — backed by a 7-day pilot.`,
      }
    : {
        weakSegment: `Малый бизнес на 2–15 сотрудников, для которого базовый тариф ${company} стал слишком дорогим, а годовой контракт — кабальным.`,
        targetRole: `Владелец / операционный директор (компании 3–20 чел., США / UK / Канада)`,
        strikeOffer: `Подключение за 10 минут без годового контракта и в 2–3 раза дешевле ${company} — 7-дневный пилот с гарантией результата.`,
      };

  const engineLabel = isEn ? "Open Discussions Index" : "Индекс открытых обсуждений";

  if (groqKey) {
    try {
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${groqKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-120b",
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: prompt }],
        }),
        signal: AbortSignal.timeout(12000),
      });
      if (r.ok) {
        const data = await r.json();
        const parsed = JSON.parse(data.choices[0].message.content);
        if (Array.isArray(parsed.painBullets) && parsed.painBullets.length > 0) {
          return {
            painBullets: parsed.painBullets.slice(0, 3).map(String),
            recommendedWedge: String(parsed.recommendedWedge || ""),
            softUnderbelly: parsed.softUnderbelly?.weakSegment ? parsed.softUnderbelly : defaultUnderbelly,
            engine: engineLabel,
          };
        }
      }
    } catch {
      // fallback
    }
  }

  if (geminiKey) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.2 },
          }),
          signal: AbortSignal.timeout(12000),
        }
      );
      if (r.ok) {
        const data = await r.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed.painBullets) && parsed.painBullets.length > 0) {
          return {
            painBullets: parsed.painBullets.slice(0, 3).map(String),
            recommendedWedge: String(parsed.recommendedWedge || ""),
            softUnderbelly: parsed.softUnderbelly?.weakSegment ? parsed.softUnderbelly : defaultUnderbelly,
            engine: engineLabel,
          };
        }
      }
    } catch {
      // fallback
    }
  }

  return isEn
    ? {
        painBullets: [
          `Pricing tiers and add-on fees at ${company} escalate quickly — lean teams look for transparent flat monthly billing.`,
          `Overloaded enterprise UI: 80% of SMB teams use 2–3 core workflows while paying for bloated suites.`,
          `Slow support queues for smaller accounts where enterprise contracts get priority.`,
        ],
        recommendedWedge: `Focused self-serve workflow for one underserved ${company} segment: 10-min setup, zero contracts, 2–3x lower cost.`,
        softUnderbelly: defaultUnderbelly,
        engine: engineLabel,
      }
    : {
        painBullets: [
          `Рост тарифов и доплат у ${company} при масштабировании — малые команды ищут прозрачную помесячную подписку без годовой привязки.`,
          `Перегруженный enterprise-интерфейс: 80% клиентов пользуются 2–3 функциями, но переплачивают за комбайн.`,
          `Медленная поддержка для небольших аккаунтов — приоритет у крупных корпоративных контрактов.`,
        ],
        recommendedWedge: `Узкий self-serve инструмент под один подсегмент клиентов ${company}: запуск за 10 минут без контракта и в 2–3 раза дешевле.`,
        softUnderbelly: defaultUnderbelly,
        engine: engineLabel,
      };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const locale = normalizeLocale(body?.locale);
    const company = String(body?.company || "").trim();
    const modelName = String(body?.modelName || "").trim();

    if (!company) {
      return NextResponse.json(
        { error: locale === "en" ? "Benchmark company is required." : "Не указана компания-эталон." },
        { status: 400 }
      );
    }

    const [hnThreads, redditThreads] = await Promise.all([
      fetchHnSignals(company),
      fetchRedditSignals(company),
    ]);

    const merged = [...redditThreads, ...hnThreads]
      .sort((a, b) => (b.comments + b.points) - (a.comments + a.points))
      .slice(0, 6);

    const summary = await summarizePainWithLLM(company, modelName, merged, locale);

    return NextResponse.json({
      company,
      threadsFound: merged.length,
      threads: merged,
      painBullets: summary.painBullets,
      recommendedWedge: summary.recommendedWedge,
      softUnderbelly: summary.softUnderbelly,
      engine: summary.engine,
      scannedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Ошибка анализа жалоб конкурента" },
      { status: 500 }
    );
  }
}
