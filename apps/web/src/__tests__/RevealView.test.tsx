import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { PublicShowState } from "@trivia-live/game-engine";
import { RevealView } from "@/components/RevealView";

const state: PublicShowState = {
  showId: "show-1",
  phase: "reveal",
  questionIndex: 2,
  phaseStartedAt: "2026-12-13T12:00:00.000Z",
  totalQuestions: 12,
  question: {
    orderIndex: 3,
    body: "What planet is known as the Red Planet?",
    choices: [
      { id: "a", text: "Venus" },
      { id: "b", text: "Mars" },
      { id: "c", text: "Jupiter" },
    ],
    difficulty: 1,
    category: "science",
  },
  correctChoiceId: "b",
  choiceCounts: { a: 1, b: 3 },
  survivorCount: 3,
  participantCount: 5,
};

const base = {
  state,
  latestAnswer: null,
  eliminatedAtQuestion: null,
  watching: false,
  statusLoading: false,
};

describe("RevealView", () => {
  it("marks the correct answer and shows the vote split", () => {
    const html = renderToStaticMarkup(<RevealView {...base} />);
    expect(html).toMatch(/reveal-correct[^>]*>.*Mars.*Correct answer/);
    expect(html).toContain("3 · 75%");
    expect(html).toContain("1 · 25%");
    expect(html).toContain("0 · 0%");
  });

  it("congratulates a correct pick", () => {
    const html = renderToStaticMarkup(
      <RevealView
        {...base}
        latestAnswer={{ questionIndex: 2, choiceId: "b", correct: true }}
      />,
    );
    expect(html).toContain("Correct! You&#x27;re still in.");
  });

  it("marks a wrong pick that eliminated the player", () => {
    const html = renderToStaticMarkup(
      <RevealView
        {...base}
        latestAnswer={{ questionIndex: 2, choiceId: "a", correct: false }}
        eliminatedAtQuestion={3}
      />,
    );
    expect(html).toMatch(/reveal-wrong[^>]*>.*Venus.*Your pick/);
    expect(html).toContain("Wrong answer. You&#x27;re out");
  });

  it("says when an extra life saved a wrong pick", () => {
    const html = renderToStaticMarkup(
      <RevealView
        {...base}
        latestAnswer={{ questionIndex: 2, choiceId: "a", correct: false }}
      />,
    );
    expect(html).toContain("your extra life saved you");
  });

  it("says time ran out when there was no answer", () => {
    const html = renderToStaticMarkup(
      <RevealView {...base} eliminatedAtQuestion={3} />,
    );
    expect(html).toContain("Time ran out");
  });

  it("ignores an answer to an earlier question", () => {
    const html = renderToStaticMarkup(
      <RevealView
        {...base}
        latestAnswer={{ questionIndex: 1, choiceId: "b", correct: true }}
        eliminatedAtQuestion={3}
      />,
    );
    expect(html).toContain("Time ran out");
    expect(html).not.toContain("Your pick");
  });

  it("shows no verdict while the player's status loads", () => {
    const html = renderToStaticMarkup(<RevealView {...base} statusLoading />);
    expect(html).not.toContain("reveal-verdict");
  });

  it("tells spectators they are watching", () => {
    const html = renderToStaticMarkup(<RevealView {...base} watching />);
    expect(html).toContain("watching this one");
  });
});
