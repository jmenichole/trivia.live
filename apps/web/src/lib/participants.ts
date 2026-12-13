import { createClient as createAdmin, type SupabaseClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

import { GUEST_TOKEN_HEADER } from "@/lib/participants.shared";

export { GUEST_TOKEN_HEADER };

export interface ParticipantRow {
  id: string;
  guest_token: string | null;
  eliminated_at_question: number | null;
  extra_life_used: boolean;
  spectator: boolean;
  points_earned: number;
}

const PARTICIPANT_COLUMNS =
  "id, guest_token, eliminated_at_question, extra_life_used, spectator, points_earned";

export function adminClient(): SupabaseClient {
  return createAdmin(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

export interface Caller {
  userId: string | null;
  guestToken: string | null;
}

/**
 * Who is calling: the signed-in user if there is a session, else the guest
 * token from the request header. Never a participant id from the client.
 */
export async function getCaller(req: NextRequest): Promise<Caller> {
  const supabase = await createClient();
  const user = supabase ? (await supabase.auth.getUser()).data.user : null;
  const header = req.headers.get(GUEST_TOKEN_HEADER)?.trim();
  return {
    userId: user?.id ?? null,
    guestToken: user ? null : header || null,
  };
}

export async function findParticipant(
  admin: SupabaseClient,
  showId: string,
  caller: Caller,
): Promise<ParticipantRow | null> {
  if (!caller.userId && !caller.guestToken) return null;

  let query = admin
    .from("show_participants")
    .select(PARTICIPANT_COLUMNS)
    .eq("show_id", showId);
  query = caller.userId
    ? query.eq("player_id", caller.userId)
    : query.eq("guest_token", caller.guestToken!);

  const { data } = await query.maybeSingle();
  return (data as ParticipantRow | null) ?? null;
}

export { PARTICIPANT_COLUMNS };
