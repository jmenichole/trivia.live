"use client";

import { use, useEffect, useState } from "react";
import { useShowChannel } from "@/hooks/useShowChannel";
import { HostAudioStrip } from "@/components/HostAudioStrip";
import { Lobby } from "@/components/Lobby";
import { QuestionView } from "@/components/QuestionView";
import { SpectatorView } from "@/components/SpectatorView";
import { ResultsView } from "@/components/ResultsView";
import { RevealView, type LatestAnswer } from "@/components/RevealView";
import {
  guestHeaders,
  loadShowSession,
  saveShowSession,
  type ShowSession,
} from "@/lib/guestSession";

interface MyStatus {
  spectator: boolean;
  eliminatedAtQuestion: number | null;
  latestAnswer: LatestAnswer | null;
}

export default function ShowPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: showId } = use(params);

  const [session, setSession] = useState<ShowSession | null>(null);
  const [me, setMe] = useState<MyStatus | null>(null);
  // The phase/question the last status fetch answered for, so the reveal
  // doesn't judge this question using the previous one's status.
  const [meFor, setMeFor] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);

  const { state, hostMode, error: channelError } = useShowChannel(showId);

  // Join on mount. Join is idempotent on the server, so this also restores
  // a guest (from the stored token) or a signed-in player (from the cookie).
  useEffect(() => {
    const stored = loadShowSession(showId);
    fetch(`/api/shows/${showId}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ guestToken: stored?.guestToken ?? null }),
    })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(
            (body as { error?: string }).error ?? "Failed to join show",
          );
        }
        return res.json() as Promise<ShowSession>;
      })
      .then((data) => {
        saveShowSession(showId, data);
        setSession(data);
      })
      .catch((err: unknown) => {
        setJoinError(err instanceof Error ? err.message : "Unknown error");
      });
  }, [showId]);

  // The public show state carries no player list, so ask the server for our
  // own standing whenever the phase or question changes.
  const phase = state?.phase;
  const questionIndex = state?.questionIndex;
  const statusKey = `${phase}:${questionIndex}`;
  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    fetch(`/api/shows/${showId}/me`, {
      headers: guestHeaders(session.guestToken),
    })
      .then((res) => (res.ok ? (res.json() as Promise<MyStatus>) : null))
      .then((data) => {
        if (!cancelled && data) {
          setMe(data);
          setMeFor(statusKey);
        }
      })
      .catch(() => {
        // Keep the last known status; the next phase change retries.
      });
    return () => {
      cancelled = true;
    };
  }, [showId, session, statusKey]);

  const isSpectator = me?.spectator ?? session?.spectator ?? false;
  const eliminatedAtQuestion = me?.eliminatedAtQuestion ?? null;
  const isEliminated = eliminatedAtQuestion !== null;

  const hostAudioStrip =
    hostMode === "live_audio" && session ? (
      <HostAudioStrip showId={showId} guestToken={session.guestToken} />
    ) : null;

  // ── Render ────────────────────────────────────────────────────────────────

  if (joinError) {
    return (
      <main>
        <h1 className="title">Unable to join</h1>
        <p className="subtitle">{joinError}</p>
      </main>
    );
  }

  if (channelError) {
    return (
      <main>
        <h1 className="title">Connection error</h1>
        <p className="subtitle">{channelError}</p>
      </main>
    );
  }

  if (!session || !state) {
    return (
      <>
        <main>
          <p className="subtitle">Connecting…</p>
        </main>
        {hostAudioStrip}
      </>
    );
  }

  let content: React.ReactNode;

  if (state.phase === "cancelled") {
    content = (
      <>
        <h1 className="title">Show Cancelled</h1>
        <p className="subtitle">This show was cancelled. Check back soon.</p>
      </>
    );
  } else if (state.phase === "scheduled" || state.phase === "lobby") {
    content = <Lobby state={state} />;
  } else if (state.phase === "question") {
    content =
      isEliminated || isSpectator ? (
        <SpectatorView state={state} lateJoin={isSpectator} />
      ) : (
        <QuestionView
          state={state}
          showId={showId}
          guestToken={session.guestToken}
        />
      );
  } else if (state.phase === "reveal") {
    const eliminatedHere = eliminatedAtQuestion === state.questionIndex + 1;
    content = (
      <RevealView
        state={state}
        latestAnswer={me?.latestAnswer ?? null}
        eliminatedAtQuestion={eliminatedAtQuestion}
        watching={isSpectator || (isEliminated && !eliminatedHere)}
        statusLoading={meFor !== statusKey}
      />
    );
  } else if (state.phase === "results" || state.phase === "completed") {
    content = (
      <ResultsView
        state={state}
        isEliminated={isEliminated}
        isSpectator={isSpectator}
        eliminatedAtQuestion={eliminatedAtQuestion}
      />
    );
  } else {
    content = <p className="subtitle">Loading show…</p>;
  }

  return (
    <>
      <main>{content}</main>
      {hostAudioStrip}
    </>
  );
}
