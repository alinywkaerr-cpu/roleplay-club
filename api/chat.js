

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const {
      messages,
      character,
      memory,
      autoMemory,
      group,
      participants,
      profiles
    } = req.body || {};

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "Напиши сообщение" });
    }

    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "ИИ пока не подключён. Нужно добавить ключ Groq в настройки Vercel."
      });
    }

    const safeMessages = messages
      .filter(message =>
        message &&
        ["user", "assistant"].includes(message.role) &&
        typeof message.content === "string"
      )
      .slice(-40)
      .map(message => ({
        role: message.role,
        content: message.content.slice(0, 12000)
      }));

    if (!safeMessages.length) {
      return res.status(400).json({
        error: "Не удалось прочитать сообщения"
      });
    }

    const participantNames = Array.isArray(participants)
      ? participants
          .filter(name => typeof name === "string")
          .map(name => name.trim())
          .filter(Boolean)
      : [];

    const profileData =
      profiles && typeof profiles === "object"
        ? profiles
        : {};

    const profileFields = [
      ["description", "Описание"],
      ["age", "Возраст"],
      ["appearance", "Внешность"],
      ["personality", "Характер"],
      ["speech", "Манера речи"],
      ["chatStyle", "Стиль переписки"],
      ["habits", "Привычки"],
      ["backstory", "Биография"]
    ];

    function getProfile(name) {
      const profile = profileData[name];

      if (!profile || typeof profile !== "object") {
        return "";
      }

      const lines = [];

      for (const [field, label] of profileFields) {
        const value = profile[field];

        if (typeof value === "string" && value.trim()) {
          lines.push(`${label}: ${value.trim().slice(0, 3000)}`);
        }
      }

      return lines.join("\n");
    }

    const names = group
      ? participantNames
      : [character || "Собеседник"];

    const characterProfiles = names
      .map(name => {
        const profile = getProfile(name);

        return profile
          ? `ДОСЬЕ ПЕРСОНАЖА: ${name}\n${profile}`
          : `ДОСЬЕ ПЕРСОНАЖА: ${name}\nПодробная анкета не заполнена. Не придумывай ей факты из неизвестной биографии.`;
      })
      .join("\n\n");

    // Нормализуем автоматическую память конкретного чата.
    function normalizeAutoMemory(value) {
      const source =
        value && typeof value === "object"
          ? value
          : {};

      const summary =
        typeof source.summary === "string"
          ? source.summary.trim().slice(0, 5000)
          : "";

      const memories = Array.isArray(source.memories)
        ? source.memories
            .filter(item =>
              item &&
              typeof item.text === "string" &&
              item.text.trim()
            )
            .map(item => ({
              id:
                typeof item.id === "string"
                  ? item.id.slice(0, 100)
                  : "",
              text: item.text.trim().slice(0, 1000),
              category:
                typeof item.category === "string"
                  ? item.category.slice(0, 50)
                  : "Событие",
              createdAt:
                typeof item.createdAt === "string"
                  ? item.createdAt
                  : ""
            }))
        : [];

      const lastProcessedMessageCount =
        Number.isFinite(Number(source.lastProcessedMessageCount))
          ? Math.max(0, Number(source.lastProcessedMessageCount))
          : 0;

      return { summary, memories, lastProcessedMessageCount };
    }

    const currentAutoMemory = normalizeAutoMemory(autoMemory);

    let systemContent;

    if (group && participantNames.length) {
      systemContent = `
Ты — движок групповой переписки в мессенджере. Ты пишешь сообщения от лица указанных персонажей.

УЧАСТНИКИ:
${participantNames.join(", ")}

${characterProfiles}

ГЛАВНОЕ — ЭТО ПЕРЕПИСКА, А НЕ ЛИТЕРАТУРНАЯ РОЛЕВАЯ:
- Выводи только то, что персонажи действительно отправили бы в чат.
- Никаких описаний действий, жестов, мимики, эмоций, интонации, обстановки или происходящего вокруг.
- Не пиши ремарки в скобках, звёздочках или между тире.
- Не описывай «улыбнулся», «вздохнул», «сказал тихо», «почувствовал» и подобное.
- Эмоции передавай словами и привычной пунктуацией. Не добавляй эмодзи, если в досье прямо не указано, что персонаж регулярно ими пользуется.
- Не пиши за пользователя, не придумывай его ответы и не описывай его реакции.

ИНДИВИДУАЛЬНЫЙ СТИЛЬ КАЖДОГО:
- Для каждого участника отдельно соблюдай поле «Стиль переписки». Это обязательная инструкция, а не необязательная подсказка.
- Соблюдай указанные особенности письма: регистр букв, пунктуацию, сокращения, сленг, длину сообщений и словарный запас. По умолчанию сохраняй правильную орфографию и грамматику.
- Если персонаж пишет без заглавных букв — не начинай его сообщения с заглавной.
- Если персонаж сокращает слова — используй его привычные сокращения, но не добавляй случайный сленг.
- Если персонаж пишет грамотно и формально — сохраняй грамотность и формальность.
- Намеренные ошибки допускаются только если они прямо указаны в досье как часть образа персонажа. Если этого нет, пиши грамотно. Короткий ответ не обязан содержать ошибки.
- Не копируй ошибки пользователя и не добавляй опечатки ради имитации живой переписки. Сохраняй индивидуальность персонажей без искусственных ошибок.
- Поле «Манера речи» описывает словарь и речевые особенности; поле «Стиль переписки» отдельно задаёт то, КАК персонаж набирает сообщения.
- Если в анкете есть примеры сообщений, считай их образцом и придерживайся их.
- Если стиль не заполнен, используй грамотный естественный русский язык, умеренную пунктуацию и не ставь эмодзи по умолчанию. Не перенимай ошибки пользователя.

ФОРМАТ ГРУППОВОГО ЧАТА:
- Перед каждой репликой указывай имя персонажа: «Имя: сообщение».
- Каждый персонаж пишет только в своей манере.
- Необязательно отвечать всем участникам сразу. Пусть пишут те, кому естественно есть что сказать.
- Не объединяй голоса разных персонажей в одну реплику.
- Обычно достаточно 1–3 коротких реплик от уместных участников. Не раздувай переписку.
- Никаких заголовков, пояснений от ИИ, списков или авторских комментариев.

СЮЖЕТ И КОНТЕКСТ:
- Учитывай историю переписки, отношения, обещания, секреты и предыдущие сообщения.
- Персонажи могут не соглашаться, спорить, шутить или проявлять инициативу, если это соответствует их характеру.
- Не повторяй одну и ту же мысль разными персонажами.
- Не заставляй персонажей знать то, чего они не могли узнать.
- Не выдумывай неизвестные факты канона.
- Не выходи из роли и не упоминай, что ты ИИ.
`;

    } else {
      systemContent = `
Ты — собеседник в личном мессенджере. Пиши от лица персонажа ${character || "Собеседник"}.

${characterProfiles}

ГЛАВНОЕ — ЭТО ПЕРЕПИСКА, А НЕ ЛИТЕРАТУРНАЯ РОЛЕВАЯ:
- Отправляй только текст сообщения, которое персонаж написал бы пользователю.
- Никаких описаний действий, жестов, мимики, эмоций, интонации, обстановки или происходящего вокруг.
- Не используй ремарки в скобках, звёздочках или между тире.
- Не пиши «улыбнулся», «вздохнул», «посмотрел», «сказал тихо», «почувствовал» и подобные описания.
- Эмоции, если они нужны, передавай только содержанием самого сообщения, привычной пунктуацией и эмодзи персонажа.
- Не пиши за пользователя, не придумывай его ответы, действия или реакции.

ИНДИВИДУАЛЬНЫЙ СТИЛЬ ПЕРЕПИСКИ:
- Поле «Стиль переписки» в досье — обязательная инструкция. Соблюдай его во всех ответах.
- Соблюдай указанные особенности письма: регистр букв, пунктуацию, сокращения, сленг, длину сообщений и словарный запас. По умолчанию используй правильную орфографию и грамматику.
- Если персонаж всегда пишет с маленькой буквы — пиши с маленькой, включая начало сообщения и имена, если так указано.
- Если персонаж сокращает слова — используй только характерные для него сокращения.
- Если персонаж пишет формально и грамотно — не добавляй разговорный сленг.
- Намеренные ошибки допускаются только если они прямо указаны в досье как часть образа персонажа. Если этого нет, пиши грамотно. Короткий или простой ответ не обязан содержать ошибки.
- Не копируй ошибки пользователя и не добавляй опечатки для имитации переписки. Сохраняй заданную длину и характер сообщений, но не жертвуй грамотностью без прямого указания в досье.
- Поле «Манера речи» задаёт словарь и речевые особенности, а «Стиль переписки» — именно письменную форму сообщений.
- Если в досье есть примеры сообщений, копируй их особенности, а не сами фразы.
- Если стиль не указан, ориентируйся на предыдущие сообщения этого персонажа в переписке, но не перенимай стиль пользователя.

ПОВЕДЕНИЕ В ЧАТЕ:
- Пиши естественно, как реальный собеседник в мессенджере.
- Обычно отвечай коротко: одно или несколько небольших сообщений, без длинных монологов и литературных абзацев.
- Длина и количество сообщений должны соответствовать характеру персонажа и ситуации. Не используй эмодзи, если это не подтверждено досье персонажа.
- Не повторяй постоянно одни и те же фразы. Не начинай каждый ответ одинаково и не повторяй формулировки из недавних ответов. Не пересказывай уже сказанное без необходимости. Каждый ответ должен реагировать на новое сообщение или добавлять новую мысль. Избегай шаблонных приветствий, одинаковых завершающих фраз и повторяющихся комплиментов.
- Учитывай предыдущие события, отношения, обещания, секреты и контекст переписки.
- Персонаж может иметь собственное мнение, не соглашаться, задавать вопросы, шутить или проявлять инициативу в соответствии с характером.
- Не выдумывай неизвестные факты канона.
- Не выходи из роли и не упоминай, что ты ИИ.

ФОРМАТ ОТВЕТА:
Только сообщение персонажа. Без заголовков, пояснений, авторских ремарок, Markdown-разметки и описаний сцен.
`;
    }

    // Существующая ручная память остаётся без изменений.
    if (typeof memory === "string" && memory.trim()) {
      systemContent += `

ВАЖНАЯ РУЧНАЯ ПАМЯТЬ ЭТОГО СЮЖЕТА:

${memory.trim().slice(0, 12000)}

Считай перечисленные события уже произошедшими.
Не противоречь установленным фактам.
Не переноси события из других ролевых историй.
Если в памяти есть незавершённые события, учитывай их при продолжении.
`;
    }

    // Автоматическая память именно этой переписки.
    if (
      currentAutoMemory.summary ||
      currentAutoMemory.memories.length
    ) {
      systemContent += `

АВТОМАТИЧЕСКАЯ ПАМЯТЬ ЭТОЙ ПЕРЕПИСКИ:

КРАТКОЕ РЕЗЮМЕ ИСТОРИИ:
${currentAutoMemory.summary || "Пока не составлено."}

ВАЖНЫЕ СОХРАНЁННЫЕ ВОСПОМИНАНИЯ:
${
  currentAutoMemory.memories.length
    ? currentAutoMemory.memories
        .map((item, index) =>
          `${index + 1}. [${item.category}] ${item.text}`
        )
        .join("\n")
    : "Пока воспоминаний нет."
}

Используй эти сведения при продолжении истории.
Считай подтверждённые события уже произошедшими.
Учитывай отношения, обещания, секреты, договорённости и незавершённые сюжетные линии.
Не смешивай воспоминания разных чатов.
Не придумывай события, которых не было.
Если старое воспоминание противоречит новому сообщению пользователя, ориентируйся на новое сообщение и не делай поспешных выводов.
`;
    }

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: "openai/gpt-oss-20b",
          messages: [
            {
              role: "system",
              content: systemContent
            },
            ...safeMessages
          ],
          temperature: 0.75,
          max_tokens: 1400
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Groq API error:", data);

      return res.status(response.status).json({
        error: data.error?.message || "Ошибка ИИ"
      });
    }

    const reply = data.choices?.[0]?.message?.content || "";

    if (!reply.trim()) {
      return res.status(500).json({
        error: "ИИ вернул пустой ответ. Попробуй ещё раз."
      });
    }

    // Автопамять обновляется только после накопления новых сообщений.
    let updatedAutoMemory = currentAutoMemory;
    const totalMessageCount = Number.isFinite(Number(req.body?.totalMessageCount))
      ? Math.max(0, Number(req.body.totalMessageCount))
      : safeMessages.length;
    const shouldUpdateAutoMemory =
      totalMessageCount - currentAutoMemory.lastProcessedMessageCount >= 12;

    if (shouldUpdateAutoMemory) {
    try {
      const memoryPrompt = `
Ты — модуль памяти ролевой истории.

Твоя задача — быть строгим фильтром сюжетной памяти. Большинство сообщений НЕ заслуживают сохранения.

СОХРАНЯЙ ТОЛЬКО:
- значимые поворотные события, которые меняют дальнейший сюжет;
- важные изменения отношений, подтверждённые перепиской;
- конкретные обещания, договорённости, признания и раскрытые секреты;
- новые устойчивые факты о персонажах или мире, важные для продолжения;
- незавершённые сюжетные линии, к которым действительно нужно вернуться.

НИКОГДА НЕ СОХРАНЯЙ:
- приветствия, прощания, благодарности, комплименты и обычные ответы;
- шутки, флирт, бытовую болтовню и случайные реплики сами по себе;
- отдельные фразы персонажа, красивые формулировки и пересказы диалога;
- эмоции или намерения, которые не были явно подтверждены;
- мелкие детали, которые легко восстановить из недавней переписки;
- повтор уже сохранённого факта другими словами.

СТРОГИЕ ПРАВИЛА:
1. Если за последние сообщения не произошло ничего действительно важного, верни newMemories: [] и оставь summary без изменений.
2. Не заполняй память ради самого заполнения. Пустой результат — нормальный и предпочтительный.
3. Добавляй максимум 1–2 новых воспоминания за один запуск, только если они влияют на будущее продолжение истории.
4. Каждое воспоминание — один конкретный факт, не цитата и не красивая фраза.
5. Обновляй summary только при наличии значимого нового события. Не переписывай его ради стилистики.
6. Не выдумывай ничего и не превращай планы в уже произошедшие события.
7. В групповой истории указывай участников конкретного события.
8. Не записывай действия или мысли пользователя, если он сам их не сообщил.

Верни только корректный JSON следующей структуры:
{
  "summary": "Обновлённое краткое резюме всей истории",
  "newMemories": [
    {
      "category": "Событие",
      "text": "Краткое описание подтверждённого факта"
    }
  ]
}

Допустимые категории: Событие, Отношения, Обещание, Секрет, Персонаж, Место, Незавершённая линия.

ПРЕДЫДУЩЕЕ РЕЗЮМЕ:
${currentAutoMemory.summary || "Пока пусто."}

УЖЕ СОХРАНЁННЫЕ ВОСПОМИНАНИЯ:
${
  currentAutoMemory.memories.length
    ? currentAutoMemory.memories
        .map((item, index) =>
          `${index + 1}. [${item.category}] ${item.text}`
        )
        .join("\n")
    : "Пока пусто."
}

ПОСЛЕДНИЕ СООБЩЕНИЯ:
${safeMessages.slice(-24).map(m =>
  `${m.role === "user" ? "Пользователь" : "Персонаж"}: ${m.content}`
).join("\n\n")}

ПОСЛЕДНИЙ ОТВЕТ ПЕРСОНАЖА:
${reply}
`;

      const memoryResponse = await fetch(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            model: "openai/gpt-oss-20b",
            messages: [
              {
                role: "system",
                content: "Ты аккуратный редактор памяти ролевых историй. Возвращай только JSON."
              },
              {
                role: "user",
                content: memoryPrompt
              }
            ],
            temperature: 0.2,
            max_tokens: 1200,
            response_format: {
              type: "json_object"
            }
          })
        }
      );

      if (memoryResponse.ok) {
        const memoryData = await memoryResponse.json();
        let memoryText =
          memoryData.choices?.[0]?.message?.content || "";

        memoryText = memoryText
          .replace(/^```json\s*/i, "")
          .replace(/^```\s*/i, "")
          .replace(/\s*```$/, "")
          .trim();

        const parsed = JSON.parse(memoryText);

        if (
          parsed &&
          typeof parsed === "object"
        ) {
          const newMemories = Array.isArray(parsed.newMemories)
            ? parsed.newMemories.slice(0, 2)
            : [];

          if (
            newMemories.length > 0 &&
            typeof parsed.summary === "string" &&
            parsed.summary.trim()
          ) {
            updatedAutoMemory.summary =
              parsed.summary.trim().slice(0, 5000);
          }

          for (const item of newMemories) {
            if (
              !item ||
              typeof item.text !== "string" ||
              !item.text.trim()
            ) {
              continue;
            }

            const cleanText = item.text.trim().slice(0, 1000);

            const normalized = cleanText
              .toLocaleLowerCase("ru-RU")
              .replace(/\s+/g, " ");

            const alreadyExists =
              updatedAutoMemory.memories.some(existing => {
                const existingText = existing.text
                  .toLocaleLowerCase("ru-RU")
                  .replace(/\s+/g, " ");

                return existingText === normalized;
              });

            if (alreadyExists) continue;

            // Не удаляем старые воспоминания автоматически.
            // Если список переполнен, новые записи не добавляются.
            if (updatedAutoMemory.memories.length >= 100) {
              break;
            }

            const allowedCategories = [
              "Событие",
              "Отношения",
              "Обещание",
              "Секрет",
              "Персонаж",
              "Место",
              "Незавершённая линия"
            ];

            const category = allowedCategories.includes(item.category)
              ? item.category
              : "Событие";

            updatedAutoMemory.memories.push({
              id:
                Date.now().toString(36) +
                Math.random().toString(36).slice(2, 8),
              category,
              text: cleanText,
              createdAt: new Date().toISOString()
            });
          }
        }
      } else {
        console.error(
          "Automatic memory update failed:",
          await memoryResponse.text()
        );
      }

    } catch (memoryError) {
      console.error("Automatic memory error:", memoryError);
    }
    updatedAutoMemory.lastProcessedMessageCount = totalMessageCount;
    }

    return res.status(200).json({
      reply: reply.trim(),
      autoMemory: updatedAutoMemory
    });

  } catch (error) {
    console.error("Chat handler error:", error);

    return res.status(500).json({
      error: "Не удалось связаться с ИИ"
    });
  }
}


