"use client";

import type { PublicShowState } from "@trivia-live/game-engine";

interface SpectatorViewProps {
  state: PublicShowState;
  lateJoin?: boolean;
}

export function SpectatorView({ state, lateJoin = false }: SpectatorViewProps) {
  const question = state.question;

  if (!question) return null;

  return (
    <div className="live-section">
      <p className="show-label spectator-badge">
        👁 {lateJoin ? "Watching: joined after Q1" : "Spectator Mode"}
      </p>

      <div className="question-meta">
        <span className="show-label">
          Question {state.questionIndex + 1} / {state.totalQuestions}
        </span>
        <span className="show-label">{question.category}</span>
      </div>

      <h2 className="question-body">{question.body}</h2>

      <div className="choices">
        {question.choices.map((choice) => (
          <div key={choice.id} className="choice-btn choice-locked spectator-choice">
            {choice.text}
          </div>
        ))}
      </div>

      <p className="subtitle spectator-info">
        {state.survivorCount} player{state.survivorCount !== 1 ? "s" : ""} still
        competing — you can&apos;t answer after being eliminated.
      </p>
    </div>
  );
}
