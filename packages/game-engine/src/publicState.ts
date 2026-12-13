import type {
  PublicShowState,
  Question,
  ShowRuntimeState,
} from "./types";

/** Players have this long to answer each question. */
export const QUESTION_DURATION_MS = 10_000;

/** A show needs between this many questions (spec: 10–12). */
export const MIN_QUESTIONS = 10;
export const MAX_QUESTIONS = 12;

const LIVE_QUESTION_PHASES = new Set(["question", "reveal"]);

export function toPublicState(state: ShowRuntimeState): PublicShowState {
  const showsQuestion =
    LIVE_QUESTION_PHASES.has(state.phase) && state.questionIndex >= 0;
  const q = showsQuestion ? state.questions[state.questionIndex] : undefined;

  return {
    showId: state.showId,
    phase: state.phase,
    questionIndex: state.questionIndex,
    phaseStartedAt: state.phaseStartedAt,
    totalQuestions: state.questions.length,
    question: q
      ? {
          orderIndex: q.orderIndex,
          body: q.body,
          choices: q.choices,
          difficulty: q.difficulty,
          category: q.category,
        }
      : null,
    correctChoiceId: q && state.phase === "reveal" ? q.correctChoiceId : null,
    choiceCounts:
      q && state.phase === "reveal" ? { ...(state.answerCounts ?? {}) } : null,
    survivorCount: state.survivorCount,
    participantCount: Object.keys(state.participants).length,
  };
}

/** Returns a reason the set can't run a show, or null when it can. */
export function validateQuestionSet(questions: Question[]): string | null {
  if (questions.length < MIN_QUESTIONS || questions.length > MAX_QUESTIONS) {
    return `needs ${MIN_QUESTIONS}–${MAX_QUESTIONS} questions, has ${questions.length}`;
  }
  const sorted = [...questions].sort((a, b) => a.orderIndex - b.orderIndex);
  for (let i = 0; i < sorted.length; i++) {
    const q = sorted[i];
    if (q.orderIndex !== i + 1) {
      return `question order must run 1–${sorted.length} with no gaps`;
    }
    if (!Array.isArray(q.choices) || q.choices.length !== 3) {
      return `question ${q.orderIndex} needs exactly 3 choices`;
    }
    if (!q.choices.some((c) => c.id === q.correctChoiceId)) {
      return `question ${q.orderIndex} has no choice matching its correct answer`;
    }
  }
  return null;
}

/** True while the server should still accept an answer for this phase. */
export function isWithinAnswerWindow(
  phaseStartedAt: string,
  now: Date = new Date(),
): boolean {
  const started = new Date(phaseStartedAt).getTime();
  if (Number.isNaN(started)) return false;
  const elapsed = now.getTime() - started;
  return elapsed >= 0 && elapsed <= QUESTION_DURATION_MS;
}
