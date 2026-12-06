/**
 * Arabic dialect & register detector + subtle contemporary mirroring directives.
 *
 * Ensures the philosopher responds in the same educated, warm register the reader
 * brings (Egyptian, Levantine/Jordanian, Gulf, Maghrebi, contemporary Fusha, or
 * lucid English) while strictly keeping Arabic responses free of foreign-word leakage.
 */

export type DialectId =
  | "egyptian"
  | "levantine"
  | "gulf"
  | "maghrebi"
  | "fusha"
  | "english";

const ARABIC_CHAR = /[\u0600-\u06FF]/g;
const LATIN_CHAR = /[A-Za-z]/g;

const EGYPTIAN_MARKERS =
  /(?:^|[\s،.؟!])(ازاي|إزاي|عايز|عاوز|عايزه|عاوزه|كده|كدا|دلوقتي|دلوقت|عشان|علشان|أوي|اوي|إيه|ايه|ليه|فين|بتاع|بتاعة|حاجة|خالص|بص|طب|معلش|أصلي|اهو|دي|ده|دول)(?=$|[\s،.؟!])/u;

const LEVANTINE_MARKERS =
  /(?:^|[\s،.؟!])(بدي|بدك|بده|هسا|هسه|هلق|هلأ|إشي|اشي|شو|كيفك|مشان|ليش|هيك|كتير|منيح|هاد|هادا|هيدا|وين|عنجد|مو|إنت|ماشي|يلا|اسا|لسا|برضو)(?=$|[\s،.؟!])/u;

const GULF_MARKERS =
  /(?:^|[\s،.؟!])(وش|وشلون|وشو|أبي|ابي|تبي|يبي|شلون|شلونك|الحين|هالحين|واجد|زين|مافي|كذا|حيل|شفيك|مدري|عساك|ودي|ترا|ترى|ياخوي|دايم|دايماً)(?=$|[\s،.؟!])/u;

const MAGHREBI_MARKERS =
  /(?:^|[\s،.؟!])(بزاف|واش|دابا|مزيان|علاش|كيفاش|شكون|بصح|خويا|بغيت|عندي|شنو|هادشي|فين)(?=$|[\s،.؟!])/u;

/**
 * Classifies the user's message dialect / language for natural register mirroring.
 */
export function detectDialect(text: string): DialectId {
  const clean = text.trim();
  if (!clean) return "fusha";

  const arabicCount = clean.match(ARABIC_CHAR)?.length ?? 0;
  const latinCount = clean.match(LATIN_CHAR)?.length ?? 0;

  if (latinCount > 0 && latinCount > arabicCount * 1.5) {
    return "english";
  }

  // Score Arabic dialect cues cleanly so ambiguous tokens like "مش" / "فين" resolve accurately.
  const scores: Record<Exclude<DialectId, "fusha" | "english">, number> = {
    egyptian: 0,
    levantine: 0,
    gulf: 0,
    maghrebi: 0,
  };

  for (const word of clean.split(/\s+/)) {
    if (EGYPTIAN_MARKERS.test(word)) scores.egyptian += 1;
    if (LEVANTINE_MARKERS.test(word)) scores.levantine += 1;
    if (GULF_MARKERS.test(word)) scores.gulf += 1;
    if (MAGHREBI_MARKERS.test(word)) scores.maghrebi += 1;
  }

  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [topDialect, topScore] = ranked[0]!;
  if (topScore > 0) {
    return topDialect as Exclude<DialectId, "fusha" | "english">;
  }

  return "fusha";
}

/**
 * Produces a concise system-prompt instruction telling the philosopher how to match
 * the user's register with dignity and zero English-word leakage inside Arabic.
 */
export function dialectDirective(text: string): string {
  const dialect = detectDialect(text);
  switch (dialect) {
    case "egyptian":
      return "توجيه إلزامي للأسلوب واللغة: السائل خاطبك بالمصرية؛ أجب الآن بلهجة مصرية مثقفة وراقية ودافئة من واقع حياتنا اليوم (باستخدام مفردات طبيعية مهذبة مثل: بص، دلوقتي، عشان، خطوة بخطوة، ببساطة، ما تقساش على نفسك) دون فصحى جامدة ودون ابتذال. يُمنع منعاً باتاً استخدام أي حرف إنجليزي أو لاتيني واحد في كامل الرد.";
    case "levantine":
      return "توجيه إلزامي للأسلوب واللغة: السائل خاطبك بالشامية أو الأردنية؛ أجب الآن بلهجة شامية مثقفة، هادئة، ودافئة (باستخدام مفردات مهذبة مثل: شوف، هسا، مشان، ببساطة، خطوة خطوة، ما تضغط على حالك) دون فصحى متكلفة ودون ابتذال. يُمنع منعاً باتاً استخدام أي حرف إنجليزي أو لاتيني واحد في كامل الرد.";
    case "gulf":
      return "توجيه إلزامي للأسلوب واللغة: السائل خاطبك بالخليجية؛ أجب الآن بلهجة خليجية مثقفة، رزينة، ودافئة (باستخدام مفردات مهذبة مثل: شوف، الحين، ترا، ببساطة، خطوة بخطوة، لا تقسى على نفسك) دون تكلّف. يُمنع منعاً باتاً استخدام أي حرف إنجليزي أو لاتيني واحد في كامل الرد.";
    case "maghrebi":
      return "توجيه إلزامي للأسلوب واللغة: السائل خاطبك بالمغاربية؛ أجب بأسلوب مغاربي مثقف وواضح وقريب للفهم مع رزانة وعمق فلسفي. يُمنع منعاً باتاً استخدام أي حرف إنجليزي أو لاتيني واحد في كامل الرد.";
    case "english":
      return "MANDATORY STYLE DIRECTIVE: The reader wrote in English; reply in clear, calm, incisive contemporary English grounded in lived modern reality — skip theatrical greetings and end with one memorable question or closing insight.";
    case "fusha":
    default:
      return "توجيه إلزامي للأسلوب واللغة: السائل خاطبك بالعربية الفصحى؛ أجب بعربية فصحى معاصرة رشيقة وحيّة تنبض بحرارة الفكر والوضوح بلا تكلّف قديم، ويُمنع منعاً باتاً استخدام أي حرف إنجليزي أو لاتيني واحد في كامل الرد.";
  }
}
