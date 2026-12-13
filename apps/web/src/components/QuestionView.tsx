"use client";

import { useEffect, useRef, useState } from "react";
import {
  QUESTION_DURATION_MS,
  type PublicShowState,
} from "@trivia-live/game-engine";
import { guestHeaders } from "@/lib/guestSession";

interface QuestionViewProps {
  state: PublicShowState;
  showId: string;
  guestToken: string | null;
}

export function QuestionView({
  state,
  showId,
  guestToken,
}: QuestionViewProps) {
  const question = state.question;
  const [answered, setAnswered] = useState(false);
  const [rejected, setRejected] = useState<string | null>(null);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(QUESTION_DURATION_MS);
  const phaseStartRef = useRef(new Date(state.phaseStartedAt).getTime());

  // Reset whenever the question changes.
  useEffect(() => {
    phaseStartRef.current = new Date(state.phaseStartedAt).getTime();
    const elapsed = Date.now() - phaseStartRef.current;
    setTimeLeft(Math.max(0, QUESTION_DURATION_MS - elapsed));
    setAnswered(false);
    setSelectedChoice(null);
    setRejected(null);
  }, [state.questionIndex, state.phaseStartedAt]);

  // Tick the timer.
  useEffect(() => {
    const id = window.setInterval(() => {
      const elapsed = Date.now() - phaseStartRef.current;
      setTimeLeft(Math.max(0, QUESTION_DURATION_MS - elapsed));
    }, 100);
    return () => window.clearInterval(id);
  }, [state.questionIndex]);

  async function handleAnswer(choiceId: string) {
    if (answered || timeLeft === 0) return;
    setAnswered(true);
    setSelectedChoice(choiceId);

    try {
      const res = await fetch(`/api/shows/${showId}/answer`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...guestHeaders(guestToken),
        },
        body: JSON.stringify({
          questionIndex: state.questionIndex,
          choiceId,
        }),
      });
      if (!res.ok && res.status !== 409) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setRejected(body.error ?? "Answer not accepted");
      }
    } catch {
      setRejected("Answer not sent. Check your connection.");
    }
  }

  if (!question) return null;

  const pct = (timeLeft / QUESTION_DURATION_MS) * 100;
  const timerColor =
    pct > 50 ? "var(--accent)" : pct > 25 ? "#d97706" : "#dc2626";

  return (
    <div className="live-section">
      <div className="question-meta">
        <span className="show-label">
          Question {state.questionIndex + 1} / {state.totalQuestions}
        </span>
        <span className="show-label">{question.category}</span>
      </div>

      <div className="timer-bar-wrap" role="progressbar" aria-valuenow={pct}>
        <div
          className="timer-bar"
          style={{ width: `${pct}%`, background: timerColor }}
        />
      </div>
      <p className="timer-label">{(timeLeft / 1000).toFixed(1)}s</p>

      <h2 className="question-body">{question.body}</h2>

      <div className="choices">
        {question.choices.map((choice) => {
          const isSelected = selectedChoice === choice.id;
          return (
            <button
              key={choice.id}
              className={[
                "choice-btn",
                isSelected ? "choice-selected" : "",
                answered ? "choice-locked" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => handleAnswer(choice.id)}
              disabled={answered || timeLeft === 0}
            >
              {choice.text}
            </button>
          );
        })}
      </div>

      {answered && rejected && (
        <p className="answered-msg timed-out">{rejected}</p>
      )}
      {answered && !rejected && (
        <p className="answered-msg">
          ✓ Answer submitted — hang tight for the reveal!
        </p>
      )}
      {!answered && timeLeft === 0 && (
        <p className="answered-msg timed-out">Time&apos;s up!</p>
      )}
    </div>
  );
}
