-- Aggregate share actions, not verified deliveries. No recipients or raw user IDs.
CREATE TABLE presentation_share_totals(presentation TEXT PRIMARY KEY, count INTEGER NOT NULL DEFAULT 0 CHECK(count>=0), updated INTEGER NOT NULL);
CREATE TABLE presentation_share_claims(presentation TEXT NOT NULL, actor_hash TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(presentation,actor_hash));
CREATE INDEX presentation_share_claim_expiry ON presentation_share_claims(created);
CREATE TRIGGER count_presentation_share AFTER INSERT ON presentation_share_claims BEGIN
 INSERT INTO presentation_share_totals(presentation,count,updated) VALUES(NEW.presentation,1,NEW.created)
 ON CONFLICT(presentation) DO UPDATE SET count=count+1,updated=NEW.created;
END;
