import { NextRequest, NextResponse } from "next/server";
import { adminClient, findParticipant, getCaller } from "@/lib/participants";

/** The caller's own standing in a show. Public show state no longer lists players. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: showId } = await params;
  const admin = adminClient();
  const participant = await findParticipant(admin, showId, await getCaller(req));

  if (!participant) {
    return NextResponse.json({ error: "Not in this show" }, { status: 404 });
  }

  const [{ data: show }, { data: answer }] = await Promise.all([
    admin
      .from("shows")
      .select("current_phase, current_state")
      .eq("id", showId)
      .single(),
    admin
      .from("answers")
      .select("question_index, choice_id, correct")
      .eq("participant_id", participant.id)
      .order("question_index", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  // While a question is still open, don't say whether the answer to it was
  // right: a player could pass that on before the timer runs out.
  const openQuestion =
    show?.current_phase === "question"
      ? (show.current_state as { questionIndex?: number }).questionIndex
      : undefined;
  const latestAnswer = answer
    ? {
        questionIndex: answer.question_index as number,
        choiceId: answer.choice_id as string | null,
        correct:
          answer.question_index === openQuestion
            ? null
            : (answer.correct as boolean),
      }
    : null;

  return NextResponse.json({
    participantId: participant.id,
    spectator: participant.spectator,
    eliminatedAtQuestion: participant.eliminated_at_question,
    extraLifeUsed: participant.extra_life_used,
    pointsEarned: participant.points_earned,
    latestAnswer,
  });
}
