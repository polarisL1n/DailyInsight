import { describe, expect, it } from "vitest";
import { calculateImpactScore, classifyRiskLevel } from "../src/core/scoring.js";

describe("scoring", () => {
  it("scores official policy and safety items highly", () => {
    const score = calculateImpactScore({
      sourceType: "official",
      title: "OpenAI publishes frontier safety policy",
      body: "The policy discusses governance and national safety.",
      tags: ["policy", "safety"]
    });

    expect(score).toBe(5);
  });

  it("classifies cyber and governance items as high risk", () => {
    const risk = classifyRiskLevel({
      sourceType: "media",
      title: "Executive order targets AI cyber capabilities",
      body: "Government review focuses on cyber risk.",
      tags: ["cybersecurity"]
    });

    expect(risk).toBe("high");
  });
});
