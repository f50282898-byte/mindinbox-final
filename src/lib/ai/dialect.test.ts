import { describe, expect, it } from "vitest";
import { detectDialect, dialectDirective } from "@/lib/ai/dialect";

describe("dialect detection & mirroring", () => {
  it("detects Egyptian Arabic cues", () => {
    expect(detectDialect("ازاي أتعامل مع القلق دلوقتي عشان حاسس بتشتت")).toBe("egyptian");
    expect(detectDialect("عايز أعرف إيه معنى السعادة في الزمن ده")).toBe("egyptian");
  });

  it("detects Levantine / Jordanian Arabic cues", () => {
    expect(detectDialect("بدي أسألك ليش بحس هسا إنه ما في إشي ثابت")).toBe("levantine");
    expect(detectDialect("شو رأيك هيك عنجد بضيع وقتي")).toBe("levantine");
  });

  it("detects Gulf Arabic cues", () => {
    expect(detectDialect("وشلون أوازن بين شغلي وحياتي الحين يا حكيم")).toBe("gulf");
    expect(detectDialect("وش السبب اللي يخلينا نخاف من الفشل دايم")).toBe("gulf");
  });

  it("detects Maghrebi Arabic cues", () => {
    expect(detectDialect("علاش بزاف ديال الناس كيحسو بالضغط دابا")).toBe("maghrebi");
  });

  it("defaults to Fusha for Modern Standard Arabic", () => {
    expect(detectDialect("كيف أجد المعنى في عالم سريع ومتشتت؟")).toBe("fusha");
  });

  it("detects English prompts", () => {
    expect(detectDialect("How do I stay calm when everything feels urgent?")).toBe("english");
  });

  it("builds a clear mirroring directive banning English in Arabic replies", () => {
    const dir = dialectDirective("ازاي أبدأ يومي بهدوء دلوقتي");
    expect(dir).toContain("المصرية");
    expect(dir).toContain("يُمنع");
  });
});
