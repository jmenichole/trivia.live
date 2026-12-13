-- Fairness fixes: keep answers and player identities off the public show row.

-- 1. Private runtime state. Only the service role (show runner, API routes)
--    can read it: RLS is on and there are no policies.
CREATE TABLE show_runtime (
  show_id UUID PRIMARY KEY REFERENCES shows(id) ON DELETE CASCADE,
  state JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE show_runtime ENABLE ROW LEVEL SECURITY;

-- Move any full runtime state already stored on shows into the private table.
INSERT INTO show_runtime (show_id, state)
SELECT id, current_state FROM shows WHERE current_state ? 'showId'
ON CONFLICT (show_id) DO NOTHING;

-- shows.current_state now holds only the public state (see toPublicState);
-- the runner rewrites it on its next persist.
UPDATE shows SET current_state = '{}' WHERE current_state ? 'questions';

COMMENT ON COLUMN shows.current_state IS
  'Public show state only (PublicShowState): current question, no answers, no participants';

-- 2. Questions and sets were readable by anyone with the anon key, answers
--    included. Lock them to the service role.
ALTER TABLE question_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;

-- 3. Players who join after the first question starts only spectate.
ALTER TABLE show_participants
  ADD COLUMN spectator BOOLEAN NOT NULL DEFAULT false;
