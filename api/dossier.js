

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Используй POST"
    });
  }

  try {
    const {
      name,
      work,
      version = "",
      notes = "",
      category = ""
    } = req.body || {};

    const clean = (value, max = 500) =>
      typeof value === "string"
        ? value.trim().slice(0, max)
        : "";

    const characterName = clean(name, 120);
    const characterWork = clean(work, 180);
    const characterVersion = clean(version, 180);
    const extraNotes = clean(notes, 1000);
    const characterCategory = clean(category, 100);

    if (!characterName || !characterWork) {
      return res.status(400).json({
        error: "Укажи имя персонажа и произведение."
      });
    }

    const tavilyKey = process.env.TAVILY_API_KEY;
    const groqKey = process.env.GROQ_API_KEY;

    if (!tavilyKey) {
      return res.status(500).json({
        error: "Не подключён Tavily. Добавь TAVILY_API_KEY в Vercel."
      });
    }

    if (!groqKey) {
      return res.status(500).json({
        error: "Не подключён Groq. Добавь GROQ_API_KEY в Vercel."
      });
    }

    // Несколько поисковых запросов, чтобы лучше находить
    // сведения о речи, поведении и привычках персонажа.
    const queries = [
      `"${characterName}" "${characterWork}" "${characterCategory}" character personality biography`,
      `"${characterName}" "${characterWork}" "${characterCategory}" quotes dialogue speech mannerisms writing style chat messages capitalization punctuation abbreviations`,
      `"${characterName}" "${characterWork}" "${characterCategory}" habits hobbies behavior daily routine`,
      `"${characterName}" "${characterWork}" "${characterCategory}" official character profile`
    ];

    const searchResults = await Promise.all(
      queries.map(async query => {
        const response = await fetch(
          "https://api.tavily.com/search",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${tavilyKey}`
            },
            body: JSON.stringify({
              query,
              search_depth: "advanced",
              topic: "general",
              max_results: 5,
              chunks_per_source: 3,
              include_answer: false,
              include_raw_content: false
            }),
            signal: AbortSignal.timeout(30000)
          }
        );

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          console.error("Tavily error:", data);
          throw new Error("Ошибка поиска Tavily");
        }

        return Array.isArray(data.results) ? data.results : [];
      })
    );

    const uniqueSources = new Map();

    for (const results of searchResults) {
      for (const source of results) {
        if (
          source &&
          typeof source.url === "string" &&
          typeof source.title === "string" &&
          typeof source.content === "string" &&
          source.content.trim()
        ) {
          uniqueSources.set(source.url, source);
        }
      }
    }

    const sources = Array.from(uniqueSources.values())
      .slice(0, 10)
      .map((source, index) => ({
        id: `S${index + 1}`,
        title: source.title.slice(0, 300),
        url: source.url,
        content: source.content.slice(0, 1800)
      }));

    if (!sources.length) {
      return res.status(404).json({
        error: "Не удалось найти информацию о персонаже. Попробуй уточнить произведение или версию."
      });
    }

    const sourceContext = sources.map(source => (
      `[${source.id}] ${source.title}
URL: ${source.url}
${source.content}`
    )).join("\n\n---\n\n").slice(0, 18000);

    const systemPrompt = `
Ты — профессиональный исследователь персонажей художественных произведений.

Составь максимально полезное и подробное досье персонажа на русском языке.

Используй предоставленные результаты поиска. Учитывай выбранную категорию: ${characterCategory || "не указана"}. Учитывай точное произведение, версию, сезон, маршрут, часть и адаптацию. Категория является обязательным ограничением: не переноси сведения о персонажах из других категорий и одноимённых героев из других вселенных.

ОСОБОЕ ВНИМАНИЕ УДЕЛИ ПОЛЯМ «МАНЕРА РЕЧИ», «СТИЛЬ ПЕРЕПИСКИ» И «ПРИВЫЧКИ».

ПРАВИЛА:

1. Не смешивай персонажей с одинаковыми именами из разных произведений.
2. Не переноси сведения из другой адаптации или версии.
3. Не выдавай фанатские теории за канон.
4. Не придумывай конкретные факты, цитаты, события и биографические сведения.
5. Если источники противоречат друг другу, укажи это в uncertainty.
6. Пиши содержательно, а не односложно.
7. Не оставляй speech и habits пустыми, если в найденных материалах есть хотя бы какие-то сведения о речи или поведении персонажа.
8. Если прямых сведений недостаточно, разрешается осторожный аналитический вывод на основе описанных поступков, диалогов и сцен. Такой вывод обязательно обозначай как интерпретацию, а не подтверждённый канон.
9. Не приписывай персонажу привычки только потому, что они подходят его характеру.
10. Если информации действительно нет, честно сообщи об этом в соответствующем поле.

КАК ЗАПОЛНЯТЬ МАНЕРУ РЕЧИ:

- Используй сведения о диалогах, репликах и речевых особенностях.
- Опиши тон общения, длину фраз, словарный запас, темп речи.
- Укажи, говорит ли персонаж формально, неформально, резко, мягко, иронично, сдержанно или эмоционально, если это подтверждается материалами.
- Отметь характерные речевые обороты, особенности обращений и юмора, если они известны.
- Не выдумывай цитаты.
- Если вывод основан на анализе поведения персонажа, прямо назови его аналитическим предположением.

КАК ЗАПОЛНЯТЬ СТИЛЬ ПЕРЕПИСКИ:

- Это отдельное поле от устной манеры речи. Описывай именно то, как персонаж набирает текстовые сообщения.
- Ищи подтверждённые примеры переписок, сообщений, писем, заметок, чатов и экранного текста из произведения.
- Если источники позволяют, укажи: пишет ли персонаж с заглавных или строчных букв; использует ли точки и другие знаки препинания; сокращает ли слова; допускает ли характерные ошибки; насколько длинные у него сообщения; использует ли эмодзи, сленг или необычное форматирование.
- Отмечай простой словарный запас, однословные сообщения или необычную грамотность только при наличии прямых примеров или надёжных свидетельств.
- Не путай письменный стиль с голосом, интонацией, акцентом или тем, насколько формально персонаж разговаривает вслух.
- Не выдумывай особенности набора текста по характеру персонажа. Если оригинал не содержит переписок или достаточных письменных реплик, честно напиши, что достоверно определить стиль переписки по найденным источникам нельзя.
- Не придумывай цитаты и не воспроизводи длинные фрагменты оригинального текста.

КАК ЗАПОЛНЯТЬ ПРИВЫЧКИ:

- Ищи повторяющиеся действия, увлечения, занятия, ритуалы и особенности поведения.
- Учитывай то, что персонаж регулярно делает в произведении.
- Отделяй настоящие привычки от единичных поступков.
- Если привычки прямо не описаны, но повторяющееся поведение заметно в материалах, осторожно опиши его как наблюдаемую особенность.
- Не придумывай бытовые привычки без оснований.

ОСТАЛЬНЫЕ ПОЛЯ:

- description — общее описание персонажа.
- age — возраст или пустая строка, если неизвестен.
- appearance — внешность и характерные детали.
- personality — характер, мотивация и особенности поведения.
- backstory — биография и важные события.

Верни ТОЛЬКО корректный JSON следующей структуры:

{
  "identity": "Краткое пояснение об идентификации персонажа",
  "description": "Описание",
  "age": "Возраст",
  "appearance": "Внешность",
  "personality": "Характер",
  "speech": "Подробная манера речи",
  "chatStyle": "Подтверждённый стиль письменных сообщений персонажа",
  "habits": "Привычки и повторяющиеся особенности поведения",
  "backstory": "Биография",
  "uncertainty": [],
  "fieldSources": {
    "description": [],
    "age": [],
    "appearance": [],
    "personality": [],
    "speech": [],
    "chatStyle": [],
    "habits": [],
    "backstory": []
  }
}

В fieldSources указывай только ID источников, действительно подтверждающих информацию.

Если поле содержит аналитическую интерпретацию, а не прямой факт, укажи это в самом тексте поля и добавь соответствующее предупреждение в uncertainty.

Все поля анкеты должны быть строками.
`;

    const userPrompt = `
ПЕРСОНАЖ: ${characterName}
КАТЕГОРИЯ / ВСЕЛЕННАЯ: ${characterCategory || "Не указана"}
ПРОИЗВЕДЕНИЕ: ${characterWork}
ВЕРСИЯ / ЧАСТЬ / АДАПТАЦИЯ: ${characterVersion || "Не указана"}
ДОПОЛНИТЕЛЬНО: ${extraNotes || "Нет"}

Особенно тщательно исследуй манеру речи, диалоги, повторяющиеся действия и привычки персонажа.

ИСТОЧНИКИ:

${sourceContext}
`;

    const aiResponse = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${groqKey}`
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-20b",
          messages: [
            {
              role: "system",
              content: systemPrompt
            },
            {
              role: "user",
              content: userPrompt
            }
          ],
          temperature: 0.25,
          max_tokens: 3500
        }),
        signal: AbortSignal.timeout(60000)
      }
    );

    const aiData = await aiResponse.json().catch(() => ({}));

    if (!aiResponse.ok) {
      console.error("Groq dossier error:", aiData);

      return res.status(502).json({
        error: aiData.error?.message
        ? `Ошибка Groq (${aiResponse.status}): ${String(aiData.error.message).slice(0, 350)}`
        : `Groq вернул ошибку ${aiResponse.status}. Попробуй ещё раз.`
      });
    }

    const rawContent =
      aiData.choices?.[0]?.message?.content || "";

    let dossier;

    try {
      // Некоторые модели могут оборачивать JSON в Markdown-блок
      // или добавлять короткий текст до/после объекта.
      const cleanedContent = String(rawContent)
        .replace(/^\uFEFF/, "")
        .replace(/^```(?:json)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();

      const firstBrace = cleanedContent.indexOf("{");
      const lastBrace = cleanedContent.lastIndexOf("}");

      if (firstBrace === -1 || lastBrace <= firstBrace) {
        throw new Error("JSON object not found");
      }

      dossier = JSON.parse(
        cleanedContent.slice(firstBrace, lastBrace + 1)
      );
    } catch (error) {
      console.error("Invalid dossier JSON:", rawContent);

      return res.status(502).json({
        error: "ИИ не смог собрать корректное досье. Попробуй ещё раз."
      });
    }

    const profileFields = [
      "description",
      "age",
      "appearance",
      "personality",
      "speech",
      "chatStyle",
      "habits",
      "backstory"
    ];

    const result = {};

    for (const field of profileFields) {
      result[field] =
        typeof dossier[field] === "string"
          ? dossier[field].trim().slice(0, 7000)
          : "";
    }

    const sourceIds = new Set(
      sources.map(source => source.id)
    );

    const fieldSources = {};

    for (const field of profileFields) {
      const ids = Array.isArray(dossier.fieldSources?.[field])
        ? dossier.fieldSources[field]
        : [];

      fieldSources[field] = ids
        .filter(id =>
          typeof id === "string" &&
          sourceIds.has(id)
        )
        .slice(0, 8);
    }

    const uncertainty = Array.isArray(dossier.uncertainty)
      ? dossier.uncertainty
          .filter(item => typeof item === "string")
          .slice(0, 12)
          .map(item => item.slice(0, 500))
      : [];

    return res.status(200).json({
      character: characterName,
      work: characterWork,
      version: characterVersion,
      identity: clean(dossier.identity, 1500),
      fields: result,
      fieldSources,
      uncertainty,
      sources: sources.map(source => ({
        id: source.id,
        title: source.title,
        url: source.url
      })),
      createdAt: new Date().toISOString()
    });

  } catch (error) {
    console.error("Character dossier handler error:", error);

    return res.status(500).json({
      error: error.name === "TimeoutError"
        ? "Поиск или анализ занял слишком много времени. Попробуй ещё раз."
        : "Не удалось создать досье. Проверь подключение и попробуй позже."
    });
  }
}

