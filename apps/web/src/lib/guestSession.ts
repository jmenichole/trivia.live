import { GUEST_TOKEN_HEADER } from "@/lib/participants.shared";

export interface ShowSession {
  participantId: string;
  guestToken: string | null;
  spectator: boolean;
}

// localStorage, not sessionStorage: every tab of the same browser is the
// same guest, so a second tab can't become a second entry.
function storageKey(showId: string) {
  return `show-participant:${showId}`;
}

export function loadShowSession(showId: string): ShowSession | null {
  try {
    const raw = localStorage.getItem(storageKey(showId));
    return raw ? (JSON.parse(raw) as ShowSession) : null;
  } catch {
    return null;
  }
}

export function saveShowSession(showId: string, data: ShowSession) {
  try {
    localStorage.setItem(storageKey(showId), JSON.stringify(data));
  } catch {
    // Storage unavailable (private browsing edge case).
  }
}

/** Headers that identify a guest to the API. Signed-in players use their cookie. */
export function guestHeaders(guestToken: string | null | undefined): HeadersInit {
  return guestToken ? { [GUEST_TOKEN_HEADER]: guestToken } : {};
}
