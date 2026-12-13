import { NextRequest, NextResponse } from "next/server";
import { adminClient, findParticipant, getCaller } from "@/lib/participants";

/** The caller's own standing in a show. Public show state no longer lists players. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: showId } = await params;
  const participant = await findParticipant(
    adminClient(),
    showId,
    await getCaller(req),
  );

  if (!participant) {
    return NextResponse.json({ error: "Not in this show" }, { status: 404 });
  }

  return NextResponse.json({
    participantId: participant.id,
    spectator: participant.spectator,
    eliminatedAtQuestion: participant.eliminated_at_question,
    extraLifeUsed: participant.extra_life_used,
    pointsEarned: participant.points_earned,
  });
}
