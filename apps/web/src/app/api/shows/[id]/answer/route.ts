import { NextRequest, NextResponse } from "next/server";
import {
  isWithinAnswerWindow,
  type PublicShowState,
} from "@trivia-live/game-engine";
import { adminClient, findParticipant, getCaller } from "@/lib/participants";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: showId } = await params;
  const body = (await req.json().catch(() => ({}))) as {
    questionIndex?: unknown;
    choiceId?: unknown;
  };
  const { questionIndex, choiceId } = body;

  if (
    typeof questionIndex !== "number" ||
    !Number.isInteger(questionIndex) ||
    typeof choiceId !== "string"
  ) {
    return NextResponse.json({ error: "Invalid answer" }, { status: 400 });
  }

  const admin = adminClient();

  const { data: show } = await admin
    .from("shows")
    .select("current_phase, current_state, question_set_id")
    .eq("id", showId)
    .single();

  if (!show || show.current_phase !== "question") {
    return NextResponse.json({ error: "Not accepting answers" }, { status: 400 });
  }

  const pub = show.current_state as Partial<PublicShowState>;
  if (pub.questionIndex !== questionIndex) {
    return NextResponse.json({ error: "Wrong question" }, { status: 400 });
  }

  // Server-side deadline: the runner may take up to a poll interval to close
  // the question, but nothing after 10 s counts.
  if (!pub.phaseStartedAt || !isWithinAnswerWindow(pub.phaseStartedAt)) {
    return NextResponse.json({ error: "Time is up" }, { status: 400 });
  }

  // The participant comes from the caller's session or guest token,
  // never from an id in the request body.
  const participant = await findParticipant(admin, showId, await getCaller(req));
  if (!participant) {
    return NextResponse.json({ error: "Not in this show" }, { status: 403 });
  }
  if (participant.spectator || participant.eliminated_at_question !== null) {
    return NextResponse.json({ error: "Spectators can't answer" }, { status: 403 });
  }

  const { data: question } = await admin
    .from("questions")
    .select("correct_choice_id")
    .eq("question_set_id", show.question_set_id)
    .eq("order_index", questionIndex + 1)
    .single();

  if (!question) {
    return NextResponse.json({ error: "Unknown question" }, { status: 400 });
  }

  // Insert, not upsert: the first answer is final.
  const { error } = await admin.from("answers").insert({
    show_id: showId,
    participant_id: participant.id,
    question_index: questionIndex,
    choice_id: choiceId,
    correct: choiceId === question.correct_choice_id,
  });

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "Already answered" }, { status: 409 });
    }
    return NextResponse.json({ error: "Could not save answer" }, { status: 500 });
  }

  return NextResponse.json({ accepted: true });
}
