import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { createClient } from "@/lib/supabase/server";
import {
  adminClient,
  findParticipant,
  PARTICIPANT_COLUMNS,
  type ParticipantRow,
} from "@/lib/participants";

// Players who join once the first question has started only spectate.
const PLAYABLE_PHASES = ["scheduled", "lobby"];

function respond(p: ParticipantRow) {
  return NextResponse.json({
    participantId: p.id,
    guestToken: p.guest_token,
    spectator: p.spectator,
  });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: showId } = await params;
  const supabase = await createClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;

  const body = (await req.json().catch(() => ({}))) as { guestToken?: unknown };
  const storedGuestToken =
    !user && typeof body.guestToken === "string" ? body.guestToken : null;

  const admin = adminClient();

  const { data: show } = await admin
    .from("shows")
    .select("id, status, current_phase")
    .eq("id", showId)
    .single();

  if (!show || !["scheduled", "lobby", "live"].includes(show.status)) {
    return NextResponse.json({ error: "Show not joinable" }, { status: 400 });
  }

  // Join is idempotent: a second tab, a reload or a signed-in player
  // coming back gets the same entry instead of an error or a new one.
  const caller = { userId: user?.id ?? null, guestToken: storedGuestToken };
  const existing = await findParticipant(admin, showId, caller);
  if (existing) return respond(existing);

  if (user) {
    await admin.from("players").upsert({
      id: user.id,
      display_name: user.user_metadata?.full_name ?? "Player",
    });
  }

  // A guest token is only ever minted here, never taken from the client.
  const guestToken = user ? null : randomUUID();
  const spectator = !PLAYABLE_PHASES.includes(show.current_phase);

  const { data: participant, error } = await admin
    .from("show_participants")
    .insert({
      show_id: showId,
      player_id: user?.id ?? null,
      guest_token: guestToken,
      extra_life_available: false,
      spectator,
    })
    .select(PARTICIPANT_COLUMNS)
    .single();

  if (error) {
    // Two tabs of a signed-in player racing each other: return the winner.
    if (error.code === "23505" && user) {
      const raced = await findParticipant(admin, showId, caller);
      if (raced) return respond(raced);
    }
    return NextResponse.json({ error: "Failed to join show" }, { status: 400 });
  }

  return respond(participant as ParticipantRow);
}
