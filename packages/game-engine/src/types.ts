export type ShowPhase =
  | "scheduled"
  | "lobby"
  | "question"
  | "reveal"
  | "results"
  | "completed"
  | "cancelled";

export interface Choice {
  id: string;
  text: string;
}

export interface Question {
  orderIndex: number;
  body: string;
  choices: Choice[];
  correctChoiceId: string;
  difficulty: 1 | 2 | 3;
  category: string;
}

export interface ParticipantState {
  playerId: string | null;
  guestToken: string | null;
  eliminatedAtQuestion: number | null;
  extraLifeAvailable: boolean;
  extraLifeUsed: boolean;
}

export interface ShowRuntimeState {
  showId: string;
  phase: ShowPhase;
  questionIndex: number; // 0-based; -1 before first question
  phaseStartedAt: string; // ISO
  questions: Question[];
  participants: Record<string, ParticipantState>; // key = participantKey
  survivorCount: number;
  /** Answers per choice id for the question that just closed. */
  answerCounts?: Record<string, number>;
}

export interface AnswerSubmission {
  participantKey: string;
  questionIndex: number;
  choiceId: string | null;
  submittedAt: string; // ISO
}

export interface ScoreBreakdown {
  base: number;
  speedBonus: number;
  survivalBonus: number;
  perfectBonus: number;
  spectatorBonus: number;
  total: number;
}

/** A question as players see it: no correct answer. */
export interface PublicQuestion {
  orderIndex: number;
  body: string;
  choices: Choice[];
  difficulty: 1 | 2 | 3;
  category: string;
}

/**
 * The only show state clients ever receive (shows.current_state).
 * Holds the current question alone, reveals the correct choice only
 * in the reveal phase, and carries no participant identities.
 */
export interface PublicShowState {
  showId: string;
  phase: ShowPhase;
  questionIndex: number;
  phaseStartedAt: string;
  totalQuestions: number;
  question: PublicQuestion | null;
  correctChoiceId: string | null;
  /** Answers per choice id; only in the reveal phase. */
  choiceCounts: Record<string, number> | null;
  survivorCount: number;
  participantCount: number;
}
