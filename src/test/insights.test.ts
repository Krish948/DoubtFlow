import { describe, expect, it } from "vitest";
import {
  calculateLearningStreak,
  estimateAnswerQuality,
  getWeeklyChallengeProgress,
  rankDuplicates,
  textSimilarity,
} from "@/lib/insights";

describe("insights utilities", () => {
  it("scores text similarity higher for related sentences", () => {
    const high = textSimilarity("How do I solve quadratic equations", "Solve quadratic equation step by step");
    const low = textSimilarity("How do I solve quadratic equations", "Photosynthesis process in plants");

    expect(high).toBeGreaterThan(low);
    expect(high).toBeGreaterThan(0.2);
  });

  it("returns ranked duplicate candidates", () => {
    const matches = rankDuplicates("Need help with integration by parts", [
      { id: "1", question: "Integration by parts explanation", subject: "Math", created_at: new Date().toISOString() },
      { id: "2", question: "What is mitosis", subject: "Biology", created_at: new Date().toISOString() },
    ]);

    expect(matches.length).toBe(1);
    expect(matches[0].id).toBe("1");
  });

  it("estimates answer quality tiers", () => {
    const high = estimateAnswerQuality("1. Start with the standard quadratic formula and identify a, b, c clearly.\n2. Substitute values carefully and simplify step by step.\nFor example, if a=1, b=-3, c=2 then the roots are 1 and 2 because the discriminant is positive and therefore two real roots exist.");
    const low = estimateAnswerQuality("maybe this might be right");

    expect(high.tier).toBe("high");
    expect(low.tier).toBe("low");
  });

  it("computes weekly challenge progress", () => {
    const progress = getWeeklyChallengeProgress(90);
    expect(progress.completed).toBe(false);
    expect(progress.pointsRemaining).toBe(30);
  });

  it("computes learning streak from recent activity", () => {
    const today = new Date();
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

    const streak = calculateLearningStreak([
      today.toISOString(),
      yesterday.toISOString(),
      twoDaysAgo.toISOString(),
    ]);

    expect(streak).toBeGreaterThanOrEqual(3);
  });
});
