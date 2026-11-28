/* ==========================================================================
   Астральный оракул — логика приложения
   ========================================================================== */

(function () {
  "use strict";

  const DECK = window.TAROT.deck;
  const DECK_BY_ID = new Map(DECK.map((card) => [card.id, card]));
  const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const STORAGE_KEY = "astra-oracle-history-v1";
  const ZODIAC_KEY = "astra-oracle-zodiac-v1";
  const MAX_HISTORY = 30;

  const $ = (selector, root) => (root || document).querySelector(selector);
  const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));

  /* ---------- данные раскладов ---------- */

  const SPREADS = {
    one: {
      label: "Одна карта",
      short: "быстрый ответ",
      positions: [
        { key: "answer", label: "Ответ", hint: "главная энергия", prompt: "Это главная энергия вашего вопроса." }
      ]
    },
    three: {
      label: "Три карты",
      short: "прошлое · настоящее · будущее",
      positions: [
        { key: "past", label: "Прошлое", hint: "что привело сюда", prompt: "Это то, что привело вас в текущую точку." },
        { key: "present", label: "Настоящее", hint: "что происходит сейчас", prompt: "Так ситуация выглядит сейчас." },
        { key: "future", label: "Будущее", hint: "куда ведёт вектор", prompt: "Так может развернуться ближайшее будущее, если ничего не менять." }
      ]
    },
    five: {
      label: "Пять карт",
      short: "ситуация · совет · итог",
      positions: [
        { key: "situation", label: "Ситуация", hint: "что происходит", prompt: "Так ситуация выглядит сейчас." },
        { key: "obstacle", label: "Препятствие", hint: "что мешает", prompt: "Это то, что мешает движению." },
        { key: "hidden", label: "Скрытое", hint: "что не видно", prompt: "Это пока скрыто от вас или не осознано до конца." },
        { key: "advice", label: "Совет", hint: "куда направить силы", prompt: "Сюда стоит направить усилие." },
        { key: "outcome", label: "Итог", hint: "к чему ведёт", prompt: "К этому ведёт текущий вектор." }
      ]
    }
  };

  const FOCUS_META = {
    love: {
      name: "Любовь",
      line: "карты смотрят не на формальный статус, а на живость чувства и взаимность.",
      outcomes: {
        good: "в сердечных делах расклад поддерживает движение навстречу.",
        mixed: "в чувствах есть и тепло, и неясность — не додумывайте за другого.",
        bad: "сейчас важнее не спасать связь любой ценой, а вернуть себе опору."
      }
    },
    career: {
      name: "Работа",
      line: "важны не только амбиции, но и цена, которую вы платите за них каждый день.",
      outcomes: {
        good: "в работе усилия могут дать результат, а решение — оказаться верным.",
        mixed: "в делах есть перспектива, но условия пока не до конца ясны.",
        bad: "не принимайте резких карьерных решений на эмоциях — сначала факты."
      }
    },
    money: {
      name: "Деньги",
      line: "речь о безопасности и реальных цифрах, а не о надежде на чудо.",
      outcomes: {
        good: "финансовый шаг выглядит своевременным, если вы опираетесь на цифры.",
        mixed: "деньги любят ясность: в расчётах пока есть белые пятна.",
        bad: "сейчас лучше сохранить ресурс и перепроверить обязательства."
      }
    },
    health: {
      name: "Здоровье",
      line: "это не диагноз, а приглашение услышать тело и не игнорировать сигналы.",
      outcomes: {
        good: "у тела есть ресурс на восстановление — поддержите его.",
        mixed: "сигналы тела стоит услышать, но паниковать рано.",
        bad: "это не диагноз, но повод внимательнее отнестись к себе и специалисту."
      }
    },
    decision: {
      name: "Решение",
      line: "у любого выбора есть цена, и её лучше назвать заранее.",
      outcomes: {
        good: "решение можно принимать: оно ведёт вперёд.",
        mixed: "выбор пока не созрел — соберите недостающие факты.",
        bad: "лучше взять паузу: цена поспешного решения выше, чем кажется."
      }
    },
    self: {
      name: "Я и рост",
      line: "вопрос не про внешние обстоятельства, а про вашу внутреннюю опору.",
      outcomes: {
        good: "вы на верном пути к себе, даже если он небыстрый.",
        mixed: "внутренний ответ есть, но ему мешает шум чужих ожиданий.",
        bad: "сначала верните себе опору, большие шаги подождут."
      }
    },
    general: {
      name: "Общий вопрос",
      line: "карты отвечают на то, что вы действительно имели в виду, а не только на слова.",
      outcomes: {
        good: "ситуация движется в вашу пользу.",
        mixed: "ответ не однозначен: часть условий ещё не проявлена.",
        bad: "сейчас не время форсировать события."
      }
    }
  };

  const ZODIAC = {
    aries: { name: "Овен", glyph: "♈", element: "Огонь", modality: "кардинальный", line: "действуйте первым, но не сжигайте мосты." },
    taurus: { name: "Телец", glyph: "♉", element: "Земля", modality: "фиксированный", line: "вам важна устойчивость, и это сила — если не превращается в упрямство." },
    gemini: { name: "Близнецы", glyph: "♊", element: "Воздух", modality: "мутабельный", line: "вам нужны слова и варианты, но выбор требует остановки." },
    cancer: { name: "Рак", glyph: "♋", element: "Вода", modality: "кардинальный", line: "доверяйте чувствам, но не позволяйте им решать за вас." },
    leo: { name: "Лев", glyph: "♌", element: "Огонь", modality: "фиксированный", line: "вам важно быть увиденным; не путайте любовь с аплодисментами." },
    virgo: { name: "Дева", glyph: "♍", element: "Земля", modality: "мутабельный", line: "детали помогают, но не требуйте от себя безупречности." },
    libra: { name: "Весы", glyph: "♎", element: "Воздух", modality: "кардинальный", line: "вы ищете баланс; иногда честный выбор важнее чужого комфорта." },
    scorpio: { name: "Скорпион", glyph: "♏", element: "Вода", modality: "фиксированный", line: "глубина — ваша сила; не превращайте тайну в стену." },
    sagittarius: { name: "Стрелец", glyph: "♐", element: "Огонь", modality: "мутабельный", line: "вам нужен горизонт; не убегайте от близости под видом свободы." },
    capricorn: { name: "Козерог", glyph: "♑", element: "Земля", modality: "кардинальный", line: "вы умеете строить; не забывайте, что отдых — часть конструкции." },
    aquarius: { name: "Водолей", glyph: "♒", element: "Воздух", modality: "фиксированный", line: "вам важна свобода мысли; не отстраняйтесь от тех, кто рядом." },
    pisces: { name: "Рыбы", glyph: "♓", element: "Вода", modality: "мутабельный", line: "интуиция сильна; возвращайте себя из фантазий в реальность." }
  };

  const PLANETS = [
    { name: "Солнце", glyph: "☉", note: "ясность и видимость" },
    { name: "Луна", glyph: "☾", note: "чувства и память" },
    { name: "Марс", glyph: "♂", note: "воля и действие" },
    { name: "Меркурий", glyph: "☿", note: "слова и договорённости" },
    { name: "Юпитер", glyph: "♃", note: "рост и возможности" },
    { name: "Венера", glyph: "♀", note: "симпатии и ценности" },
    { name: "Сатурн", glyph: "♄", note: "границы и ответственность" }
  ];

  const PLANET_LINES = [
    "день ясности и видимости — хорошее время говорить прямо.",
    "день чувств и памяти — решения лучше принимать после паузы.",
    "день воли и конфликтов — энергию стоит направлять в дело, а не в спор.",
    "день слов и договорённостей — важно точно формулировать.",
    "день роста и возможностей — стоит смотреть шире.",
    "день симпатий и ценностей — полезно выбирать то, что радует.",
    "день границ и ответственности — хорошо завершать и структурировать."
  ];

  const MOON_PHASES = [
    { name: "Новолуние", emoji: "🌑", line: "Время намерения и тишины, а не громких действий." },
    { name: "Растущий серп", emoji: "🌒", line: "Силы возвращаются; начинайте с малого." },
    { name: "Первая четверть", emoji: "🌓", line: "Пора принять решение и сделать рывок." },
    { name: "Растущая Луна", emoji: "🌔", line: "Самое время доводить начатое до формы." },
    { name: "Полнолуние", emoji: "🌕", line: "Эмоции на пике; важное становится видимым." },
    { name: "Убывающая Луна", emoji: "🌖", line: "Время благодарности и постепенного отпускания." },
    { name: "Последняя четверть", emoji: "🌗", line: "Ревизия: что пора завершить?" },
    { name: "Убывающий серп", emoji: "🌘", line: "Отдых и подготовка к новому циклу." }
  ];

  const ELEMENT_LINES = {
    "Огонь": "Больше действия, инициативы и скорости, чем терпения.",
    "Вода": "Больше чувств и интуиции, чем сухих расчётов.",
    "Воздух": "Больше мыслей, слов и необходимости всё прояснить.",
    "Земля": "Больше практики, тела и конкретных шагов.",
    "Эфир": "Много архетипического и судьбоносного — не всё решается логикой."
  };

  const FOCUS_RULES = {
    health: ["здоров", "самочувств", "болезн", "врач", "сон", "тело", "энерг", "устал", "тревог", "боль", "лечен", "иммун"],
    money: ["деньг", "доход", "зарплат", "долг", "кредит", "купить", "финанс", "бюджет", "накоп", "инвест", "цен", "плат", "аренд"],
    career: ["работ", "карьер", "проект", "начальн", "увол", "бизнес", "коллег", "офис", "должност", "собесед", "резюме", "компан", "стартап", "учёб", "учеб"],
    love: ["любов", "отношен", "чувств", "парн", "девушк", "муж", "жен", "брак", "развод", "расставан", "верн", "свидан", "роман", "симпат", "сердц", "влюб"],
    decision: ["стоит ли", "выбрать", "решен", "соглашат", "отказ", "переезд", "менять", "уйти", "остаться", "начинать", "подписат"],
    self: ["себя", "сам", "рост", "смысл", "предназнач", "страх", "блок", "застой", "меня", "моё", "мой", "моя", "внутри"]
  };

  /* ---------- состояние ---------- */

  const state = {
    focus: "auto",
    spread: "one",
    currentReading: null,
    revealTimers: [],
    drawToken: 0,
    history: loadHistory(),
    toastTimer: 0
  };

  /* ---------- DOM ---------- */

  const dom = {
    form: $("#questionForm"),
    question: $("#question"),
    questionWrap: $(".question-wrap"),
    questionError: $("#questionError"),
    charCount: $("#charCount"),
    focusChips: $("#focusChips"),
    spreadOptions: $("#spreadOptions"),
    zodiac: $("#zodiac"),
    drawBtn: $("#drawBtn"),
    drawLabel: $(".btn-label", $("#drawBtn")),
    quickPrompts: $("#quickPrompts"),
    readingSection: $("#readingSection"),
    readingKicker: $("#readingKicker"),
    readingQuestion: $("#readingQuestion"),
    skyBar: $("#skyBar"),
    cardsRow: $("#cardsRow"),
    tableHint: $("#tableHint"),
    verdict: $("#verdict"),
    verdictEyebrow: $("#verdictEyebrow"),
    verdictLabel: $("#verdictLabel"),
    verdictLine: $("#verdictLine"),
    meterFill: $("#meterFill"),
    meterCaption: $("#meterCaption"),
    interpretation: $("#interpretation"),
    againBtn: $("#againBtn"),
    copyBtn: $("#copyBtn"),
    newQuestionBtn: $("#newQuestionBtn"),
    historyBtn: $("#historyBtn"),
    historyDialog: $("#historyDialog"),
    historyList: $("#historyList"),
    clearHistoryBtn: $("#clearHistoryBtn"),
    aboutBtn: $("#aboutBtn"),
    aboutDialog: $("#aboutDialog"),
    toast: $("#toast")
  };

  /* ---------- утилиты ---------- */

  function secureInt(max) {
    if (!Number.isInteger(max) || max <= 0) return 0;
    try {
      if (window.crypto && window.crypto.getRandomValues) {
        const limit = Math.floor(0x100000000 / max) * max;
        const bucket = new Uint32Array(1);
        let value;
        do {
          window.crypto.getRandomValues(bucket);
          value = bucket[0];
        } while (value >= limit);
        return value % max;
      }
    } catch (error) {
      /* переходим к запасному варианту */
    }
    return Math.floor(Math.random() * max);
  }

  function shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = secureInt(i + 1);
      const temp = copy[i];
      copy[i] = copy[j];
      copy[j] = temp;
    }
    return copy;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char]));
  }

  function capitalize(text) {
    return text ? text.charAt(0).toUpperCase() + text.slice(1) : text;
  }

  function lowerFirst(text) {
    return text ? text.charAt(0).toLowerCase() + text.slice(1) : text;
  }

  function firstSentence(text) {
    const match = String(text).match(/^.*?[.!?](?:\s|$)/);
    return (match ? match[0] : text).trim();
  }

  function plural(number, one, few, many) {
    const n10 = number % 10;
    const n100 = number % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return few;
    return many;
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function loadHistory() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((item) => item && item.question) : [];
    } catch (error) {
      return [];
    }
  }

  function persistHistory() {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state.history));
    } catch (error) {
      /* приватный режим или переполнение — не мешаем гаданию */
    }
  }

  function showToast(message) {
    window.clearTimeout(state.toastTimer);
    dom.toast.textContent = message;
    dom.toast.classList.add("is-visible");
    state.toastTimer = window.setTimeout(() => {
      dom.toast.classList.remove("is-visible");
    }, 2800);
  }

  /* ---------- астрология ---------- */

  function getMoonPhase(date) {
    const synodic = 29.530588853;
    const reference = Date.UTC(2000, 0, 6, 18, 14);
    const days = (date.getTime() - reference) / 86400000;
    const age = ((days % synodic) + synodic) % synodic;
    const index = Math.floor((age / synodic) * 8 + 0.5) % 8;
    const illumination = Math.round(((1 - Math.cos((2 * Math.PI * age) / synodic)) / 2) * 100);
    return {
      index,
      name: MOON_PHASES[index].name,
      emoji: MOON_PHASES[index].emoji,
      line: MOON_PHASES[index].line,
      illumination,
      age: Math.round(age * 10) / 10
    };
  }

  function getPlanet(date) {
    const index = date.getDay();
    return {
      index,
      name: PLANETS[index].name,
      glyph: PLANETS[index].glyph,
      note: PLANETS[index].note,
      line: PLANET_LINES[index]
    };
  }

  function getSky(zodiacKey, date) {
    return {
      date,
      phase: getMoonPhase(date),
      planet: getPlanet(date),
      zodiac: zodiacKey && ZODIAC[zodiacKey] ? { key: zodiacKey, ...ZODIAC[zodiacKey] } : null
    };
  }

  /* ---------- анализ вопроса ---------- */

  function detectFocus(question) {
    const normalized = question.toLowerCase().replace(/ё/g, "е");
    let best = { key: "general", score: 0 };
    Object.keys(FOCUS_RULES).forEach((key) => {
      let score = 0;
      FOCUS_RULES[key].forEach((fragment) => {
        if (normalized.includes(fragment)) score += fragment.length > 5 ? 2 : 1;
      });
      if (score > best.score) best = { key, score };
    });
    return best.key;
  }

  function resolveFocus(question, selected) {
    return selected === "auto" ? detectFocus(question) : selected;
  }

  function isYesNoQuestion(question) {
    const normalized = ` ${question.toLowerCase().replace(/ё/g, "е")} `;
    if (/(^|[\s,;:!?])(стоит|будет|может|вернется|вернусь|есть|нужно|должен|должна|смогу|получится|выйдет|правда|хочу|будут|будешь)\s+ли([\s,.;:!?]|$)/.test(normalized)) {
      return true;
    }
    return /(^|[\s,;:!?])ли([\s,.;:!?]|$)/.test(normalized);
  }

  /* ---------- вытягивание карт ---------- */

  function drawCards(count) {
    const shuffled = shuffle(DECK);
    const picked = shuffled.slice(0, count);
    return picked.map((card) => ({
      card,
      reversed: secureInt(100) < 36
    }));
  }

  function elementStats(cards) {
    const counts = { "Огонь": 0, "Вода": 0, "Воздух": 0, "Земля": 0, "Эфир": 0 };
    cards.forEach((item) => {
      const element = item.card.element;
      counts[element] = (counts[element] || 0) + 1;
    });
    const sorted = Object.keys(counts)
      .map((key) => ({ key, count: counts[key] }))
      .sort((a, b) => b.count - a.count);
    const present = sorted.filter((item) => item.count > 0);
    return {
      counts,
      top: sorted[0].key,
      topCount: sorted[0].count,
      summary: present.map((item) => `${item.key} ${item.count}`).join(" · ")
    };
  }

  function makeVerdict(score, count, focusKey, yesNo) {
    const average = score / Math.max(1, count);
    const focus = FOCUS_META[focusKey] || FOCUS_META.general;
    let label;
    let tone;
    let suffix;

    if (average >= 1.2) {
      label = yesNo ? (count === 1 ? "Да" : "Благоприятно") : "Ясный вектор";
      tone = "good";
      suffix = "Можно опираться на это при выборе.";
    } else if (average >= 0.35) {
      label = yesNo ? (count === 1 ? "Скорее да" : "Скорее благоприятно") : "Движение есть";
      tone = "good";
      suffix = "Главное — не торопить события.";
    } else if (average > -0.35) {
      label = yesNo ? (count === 1 ? "Не сейчас" : "Смешанно") : "Нужна ясность";
      tone = "mixed";
      suffix = "Соберите больше ясности, прежде чем решать.";
    } else if (average > -1.2) {
      label = yesNo ? (count === 1 ? "Скорее нет" : "Требует паузы") : "Есть напряжение";
      tone = "bad";
      suffix = "Спешка здесь дороже паузы.";
    } else {
      label = yesNo ? (count === 1 ? "Нет" : "Неблагоприятно") : "Сначала пауза";
      tone = "bad";
      suffix = "Сейчас важнее сохранить себя, чем продавить результат.";
    }

    return {
      label,
      tone,
      yesNo,
      line: `${capitalize(focus.outcomes[tone])} ${suffix}`,
      score,
      average,
      percent: clamp(Math.round(50 + (average / 2) * 45), 5, 95)
    };
  }

  /* ---------- сборка расклада ---------- */

  function buildReading({ question, spreadKey, focusKey, zodiacKey, cards, date }) {
    const spread = SPREADS[spreadKey] || SPREADS.one;
    const sky = getSky(zodiacKey, date || new Date());
    const focus = FOCUS_META[focusKey] || FOCUS_META.general;

    const sections = cards.map((item, index) => {
      const card = item.card;
      const reversed = item.reversed;
      const position = spread.positions[index] || spread.positions[spread.positions.length - 1];
      return {
        card,
        reversed,
        position,
        meaning: reversed ? card.rev : card.up,
        keywords: reversed ? card.kr : card.ku,
        advice: card.advice,
        text: `${reversed ? card.rev : card.up} ${position.prompt}`
      };
    });

    let score = 0;
    cards.forEach((item) => {
      score += item.card.polarity * (item.reversed ? -0.85 : 1);
    });

    const verdict = makeVerdict(score, cards.length, focusKey, isYesNoQuestion(question));
    const stats = elementStats(cards);
    const narrative = buildNarrative({ question, spreadKey, focusKey, sections, sky, verdict, stats, cards });

    const adviceSection = sections.find((section) => section.position.key === "advice") ||
      sections[sections.length - 1] || sections[0];

    return {
      question,
      spreadKey,
      focusKey,
      zodiacKey: zodiacKey || "",
      cards,
      sections,
      sky,
      verdict,
      stats,
      narrative,
      advice: adviceSection ? adviceSection.advice : "",
      date: date || new Date(),
      createdAt: new Date().toISOString()
    };
  }

  function buildNarrative({ sections, sky, focusKey, verdict, stats, cards }) {
    const first = sections[0];
    const focus = FOCUS_META[focusKey];
    const dateLabel = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long" }).format(sky.date);

    const lead = `${firstSentence(first.meaning)} С этой ноты начинается ответ на ваш вопрос.`;

    let skyText = `На момент расклада — ${dateLabel}. Луна в фазе «${sky.phase.name.toLowerCase()}», освещена на ${sky.phase.illumination}%. ${sky.phase.line} Днём управляет ${sky.planet.name}: ${sky.planet.line}`;
    if (sky.zodiac) {
      skyText += ` Ваш знак — ${sky.zodiac.name}: ${sky.zodiac.line}`;
    }

    const majorCount = cards.filter((item) => item.card.arcana === "major").length;
    const reversedCount = cards.filter((item) => item.reversed).length;
    let majorSentence;
    if (majorCount === 0) {
      majorSentence = "Старших арканов нет — расклад говорит о повседневных силах и конкретных обстоятельствах.";
    } else if (majorCount === 1) {
      majorSentence = "Один старший аркан добавляет истории веса.";
    } else {
      majorSentence = `Старших арканов ${majorCount} — ставки выше, чем кажется на первый взгляд.`;
    }

    let reversedSentence = "";
    if (reversedCount > cards.length / 2) {
      reversedSentence = "Перевёрнутых карт больше половины: часть ответа упирается в то, что вы пока не готовы признать.";
    } else if (reversedCount === 0 && cards.length > 1) {
      reversedSentence = "Все карты легли прямо: сопротивление меньше, чем вы думаете.";
    } else if (reversedCount === 1 && cards.length > 1) {
      reversedSentence = "Одна перевёрнутая карта показывает внутреннее сопротивление.";
    }

    const elementText = `Сильнее всего звучит стихия «${stats.top}» — ${lowerFirst(ELEMENT_LINES[stats.top])} ${majorSentence}${reversedSentence ? " " + reversedSentence : ""}`;

    const motif = sections.reduce((best, current) => (
      Math.abs(current.card.polarity) > Math.abs(best.card.polarity) ? current : best
    ), sections[0]);

    const focusText = `В сфере «${focus.name}» ${focus.line} Главный мотив расклада — «${motif.card.name}»: ${lowerFirst(firstSentence(motif.meaning))}`;

    return {
      lead,
      paragraphs: [skyText, elementText, focusText],
      advice: `Карты советуют: ${lowerFirst(verdict.line)}`
    };
  }

  /* ---------- отрисовка ---------- */

  function renderSkyBar(reading) {
    const items = [
      {
        glyph: reading.sky.phase.emoji,
        emoji: true,
        label: "Луна",
        strong: reading.sky.phase.name,
        note: `${reading.sky.phase.illumination}% освещена`
      },
      {
        glyph: reading.sky.planet.glyph,
        label: "Планета дня",
        strong: reading.sky.planet.name,
        note: reading.sky.planet.note
      }
    ];

    if (reading.sky.zodiac) {
      items.push({
        glyph: reading.sky.zodiac.glyph,
        label: "Ваш знак",
        strong: reading.sky.zodiac.name,
        note: `${reading.sky.zodiac.element} · ${reading.sky.zodiac.modality}`
      });
    }

    items.push({
      glyph: "✦",
      label: "Стихии",
      strong: reading.stats.summary,
      note: `${reading.stats.top} сильнее`
    });

    dom.skyBar.innerHTML = items.map((item) => `
      <div class="sky-item">
        <span class="sky-glyph" aria-hidden="true">${item.glyph}${item.emoji ? "" : "\uFE0E"}</span>
        <div>
          <small>${escapeHtml(item.label)}</small>
          <strong>${escapeHtml(item.strong)}</strong>
          <em>${escapeHtml(item.note)}</em>
        </div>
      </div>
    `).join("");
  }

  function cardArtMarkup(card) {
    const textGlyph = `${escapeHtml(card.glyph)}\uFE0E`;
    if (card.arcana === "major") {
      return `<span class="card-glyph card-glyph--major">${textGlyph}</span>`;
    }
    if (card.rank && card.rank <= 10) {
      const pips = Array.from({ length: card.rank }, () => (
        `<span class="pip">${textGlyph}</span>`
      )).join("");
      return `<div class="card-pips card-pips--r${card.rank}" aria-hidden="true">${pips}</div>`;
    }
    const courtMarks = { 11: "♙", 12: "♘", 13: "♕", 14: "♔" };
    return `<span class="card-glyph card-glyph--court">${textGlyph}</span><span class="court-mark" aria-hidden="true">${courtMarks[card.rank] || ""}</span>`;
  }

  function cardMarkup(section, index) {
    const card = section.card;
    const reversed = section.reversed;
    const orientation = reversed ? "перевёрнутая" : "прямая";

    return `
      <div class="tarot-slot" style="--i:${index}">
        <div class="tarot-card" role="button" tabindex="0"
             aria-label="${escapeHtml(card.name)}, ${orientation}. Нажмите, чтобы перевернуть карту."
             aria-pressed="false" data-index="${index}">
          <div class="card-inner">
            <div class="card-face card-back" aria-hidden="true">
              <span class="back-star back-star--tl">✦</span>
              <span class="back-star back-star--tr">✦</span>
              <span class="back-star back-star--bl">✦</span>
              <span class="back-star back-star--br">✦</span>
            </div>
            <div class="card-face card-front">
              <span class="card-num">${escapeHtml(card.num)}</span>
              <div class="card-art">${cardArtMarkup(card)}</div>
              <span class="card-name">${escapeHtml(card.name)}</span>
              <span class="card-orientation ${reversed ? "is-reversed" : ""}">${orientation}</span>
            </div>
          </div>
        </div>
        <p class="position-label">${escapeHtml(section.position.label)}<span>${escapeHtml(section.position.hint)}</span></p>
      </div>
    `;
  }

  function flipCard(element) {
    if (!element || element.classList.contains("is-flipped")) return;
    element.classList.add("is-flipped");
    element.setAttribute("aria-pressed", "true");
    element.setAttribute("aria-label", "Карта открыта. " + element.getAttribute("aria-label").replace("Нажмите, чтобы перевернуть карту.", ""));
  }

  function clearRevealTimers() {
    state.revealTimers.forEach((timer) => window.clearTimeout(timer));
    state.revealTimers = [];
  }

  function renderReading(reading, options) {
    const settings = Object.assign({ animate: true, save: true }, options || {});
    clearRevealTimers();
    state.currentReading = reading;

    dom.readingSection.hidden = false;
    dom.readingKicker.textContent = `Расклад готов · ${SPREADS[reading.spreadKey].label}`;
    dom.readingQuestion.textContent = reading.question;
    renderSkyBar(reading);

    dom.cardsRow.classList.toggle("is-single", reading.cards.length === 1);
    dom.cardsRow.innerHTML = reading.sections.map(cardMarkup).join("");
    dom.tableHint.classList.remove("is-hidden");
    dom.verdict.hidden = true;
    dom.interpretation.innerHTML = "";
    dom.meterFill.style.width = "50%";

    const cards = $$(".tarot-card", dom.cardsRow);
    cards.forEach((element) => {
      const open = () => flipCard(element);
      element.addEventListener("click", open);
      element.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open();
        }
      });
    });

    if (settings.save) {
      saveReading(reading);
    }

    const scroll = () => {
      dom.readingSection.scrollIntoView({ behavior: REDUCED_MOTION ? "auto" : "smooth", block: "start" });
    };
    window.setTimeout(scroll, 80);

    if (!settings.animate || REDUCED_MOTION) {
      cards.forEach(flipCard);
      finishReading(reading);
      return;
    }

    const stagger = cards.length > 3 ? 560 : 680;
    cards.forEach((element, index) => {
      const timer = window.setTimeout(() => flipCard(element), 480 + index * stagger);
      state.revealTimers.push(timer);
    });

    const finishTimer = window.setTimeout(() => {
      finishReading(reading);
    }, 480 + Math.max(0, cards.length - 1) * stagger + 780);
    state.revealTimers.push(finishTimer);
  }

  function finishReading(reading) {
    if (state.currentReading !== reading) return;
    dom.tableHint.classList.add("is-hidden");

    dom.verdict.hidden = false;
    dom.verdictEyebrow.textContent = reading.verdict.yesNo ? "Короткий ответ" : "Суть расклада";
    dom.verdictLabel.textContent = reading.verdict.label;
    dom.verdictLabel.className = `verdict-label is-${reading.verdict.tone}`;
    dom.verdictLine.textContent = reading.verdict.line;
    dom.meterCaption.textContent = reading.verdict.label.toLowerCase();

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        dom.meterFill.style.width = `${reading.verdict.percent}%`;
      });
    });

    const narrative = reading.narrative;
    const sectionsHtml = reading.sections.map((section, index) => `
      <article class="card-reading">
        <header>
          <span class="position-badge">${String(index + 1).padStart(2, "0")} · ${escapeHtml(section.position.label)}</span>
          <h3>${escapeHtml(section.card.name)} <em>${section.reversed ? "перевёрнутая" : "прямая"}</em></h3>
        </header>
        <p>${escapeHtml(section.text)}</p>
        <div class="keyword-row">
          ${section.keywords.map((keyword) => `<span>${escapeHtml(keyword)}</span>`).join("")}
        </div>
      </article>
    `).join("");

    dom.interpretation.innerHTML = `
      <section class="message-block">
        <p class="block-eyebrow">Послание звёзд</p>
        <p class="message-lead">${escapeHtml(narrative.lead)}</p>
        ${narrative.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join("")}
      </section>
      <div class="card-readings">${sectionsHtml}</div>
      <aside class="advice-block">
        <p class="block-eyebrow">Совет карт</p>
        <p>${escapeHtml(reading.advice)}</p>
      </aside>
    `;
  }

  /* ---------- история ---------- */

  function saveReading(reading) {
    const entry = {
      id: `${Date.now()}-${secureInt(9999)}`,
      createdAt: reading.createdAt,
      question: reading.question,
      focusKey: reading.focusKey,
      spreadKey: reading.spreadKey,
      zodiacKey: reading.zodiacKey,
      cards: reading.cards.map((item) => ({ id: item.card.id, reversed: item.reversed })),
      verdict: { label: reading.verdict.label, tone: reading.verdict.tone }
    };
    state.history.unshift(entry);
    state.history = state.history.slice(0, MAX_HISTORY);
    persistHistory();
  }

  function renderHistory() {
    if (!state.history.length) {
      dom.historyList.innerHTML = '<p class="history-empty">Пока пусто. Сделайте первый расклад — он сохранится здесь автоматически.</p>';
      return;
    }

    dom.historyList.innerHTML = state.history.map((entry) => {
      const spread = SPREADS[entry.spreadKey] || SPREADS.one;
      const focus = FOCUS_META[entry.focusKey] || FOCUS_META.general;
      let dateLabel = "";
      try {
        dateLabel = new Intl.DateTimeFormat("ru-RU", {
          day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"
        }).format(new Date(entry.createdAt));
      } catch (error) {
        dateLabel = "";
      }
      return `
        <button class="history-item" type="button" data-history-id="${escapeHtml(entry.id)}">
          <span class="history-item-main">
            <span class="history-item-question">${escapeHtml(entry.question)}</span>
            <span class="history-item-meta">
              <span>${escapeHtml(dateLabel)}</span>
              <span>${escapeHtml(spread.label)}</span>
              <span>${escapeHtml(focus.name)}</span>
              <span class="history-verdict">${escapeHtml(entry.verdict ? entry.verdict.label : "")}</span>
            </span>
          </span>
          <span class="history-arrow" aria-hidden="true">→</span>
        </button>
      `;
    }).join("");
  }

  function openHistoryEntry(id) {
    const entry = state.history.find((item) => item.id === id);
    if (!entry) return;
    const cards = [];
    entry.cards.forEach((saved) => {
      const card = DECK_BY_ID.get(saved.id);
      if (card) cards.push({ card, reversed: Boolean(saved.reversed) });
    });
    if (!cards.length) {
      showToast("Не удалось восстановить расклад");
      return;
    }

    let date = new Date(entry.createdAt);
    if (Number.isNaN(date.getTime())) date = new Date();

    const reading = buildReading({
      question: entry.question,
      spreadKey: entry.spreadKey,
      focusKey: entry.focusKey,
      zodiacKey: entry.zodiacKey,
      cards,
      date
    });

    if (dom.historyDialog.open) dom.historyDialog.close();
    renderReading(reading, { animate: false, save: false });
  }

  /* ---------- запуск расклада ---------- */

  function showQuestionError(message) {
    dom.questionError.textContent = message;
    dom.questionError.hidden = false;
    dom.questionWrap.classList.add("is-invalid");
    window.setTimeout(() => dom.questionWrap.classList.remove("is-invalid"), 420);
    dom.question.focus();
  }

  function startDraw() {
    if (!dom.question) return;
    const question = dom.question.value.trim().replace(/\s+/g, " ");
    if (question.length < 3) {
      showQuestionError("Напишите вопрос — хотя бы пару слов.");
      return;
    }

    dom.questionError.hidden = true;
    dom.questionWrap.classList.remove("is-invalid");

    const selectedSpread = $('input[name="spread"]:checked', dom.form);
    const spreadKey = selectedSpread ? selectedSpread.value : "one";
    const focusKey = resolveFocus(question, state.focus);
    const zodiacKey = dom.zodiac.value || "";
    const count = (SPREADS[spreadKey] || SPREADS.one).positions.length;

    clearRevealTimers();
    const token = ++state.drawToken;
    dom.drawBtn.disabled = true;
    dom.drawBtn.classList.add("is-loading");
    dom.drawLabel.textContent = "Звёзды тасуют колоду…";

    const startedAt = new Date();
    window.setTimeout(() => {
      if (token !== state.drawToken) return;
      const cards = drawCards(count);
      const reading = buildReading({
        question,
        spreadKey,
        focusKey,
        zodiacKey,
        cards,
        date: startedAt
      });

      dom.drawBtn.disabled = false;
      dom.drawBtn.classList.remove("is-loading");
      dom.drawLabel.textContent = "Открыть карты";
      renderReading(reading, { animate: true, save: true });
    }, REDUCED_MOTION ? 120 : 1100);
  }

  /* ---------- копирование ---------- */

  function readingToText(reading) {
    const lines = [];
    lines.push("✦ Астральный оракул ✦");
    lines.push(`Вопрос: ${reading.question}`);
    lines.push(`Расклад: ${SPREADS[reading.spreadKey].label}`);
    lines.push(`Небо: ${reading.sky.phase.name}, ${reading.sky.phase.illumination}% · планета дня — ${reading.sky.planet.name}${reading.sky.zodiac ? ` · ${reading.sky.zodiac.name}` : ""}`);
    lines.push("");
    reading.sections.forEach((section, index) => {
      lines.push(`${index + 1}. ${section.position.label} — ${section.card.name} (${section.reversed ? "перевёрнутая" : "прямая"}): ${section.text}`);
    });
    lines.push("");
    lines.push(`${reading.verdict.yesNo ? "Короткий ответ" : "Суть расклада"}: ${reading.verdict.label}. ${reading.verdict.line}`);
    lines.push("");
    lines.push(reading.narrative.lead);
    reading.narrative.paragraphs.forEach((paragraph) => lines.push(paragraph));
    lines.push("");
    lines.push(`Совет: ${reading.advice}`);
    lines.push("");
    lines.push("Это развлекательный расклад, а не профессиональный совет.");
    return lines.join("\n");
  }

  async function copyReading() {
    if (!state.currentReading) {
      showToast("Сначала откройте расклад");
      return;
    }
    const text = readingToText(state.currentReading);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        throw new Error("clipboard unavailable");
      }
    } catch (error) {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand("copy");
      } catch (copyError) {
        showToast("Не удалось скопировать — выделите текст вручную");
        textarea.remove();
        return;
      }
      textarea.remove();
    }
    showToast("Расклад скопирован");
  }

  /* ---------- события ---------- */

  function bindEvents() {
    dom.form.addEventListener("submit", (event) => {
      event.preventDefault();
      startDraw();
    });

    dom.question.addEventListener("input", () => {
      dom.charCount.textContent = String(dom.question.value.length);
      if (!dom.questionError.hidden && dom.question.value.trim().length >= 3) {
        dom.questionError.hidden = true;
        dom.questionWrap.classList.remove("is-invalid");
      }
    });

    dom.focusChips.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-focus]");
      if (!chip) return;
      state.focus = chip.dataset.focus;
      $$(".chip", dom.focusChips).forEach((item) => item.classList.toggle("is-active", item === chip));
    });

    dom.quickPrompts.addEventListener("click", (event) => {
      const button = event.target.closest("[data-question]");
      if (!button) return;
      dom.question.value = button.dataset.question;
      dom.question.dispatchEvent(new Event("input"));
      const focus = button.dataset.focus;
      if (focus) {
        state.focus = focus;
        $$(".chip", dom.focusChips).forEach((item) => {
          item.classList.toggle("is-active", item.dataset.focus === focus);
        });
      }
      dom.question.focus();
    });

    dom.spreadOptions.addEventListener("change", (event) => {
      const input = event.target.closest('input[name="spread"]');
      if (!input) return;
      state.spread = input.value;
      $$(".spread-option", dom.spreadOptions).forEach((label) => {
        const radio = $('input[name="spread"]', label);
        label.classList.toggle("is-active", Boolean(radio && radio.checked));
      });
    });

    dom.zodiac.addEventListener("change", () => {
      try {
        window.localStorage.setItem(ZODIAC_KEY, dom.zodiac.value);
      } catch (error) {
        /* не критично */
      }
    });

    dom.againBtn.addEventListener("click", startDraw);
    dom.copyBtn.addEventListener("click", copyReading);

    dom.newQuestionBtn.addEventListener("click", () => {
      state.drawToken += 1;
      clearRevealTimers();
      dom.question.value = "";
      dom.charCount.textContent = "0";
      dom.questionError.hidden = true;
      dom.questionWrap.classList.remove("is-invalid");
      window.scrollTo({ top: 0, behavior: REDUCED_MOTION ? "auto" : "smooth" });
      window.setTimeout(() => dom.question.focus({ preventScroll: true }), REDUCED_MOTION ? 0 : 500);
    });

    dom.historyBtn.addEventListener("click", () => {
      renderHistory();
      dom.historyDialog.showModal();
    });

    dom.aboutBtn.addEventListener("click", () => {
      dom.aboutDialog.showModal();
    });

    $$("[data-close-dialog]").forEach((button) => {
      button.addEventListener("click", () => {
        const dialog = button.closest("dialog");
        if (dialog) dialog.close();
      });
    });

    [dom.historyDialog, dom.aboutDialog].forEach((dialog) => {
      dialog.addEventListener("click", (event) => {
        if (event.target === dialog) dialog.close();
      });
    });

    dom.historyList.addEventListener("click", (event) => {
      const item = event.target.closest("[data-history-id]");
      if (item) openHistoryEntry(item.dataset.historyId);
    });

    dom.clearHistoryBtn.addEventListener("click", () => {
      if (!state.history.length) {
        showToast("История пока пуста");
        return;
      }
      if (window.confirm("Удалить все сохранённые расклады?")) {
        state.history = [];
        persistHistory();
        renderHistory();
        showToast("История очищена");
      }
    });
  }

  /* ---------- звёздное небо ---------- */

  function initStarfield() {
    const canvas = $("#starfield");
    if (!canvas || !canvas.getContext) return;
    const context = canvas.getContext("2d");
    let width = 0;
    let height = 0;
    let stars = [];
    let shootingStars = [];
    let frame = 0;
    let animationId = 0;

    function buildStars() {
      const count = Math.min(180, Math.max(70, Math.round((width * height) / 11000)));
      stars = Array.from({ length: count }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        radius: Math.random() * 1.25 + 0.25,
        alpha: Math.random() * 0.55 + 0.15,
        speed: Math.random() * 0.018 + 0.004,
        phase: Math.random() * Math.PI * 2
      }));
    }

    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      buildStars();
      if (REDUCED_MOTION) draw(0);
    }

    function spawnShootingStar() {
      shootingStars.push({
        x: Math.random() * width * 0.7 + width * 0.15,
        y: Math.random() * height * 0.35,
        vx: -(Math.random() * 3 + 3.5),
        vy: Math.random() * 2 + 1.4,
        life: 1,
        length: Math.random() * 50 + 50
      });
    }

    function draw(time) {
      context.clearRect(0, 0, width, height);
      stars.forEach((star) => {
        const twinkle = star.alpha + Math.sin(time * star.speed + star.phase) * 0.18;
        context.beginPath();
        context.fillStyle = `rgba(236, 225, 205, ${clamp(twinkle, 0.05, 0.9)})`;
        context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
        context.fill();
      });

      if (!REDUCED_MOTION && Math.random() < 0.0025) spawnShootingStar();

      shootingStars = shootingStars.filter((shooting) => {
        shooting.x += shooting.vx;
        shooting.y += shooting.vy;
        shooting.life -= 0.012;
        if (shooting.life <= 0) return false;
        const gradient = context.createLinearGradient(
          shooting.x, shooting.y,
          shooting.x - shooting.vx * (shooting.length / 6),
          shooting.y - shooting.vy * (shooting.length / 6)
        );
        gradient.addColorStop(0, `rgba(246, 223, 170, ${shooting.life * 0.8})`);
        gradient.addColorStop(1, "rgba(246, 223, 170, 0)");
        context.strokeStyle = gradient;
        context.lineWidth = 1.1;
        context.beginPath();
        context.moveTo(shooting.x, shooting.y);
        context.lineTo(
          shooting.x - shooting.vx * (shooting.length / 6),
          shooting.y - shooting.vy * (shooting.length / 6)
        );
        context.stroke();
        return true;
      });

      if (!REDUCED_MOTION) {
        frame = window.requestAnimationFrame(draw);
      }
    }

    window.addEventListener("resize", resize, { passive: true });
    resize();
    if (!REDUCED_MOTION) {
      frame = window.requestAnimationFrame(draw);
    }

    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        window.cancelAnimationFrame(frame);
      } else if (!REDUCED_MOTION) {
        frame = window.requestAnimationFrame(draw);
      }
    });
  }

  /* ---------- инициализация ---------- */

  function init() {
    if (!window.TAROT || !DECK.length) {
      console.error("Колода таро не загрузилась");
      return;
    }
    if (DECK.length !== 78) {
      console.warn(`В колоде ${DECK.length} карт вместо 78`);
    }

    try {
      const savedZodiac = window.localStorage.getItem(ZODIAC_KEY);
      if (savedZodiac && ZODIAC[savedZodiac]) {
        dom.zodiac.value = savedZodiac;
      }
    } catch (error) {
      /* не критично */
    }

    bindEvents();
    initStarfield();
    dom.charCount.textContent = String(dom.question.value.length);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
