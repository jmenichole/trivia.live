"use client";

import type { PublicShowState } from "@trivia-live/game-engine";

export interface LatestAnswer {
  questionIndex: number;
  choiceId: string | null;
  correct: boolean | null;
}

interface RevealViewProps {
  state: PublicShowState;
  /** The player's latest answer, if any, from /api/shows/[id]/me. */
  latestAnswer: LatestAnswer | null;
  /** 1-based question the player was eliminated on, or null. */
  eliminatedAtQuestion: number | null;
  /** Watching rather than playing (eliminated earlier, or joined late). */
  watching: boolean;
  /** Still loading the player's own status. */
  statusLoading: boolean;
}

type Verdict =
  | { kind: "correct" | "saved" | "out" | "none" | "watching"; text: string }
  | null;

function verdictFor({
  state,
  latestAnswer,
  eliminatedAtQuestion,
  watching,
  statusLoading,
}: RevealViewProps): Verdict {
  const questionNumber = state.questionIndex + 1;
  const outHere = eliminatedAtQuestion === questionNumber;

  if (watching && !outHere) {
    return { kind: "watching", text: "You're watching this one." };
  }
  if (statusLoading) return null;

  const mine =
    latestAnswer && latestAnswer.questionIndex === state.questionIndex
      ? latestAnswer
      : null;

  if (mine?.correct) return { kind: "correct", text: "Correct! You're still in." };
  if (outHere) {
    return mine
      ? { kind: "out", text: "Wrong answer. You're out, but you can keep watching." }
      : { kind: "out", text: "Time ran out. You're out, but you can keep watching." };
  }
  // Wrong or no answer, yet not eliminated: an extra life saved them.
  if (mine) return { kind: "saved", text: "Wrong, but your extra life saved you." };
  return { kind: "saved", text: "No answer, but your extra life saved you." };
}

export function RevealView(props: RevealViewProps) {
  const { state, latestAnswer } = props;
  const question = state.question;
  if (!question) return null;

  const counts = state.choiceCounts ?? {};
  const totalVotes = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const myChoice =
    latestAnswer && latestAnswer.questionIndex === state.questionIndex
      ? latestAnswer.choiceId
      : null;
  const verdict = verdictFor(props);

  return (
    <div className="live-section">
      <div className="question-meta">
        <span className="show-label live-phase-badge">Reveal</span>
        <span className="show-label">
          Question {state.questionIndex + 1} / {state.totalQuestions}
        </span>
      </div>

      <h2 className="question-body">{question.body}</h2>

      <ul className="choices reveal-choices">
        {question.choices.map((choice) => {
          const votes = counts[choice.id] ?? 0;
          const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
          const isCorrect = choice.id === state.correctChoiceId;
          const isMine = choice.id === myChoice;
          const classes = [
            "choice-btn",
            "reveal-choice",
            isCorrect ? "reveal-correct" : "",
            isMine && !isCorrect ? "reveal-wrong" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <li key={choice.id} className={classes}>
              <span
                className="reveal-bar"
                style={{ width: `${pct}%` }}
                aria-hidden="true"
              />
              <span className="reveal-text">
                {choice.text}
                {isCorrect && <span className="reveal-tag">Correct answer</span>}
                {isMine && <span className="reveal-tag">Your pick</span>}
              </span>
              <span className="reveal-count">
                {votes.toLocaleString()} · {pct}%
              </span>
            </li>
          );
        })}
      </ul>

      {verdict && (
        <p className={`reveal-verdict reveal-verdict-${verdict.kind}`}>
          {verdict.text}
        </p>
      )}

      <div className="show-card live-stat-card">
        <div className="show-label">Survivors</div>
        <div className="show-time live-stat-value">{state.survivorCount}</div>
      </div>
    </div>
  );
}
