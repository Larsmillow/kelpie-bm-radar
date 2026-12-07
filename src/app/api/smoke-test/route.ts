import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 30;

export interface SmokeTestKit {
  landingSpec: {
    brandName: string;
    eyebrow: string;
    headline: string;
    subheadline: string;
    priceLabel: string;
    ctaPrimary: string;
    ctaSecondary: string;
    bullets: string[];
    giantName: string;
    giantPain: string;
    ourAdvantage: string;
    pilotGuarantee: string;
  };
  landingHtml: string;
  outreachPack: Array<{
    channel: string;
    timing: string;
    subject: string;
    body: string;
  }>;
  custdevScript: {
    duration: string;
    opening: string;
    killerMoneyQuestion: string;
    objectionHandler: string;
  };
  killOrScaleRule: {
    sampleSize: string;
    killThreshold: string;
    scaleThreshold: string;
  };
  devilsAdvocate: {
    verdictHeadline: string;
    failureScenarios: Array<{
      title: string;
      mechanism: string;
    }>;
    hiddenCosts90d: string;
    cheapExperiment7d: string;
  };
  engine: string;
}

function escapeHtml(str: string): string {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildStandaloneLandingHtml(spec: SmokeTestKit["landingSpec"]): string {
  const bulletsHtml = spec.bullets
    .map(
      (b) => `
      <div class="feat-item">
        <div class="feat-dot"></div>
        <div>${escapeHtml(b)}</div>
      </div>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${escapeHtml(spec.brandName)} — ${escapeHtml(spec.headline)}</title>
<style>
  :root { --bg:#fafaf8; --card:#ffffff; --ink:#111318; --muted:#565e6d; --border:#e4e6eb; --accent:#0b6b46; --accent-soft:#ecfdf5; }
  * { box-sizing:border-box; margin:0; padding:0; }
  body { font-family:-apple-system,BlinkMacSystemFont,'Inter','Segoe UI',sans-serif; background:var(--bg); color:var(--ink); line-height:1.5; -webkit-font-smoothing:antialiased; }
  .wrap { max-width:920px; margin:0 auto; padding:24px 20px 64px; }
  header { display:flex; justify-content:space-between; align-items:center; padding-bottom:28px; border-bottom:1px solid var(--border); }
  .logo { font-weight:800; font-size:17px; letter-spacing:-0.02em; display:flex; align-items:center; gap:8px; }
  .logo-sq { width:22px; height:22px; border-radius:6px; background:var(--ink); color:#fff; display:grid; place-items:center; font-size:12px; font-weight:800; }
  .nav-cta { font-size:13px; font-weight:600; color:var(--ink); text-decoration:none; padding:7px 14px; border:1px solid var(--border); border-radius:7px; background:#fff; }
  .hero { padding:44px 0 32px; text-align:left; max-width:740px; }
  .eyebrow { display:inline-block; font-size:12px; font-weight:700; color:var(--accent); background:var(--accent-soft); border:1px solid #a7f3d0; padding:4px 10px; border-radius:99px; margin-bottom:16px; }
  h1 { font-size:clamp(28px,5vw,42px); font-weight:800; letter-spacing:-0.03em; line-height:1.12; margin-bottom:16px; }
  .sub { font-size:16.5px; color:var(--muted); margin-bottom:26px; max-width:640px; }
  .capture-box { background:var(--card); border:1px solid var(--border); border-radius:12px; padding:18px; box-shadow:0 4px 20px rgba(17,19,24,0.04); max-width:600px; }
  .form-row { display:flex; gap:10px; flex-wrap:wrap; }
  input[type=email] { flex:1 1 220px; height:44px; padding:0 14px; border:1px solid #cfd4dc; border-radius:8px; font-size:14.5px; outline:none; }
  input[type=email]:focus { border-color:var(--ink); }
  button.primary { height:44px; padding:0 20px; background:var(--ink); color:#fff; border:none; border-radius:8px; font-size:14px; font-weight:700; cursor:pointer; white-space:nowrap; }
  button.primary:hover { background:#272c38; }
  .price-meta { margin-top:10px; font-size:12.5px; color:var(--muted); display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; }
  .grid-2 { display:grid; grid-template-columns:repeat(auto-fit,minmax(260px,1fr)); gap:16px; margin-top:32px; }
  .card { background:var(--card); border:1px solid var(--border); border-radius:12px; padding:20px; }
  .card h3 { font-size:14px; text-transform:uppercase; letter-spacing:0.05em; color:var(--muted); margin-bottom:12px; }
  .feat-item { display:flex; gap:10px; align-items:flex-start; margin-bottom:11px; font-size:14px; }
  .feat-dot { width:8px; height:8px; border-radius:50%; background:var(--accent); margin-top:7px; flex-shrink:0; }
  .vs-row { font-size:13.5px; padding:10px 12px; border-radius:8px; margin-bottom:10px; }
  .vs-bad { background:#fef2f2; border:1px solid #fecaca; color:#991b1b; }
  .vs-good { background:var(--accent-soft); border:1px solid #a7f3d0; color:#065f46; }
  .guarantee { margin-top:24px; padding:16px 20px; border-radius:10px; background:#f3f4f6; font-size:13.5px; color:var(--ink); border:1px solid var(--border); }
  #thanks { display:none; padding:12px 14px; border-radius:8px; background:var(--accent-soft); border:1px solid #a7f3d0; color:#065f46; font-weight:600; font-size:14px; }
</style>
</head>
<body>
  <div class="wrap">
    <header>
      <div class="logo"><span class="logo-sq">${escapeHtml(spec.brandName.slice(0, 1).toUpperCase())}</span>${escapeHtml(spec.brandName)}</div>
      <a class="nav-cta" href="#pilot">${escapeHtml(spec.ctaSecondary)}</a>
    </header>
    <section class="hero">
      <div class="eyebrow">${escapeHtml(spec.eyebrow)}</div>
      <h1>${escapeHtml(spec.headline)}</h1>
      <p class="sub">${escapeHtml(spec.subheadline)}</p>
      <div class="capture-box" id="pilot">
        <form id="leadForm" class="form-row">
          <input type="email" id="emailInput" required placeholder="Enter your work email..." />
          <button type="submit" class="primary">${escapeHtml(spec.ctaPrimary)}</button>
        </form>
        <div id="thanks">Spot reserved. We will send your 10-minute sandbox setup link within 2 hours.</div>
        <div class="price-meta">
          <span><strong>${escapeHtml(spec.priceLabel)}</strong> · Month-to-month</span>
          <span>No annual lock-in · Cancel in 1 click</span>
        </div>
      </div>
    </section>
    <section class="grid-2">
      <div class="card">
        <h3>What you get on Day 1</h3>
        ${bulletsHtml}
      </div>
      <div class="card">
        <h3>Why teams switch from ${escapeHtml(spec.giantName)}</h3>
        <div class="vs-row vs-bad"><strong>${escapeHtml(spec.giantName)}:</strong> ${escapeHtml(spec.giantPain)}</div>
        <div class="vs-row vs-good"><strong>${escapeHtml(spec.brandName)}:</strong> ${escapeHtml(spec.ourAdvantage)}</div>
      </div>
    </section>
    <div class="guarantee"><strong>Founding Pilot Guarantee:</strong> ${escapeHtml(spec.pilotGuarantee)}</div>
  </div>
  <script>
    document.getElementById('leadForm').addEventListener('submit', function(e) {
      e.preventDefault();
      document.getElementById('leadForm').style.display = 'none';
      document.getElementById('thanks').style.display = 'block';
    });
  </script>
</body>
</html>`;
}

function buildDeterministicKit(model: Record<string, unknown>): SmokeTestKit {
  const company = String(model.exampleCompany || "Market Leader");
  const name = String(model.name || "B2B SaaS Model");
  const target = String(model.targetCustomer || "SMB Owners");
  const failurePoint = String(model.failurePoint || "Длинный цикл продаж и недоверие к новому бренду");
  const bp = (model.blueprint90d || {}) as Record<string, unknown>;
  const arpu = Number(bp.defaultArpuUsd || 149);
  const wedge = String(
    bp.wedgeAgainstGiant ||
      `Узкий self-serve инструмент без годовых контрактов, который решает главную боль клиентов ${company} за 10 минут настройки.`
  );

  const BRAND_PRESETS: Record<string, string> = {
    Podium: "CallCatch",
    Gorgias: "ReplyDock",
    Squire: "TrimFlow",
    Calendly: "SlotSync",
    MaintainX: "FixPulse",
    Loom: "ClipBrief",
    Intercom: "DeskPilot",
    Klaviyo: "CartFlow",
    ElevenLabs: "VoiceForge",
  };
  const brandClean = company.split(/[\s/]/)[0].replace(/[^a-zA-Z]/g, "") || "Pulse";
  const brandName = BRAND_PRESETS[company] || `${brandClean}Flow`;

  const landingSpec: SmokeTestKit["landingSpec"] = {
    brandName,
    eyebrow: `Focused, no-contract alternative to ${company}`,
    headline: `Get 80% of ${company}'s revenue impact in 10 minutes — without enterprise contracts.`,
    subheadline: `Built specifically for lean teams who want fast self-serve setup, transparent flat pricing, and zero sales calls.`,
    priceLabel: `$${arpu}/mo flat`,
    ctaPrimary: "Start 7-Day Pilot",
    ctaSecondary: "See 3-Min Demo",
    bullets: [
      `Live in under 10 minutes with self-serve onboarding — no 3-week implementation.`,
      `Transparent $${arpu}/mo flat subscription with month-to-month flexibility.`,
      `Purpose-built workflow covering the exact daily job without bloated enterprise menus.`,
    ],
    giantName: company,
    giantPain: `Heavy annual contracts, opaque add-on fees, and enterprise complexity designed for 500-person teams.`,
    ourAdvantage: `One sharp workflow, flat $${arpu}/mo card billing, and direct founder support during your 7-day pilot.`,
    pilotGuarantee: `Launch your pilot in 48 hours. If it does not save your team time or capture real pipeline in 14 days, you pay $0.`,
  };

  return {
    landingSpec,
    landingHtml: buildStandaloneLandingHtml(landingSpec),
    outreachPack: [
      {
        channel: "Cold Email #1 (Боль гиганта)",
        timing: "День 1 · Отправка 50 целевым ЛПР",
        subject: `Quick question about your ${company} setup`,
        body: `Hi [First Name],\n\nNoticed you're running operations in [City/Niche]. A lot of teams we speak with like what ${company} does, but hate being locked into bloated annual plans just to use the core workflow.\n\nWe built a lightweight alternative (${brandName}) that sets up in 10 minutes at a flat $${arpu}/mo — month-to-month, zero sales demos.\n\nWant me to send a 90-second Loom showing how it works for a team your size?\n\nBest,\n[Your Name]`,
      },
      {
        channel: "LinkedIn / WhatsApp DM (Прямой клин)",
        timing: "День 2 · Короткое касание без спама",
        subject: "Short DM",
        body: `Hey [First Name] — quick question: are you currently using ${company} or handling this manually? We're onboarding 5 founding teams onto a faster, no-contract version ($${arpu}/mo) with 7-day free pilot. Worth a 5-min look?`,
      },
      {
        channel: "Follow-up #2 (Триггер срочности)",
        timing: "День 5 · Тем, кто открыл письмо, но не ответил",
        subject: `Re: Quick question about your ${company} setup`,
        body: `Hi [First Name],\n\nClosing the loop here — we have 2 founding pilot slots left this week where I personally migrate your setup for free in 15 minutes.\n\nIf you're happy with your current setup, no worries at all — just reply "all set" and I won't follow up again.`,
      },
    ],
    custdevScript: {
      duration: "10 минут (жёсткий тайминг без презентации слайдов)",
      opening: `«Спасибо за 10 минут. Я не буду показывать длинную презентацию — хочу за 3 минуты понять, как у вас сейчас устроен процесс (${name.slice(0, 60)}) и где вы теряете деньги или время.»`,
      killerMoneyQuestion: `«Если к пятнице я настрою вам рабочий пилот под ваш аккаунт с гарантией возврата, готовы привязать карту на $${arpu}/мес с 7-дневным бесплатным периодом прямо сейчас?»`,
      objectionHandler: `Если говорят «интересно, напишите через месяц» — это мягкий отказ. Спросите: «Чего ровно одного не хватает, чтобы включить это уже на этой неделе?» Ответ даст настоящую точку отказа.`,
    },
    killOrScaleRule: {
      sampleSize: "50 целевых контактов (${target.slice(0, 55)}) + 100 кликов на Smoke-Test лендинг за 14 дней".replace(
        "${target.slice(0, 55)}",
        target.slice(0, 55)
      ),
      killThreshold: "Меньше 3 ответов с интересом И 0 готовых оставить карту на пилот → закрываем гипотезу на 14-й день и берём следующую модель из радара.",
      scaleThreshold: "От 5 целевых созвонов И минимум 2 предоплаты / привязки карты по $${arpu}/мес → фиксируем спрос и допиливаем MVP до релиза.".replace(
        "${arpu}",
        String(arpu)
      ),
    },
    devilsAdvocate: {
      verdictHeadline: `Почему команда может сжечь 90 дней впустую на аналоге ${company}`,
      failureScenarios: [
        {
          title: "1. Ловушка главной точки отказа",
          mechanism: `${failurePoint}. Если не обойти это архитектурно до написания кода, первые 20 лидов сольются на этапе подключения.`,
        },
        {
          title: "2. Ложный позитив от вежливых интервью",
          mechanism: `Целевые клиенты (${target.slice(0, 80)}) часто хвалят дешёвую альтернативу на словах, но не готовы мигрировать рабочие процессы из-за инерции команды.`,
        },
        {
          title: "3. Недооценка стоимости привлечения (CAC)",
          mechanism: `В нише с гигантом ${company} клики в Google Ads перегреты ($15–$40 за клик). Ставка на платную рекламу с нуля убьёт экономику до первых 5 продаж — выжить можно только через прямой точечный аутрич и клин: ${wedge.slice(0, 120)}`,
        },
      ],
      hiddenCosts90d: `Прогрев доменов и почты для аутрича ($80/мес), API/телефония/интеграции ($100–$250/мес), парсинг базы ЛПР (Apollo/Clay $150/мес) и Stripe комиссия 2.9%.`,
      cheapExperiment7d: `Поднять скачанный HTML-лендинг на домене за $12, спарсить 100 целевых компаний из Google Maps/Apollo, отправить 3-шаговую серию писем и проверить, дадут ли хотя бы 2 клиента согласие на предоплату $${arpu}/мес.`,
    },
    engine: "Deterministic Smoke-Test Engine",
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const model = body?.model;
    if (!model || !model.exampleCompany) {
      return NextResponse.json({ error: "Не переданы данные карточки модели." }, { status: 400 });
    }

    const fallback = buildDeterministicKit(model);
    const groqKey = process.env.GROQ_API_KEY;
    const geminiKey = process.env.GEMINI_API_KEY;

    const bp = model.blueprint90d || {};
    const prompt = `Ты жёсткий B2B-фаундер и венчурный партнёр. Сгенерируй боевой 48-часовой комплект проверки спроса (Smoke-Test Kit) и стресс-тест «Адвокат дьявола» для запуска быстрого конкурента-клина против компании "${model.exampleCompany}" (${model.companyValuation}).

Вводные модели:
- Ниша: ${model.name}
- Как зарабатывает: ${model.howItMakesMoney}
- Формат выручки: ${model.revenueFormat}
- Целевой клиент: ${model.targetCustomer}
- Рынок: ${model.market}
- Главная точка отказа: ${model.failurePoint}
- Клин против гиганта: ${bp.wedgeAgainstGiant || "Узкий self-serve без годовых контрактов"}
- Рекомендуемый чек пилота: $${bp.defaultArpuUsd || 149}/мес

Верни СТРОГО валидный JSON без markdown:
{
  "landingSpec": {
    "brandName": "Короткое чистое английское имя бренда без штампов (1-2 слова)",
    "eyebrow": "Короткий английский теглайн (Alternative to ${model.exampleCompany}...)",
    "headline": "Мощный конкретный английский заголовок под боль клиента (до 12 слов)",
    "subheadline": "1 конкретное английское предложение с измеримой выгодой",
    "priceLabel": "Например: $149/mo flat",
    "ctaPrimary": "Start 7-Day Pilot",
    "ctaSecondary": "Watch 2-Min Demo",
    "bullets": ["Конкретная выгода 1 (EN)", "Конкретная выгода 2 (EN)", "Конкретная выгода 3 (EN)"],
    "giantName": "${model.exampleCompany}",
    "giantPain": "Главная боль гиганта на английском (1 предложение)",
    "ourAdvantage": "Наше преимущество на английском (1 предложение)",
    "pilotGuarantee": "Честная гарантия пилота без риска на английском (1 предложение)"
  },
  "outreachPack": [
    { "channel": "Cold Email #1 (на боль гиганта)", "timing": "День 1", "subject": "EN subject", "body": "Короткое живое английское письмо ЛПР (до 85 слов) с конкретным клином" },
    { "channel": "LinkedIn / WhatsApp DM", "timing": "День 2", "subject": "DM", "body": "Короткое сообщение на английском (до 55 слов)" },
    { "channel": "Follow-up #2 (закрытие петли)", "timing": "День 5", "subject": "Re: ...", "body": "Короткий дожим на английском (до 55 слов)" }
  ],
  "custdevScript": {
    "duration": "10 минут",
    "opening": "Точная фраза старта созвона (на русском для собственника)",
    "killerMoneyQuestion": "Прямой вопрос на предоплату/карту (на русском)",
    "objectionHandler": "Как отработать мягкий отказ (на русском)"
  },
  "killOrScaleRule": {
    "sampleSize": "Точный объём выборки за 14 дней (на русском)",
    "killThreshold": "При какой цифре беспощадно режем гипотезу (на русском)",
    "scaleThreshold": "При какой цифре начинаем писать MVP (на русском)"
  },
  "devilsAdvocate": {
    "verdictHeadline": "Жёсткий заголовок риска на русском",
    "failureScenarios": [
      { "title": "Сценарий провала #1 (RU)", "mechanism": "Конкретный механизм провала (RU, 1-2 предложения)" },
      { "title": "Сценарий провала #2 (RU)", "mechanism": "Конкретный механизм провала (RU, 1-2 предложения)" },
      { "title": "Сценарий провала #3 (RU)", "mechanism": "Конкретный механизм провала (RU, 1-2 предложения)" }
    ],
    "hiddenCosts90d": "Конкретные скрытые траты в долларах за 90 дней (RU)",
    "cheapExperiment7d": "Конкретный 7-дневный эксперимент за $200 до написания кода (RU)"
  }
}`;

    const tryParseAndReturn = (rawJson: string, engine: string) => {
      const parsed = JSON.parse(rawJson);
      if (!parsed?.landingSpec?.headline || !Array.isArray(parsed?.outreachPack)) {
        return null;
      }
      const spec: SmokeTestKit["landingSpec"] = {
        brandName: String(parsed.landingSpec.brandName || fallback.landingSpec.brandName),
        eyebrow: String(parsed.landingSpec.eyebrow || fallback.landingSpec.eyebrow),
        headline: String(parsed.landingSpec.headline || fallback.landingSpec.headline),
        subheadline: String(parsed.landingSpec.subheadline || fallback.landingSpec.subheadline),
        priceLabel: String(parsed.landingSpec.priceLabel || fallback.landingSpec.priceLabel),
        ctaPrimary: String(parsed.landingSpec.ctaPrimary || fallback.landingSpec.ctaPrimary),
        ctaSecondary: String(parsed.landingSpec.ctaSecondary || fallback.landingSpec.ctaSecondary),
        bullets: Array.isArray(parsed.landingSpec.bullets)
          ? parsed.landingSpec.bullets.slice(0, 3).map(String)
          : fallback.landingSpec.bullets,
        giantName: String(parsed.landingSpec.giantName || model.exampleCompany),
        giantPain: String(parsed.landingSpec.giantPain || fallback.landingSpec.giantPain),
        ourAdvantage: String(parsed.landingSpec.ourAdvantage || fallback.landingSpec.ourAdvantage),
        pilotGuarantee: String(parsed.landingSpec.pilotGuarantee || fallback.landingSpec.pilotGuarantee),
      };

      const kit: SmokeTestKit = {
        landingSpec: spec,
        landingHtml: buildStandaloneLandingHtml(spec),
        outreachPack: parsed.outreachPack.slice(0, 3),
        custdevScript: parsed.custdevScript || fallback.custdevScript,
        killOrScaleRule: parsed.killOrScaleRule || fallback.killOrScaleRule,
        devilsAdvocate: parsed.devilsAdvocate || fallback.devilsAdvocate,
        engine,
      };
      return kit;
    };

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
            temperature: 0.35,
            response_format: { type: "json_object" },
            messages: [{ role: "user", content: prompt }],
          }),
          signal: AbortSignal.timeout(16000),
        });
        if (r.ok) {
          const data = await r.json();
          const kit = tryParseAndReturn(data.choices[0].message.content, "Groq Llama-3.3 70B");
          if (kit) return NextResponse.json(kit);
        }
      } catch {
        // try Gemini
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
              generationConfig: { responseMimeType: "application/json", temperature: 0.35 },
            }),
            signal: AbortSignal.timeout(16000),
          }
        );
        if (r.ok) {
          const data = await r.json();
          const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
          const kit = tryParseAndReturn(text, "Gemini 2.5 Flash");
          if (kit) return NextResponse.json(kit);
        }
      } catch {
        // fallback
      }
    }

    return NextResponse.json(fallback);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Ошибка генерации комплекта проверки спроса" },
      { status: 500 }
    );
  }
}
