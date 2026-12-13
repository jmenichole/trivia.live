import { describe, it, expect } from "vitest";
import {
  toPublicState,
  validateQuestionSet,
  isWithinAnswerWindow,
  QUESTION_DURATION_MS,
} from "../publicState";
import { createInitialState, advancePhase } from "../stateMachine";
import type { Question, ShowRuntimeState } from "../types";

function makeQuestions(n: number): Question[] {
  return Array.from({ length: n }, (_, i) => ({
    orderIndex: i + 1,
    body: `Question ${i + 1}?`,
    choices: [
      { id: "a", text: "A" },
      { id: "b", text: "B" },
      { id: "c", text: "C" },
    ],
    correctChoiceId: "b",
    difficulty: 1 as const,
    category: "general",
  }));
}

function withPlayers(state: ShowRuntimeState): ShowRuntimeState {
  return {
    ...state,
    participants: {
      "guest:secret-token": {
        playerId: null,
        guestToken: "secret-token",
        eliminatedAtQuestion: null,
        extraLifeAvailable: false,
        extraLifeUsed: false,
      },
    },
    survivorCount: 1,
  };
}

describe("toPublicState", () => {
  const base = withPlayers(createInitialState("show-1", makeQuestions(10)));

  it("never includes answers or guest tokens before the reveal", () => {
    for (const phase of ["scheduled", "lobby"] as const) {
      const json = JSON.stringify(toPublicState({ ...base, phase }));
      expect(json).not.toContain("correctChoiceId\":\"b");
      expect(json).not.toContain("secret-token");
    }
    const question = toPublicState(advancePhase(base, "question"));
    expect(question.question?.body).toBe("Question 1?");
    expect(question.correctChoiceId).toBeNull();
    expect(JSON.stringify(question)).not.toContain("secret-token");
  });

  it("exposes only the current question", () => {
    const pub = toPublicState(advancePhase(base, "question"));
    const json = JSON.stringify(pub);
    expect(json).not.toContain("Question 2?");
    expect(pub.totalQuestions).toBe(10);
  });

  it("reveals the correct choice only in the reveal phase", () => {
    const reveal = advancePhase(advancePhase(base, "question"), "reveal");
    expect(toPublicState(reveal).correctChoiceId).toBe("b");
  });

  it("publishes the vote split only in the reveal phase", () => {
    const question = {
      ...advancePhase(base, "question"),
      answerCounts: { a: 3, b: 5 },
    };
    expect(toPublicState(question).choiceCounts).toBeNull();
    const reveal = advancePhase(question, "reveal");
    expect(toPublicState(reveal).choiceCounts).toEqual({ a: 3, b: 5 });
  });

  it("counts participants without listing them", () => {
    const pub = toPublicState(base);
    expect(pub.participantCount).toBe(1);
    expect(pub.survivorCount).toBe(1);
  });
});

describe("validateQuestionSet", () => {
  it("accepts 10 to 12 well-formed questions", () => {
    expect(validateQuestionSet(makeQuestions(10))).toBeNull();
    expect(validateQuestionSet(makeQuestions(12))).toBeNull();
  });

  it("rejects empty and short sets", () => {
    expect(validateQuestionSet([])).toMatch(/has 0/);
    expect(validateQuestionSet(makeQuestions(9))).toMatch(/has 9/);
  });

  it("rejects gaps in order", () => {
    const qs = makeQuestions(10);
    qs[4] = { ...qs[4], orderIndex: 11 };
    expect(validateQuestionSet(qs)).toMatch(/no gaps/);
  });

  it("rejects a correct answer that is not a choice", () => {
    const qs = makeQuestions(10);
    qs[0] = { ...qs[0], correctChoiceId: "z" };
    expect(validateQuestionSet(qs)).toMatch(/question 1/);
  });
});

describe("isWithinAnswerWindow", () => {
  const start = "2026-12-13T12:00:00.000Z";
  const at = (ms: number) => new Date(new Date(start).getTime() + ms);

  it("accepts answers inside the window", () => {
    expect(isWithinAnswerWindow(start, at(0))).toBe(true);
    expect(isWithinAnswerWindow(start, at(QUESTION_DURATION_MS))).toBe(true);
  });

  it("rejects late and pre-start answers", () => {
    expect(isWithinAnswerWindow(start, at(QUESTION_DURATION_MS + 1))).toBe(false);
    expect(isWithinAnswerWindow(start, at(-1))).toBe(false);
    expect(isWithinAnswerWindow("not a date", at(0))).toBe(false);
  });
});
