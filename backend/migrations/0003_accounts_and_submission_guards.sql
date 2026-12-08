-- Additive: existing users, UIDs, sessions and content are preserved.
CREATE TABLE account_credentials(user_id TEXT PRIMARY KEY REFERENCES users(id), email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, verified_at INTEGER NOT NULL);
CREATE TABLE account_tokens(hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, email TEXT NOT NULL, purpose TEXT NOT NULL CHECK(purpose IN ('signup','upgrade','reset')), password_hash TEXT, profile_json TEXT, consumed TEXT, expires INTEGER NOT NULL, created INTEGER NOT NULL);
CREATE INDEX account_token_expiry ON account_tokens(expires);
CREATE INDEX account_token_owner ON account_tokens(user_id,purpose);
DROP INDEX comment_duplicates;
CREATE INDEX comment_duplicates ON comments(user_id,presentation,created);
CREATE INDEX comment_activity ON comments(user_id,created);
CREATE TABLE comment_submission_state(user_id TEXT PRIMARY KEY REFERENCES users(id), blocked_until INTEGER NOT NULL);
CREATE TABLE comment_submission_claims(id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), presentation TEXT NOT NULL, fingerprint TEXT NOT NULL, created INTEGER NOT NULL, minimum INTEGER NOT NULL, short_window INTEGER NOT NULL, short_count INTEGER NOT NULL, short_wait INTEGER NOT NULL, long_window INTEGER NOT NULL, long_count INTEGER NOT NULL, long_wait INTEGER NOT NULL, duplicate_window INTEGER NOT NULL);
CREATE INDEX submission_duplicates ON comment_submission_claims(user_id,presentation,fingerprint,created);
CREATE TRIGGER submission_guard BEFORE INSERT ON comment_submission_claims BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM comment_submission_claims WHERE user_id=NEW.user_id AND presentation=NEW.presentation AND fingerprint=NEW.fingerprint AND created>NEW.created-NEW.duplicate_window) THEN RAISE(ABORT,'comment_duplicate') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM comment_submission_state WHERE user_id=NEW.user_id AND blocked_until>NEW.created) THEN RAISE(ABORT,'comment_cooldown') END;
END;
CREATE TRIGGER submission_state AFTER INSERT ON comment_submission_claims BEGIN
 INSERT INTO comment_submission_state(user_id,blocked_until) VALUES(NEW.user_id, NEW.created + MAX(NEW.minimum,
 CASE WHEN (SELECT COUNT(*) FROM comments WHERE user_id=NEW.user_id AND created>NEW.created-NEW.short_window)>=NEW.short_count-1 THEN NEW.short_wait ELSE 0 END,
 CASE WHEN (SELECT COUNT(*) FROM comments WHERE user_id=NEW.user_id AND created>NEW.created-NEW.long_window)>=NEW.long_count-1 THEN NEW.long_wait ELSE 0 END))
 ON CONFLICT(user_id) DO UPDATE SET blocked_until=excluded.blocked_until;
END;
-- Every new comment must belong to the same atomic batch as its accepted claim.
CREATE TRIGGER comment_requires_claim BEFORE INSERT ON comments BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM comment_submission_claims WHERE id=NEW.id AND user_id=NEW.user_id AND presentation=NEW.presentation AND fingerprint=NEW.fingerprint AND created=NEW.created) THEN RAISE(ABORT,'comment_missing_claim') END;
END;
