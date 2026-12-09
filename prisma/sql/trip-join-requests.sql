BEGIN;
CREATE TABLE IF NOT EXISTS "TripJoinRequest" (
  "tripId" TEXT NOT NULL REFERENCES "Trip"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "requesterId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "status" TEXT NOT NULL DEFAULT 'pending' CHECK ("status" IN ('pending', 'declined')),
  PRIMARY KEY ("tripId", "requesterId")
);
CREATE INDEX IF NOT EXISTS "TripJoinRequest_requesterId_idx" ON "TripJoinRequest" ("requesterId");
ALTER TABLE "TripJoinRequest" ENABLE ROW LEVEL SECURITY;
COMMIT;
