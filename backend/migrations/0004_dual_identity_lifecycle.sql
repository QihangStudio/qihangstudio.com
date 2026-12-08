-- Rebuild only the identity row constraint; preserve every immutable ID and FK.
-- Foreign keys use NO ACTION, so D1 can defer them through this atomic migration.
PRAGMA defer_foreign_keys=ON;
CREATE TABLE permanent_uid_ledger(uid TEXT NOT NULL PRIMARY KEY CHECK(length(uid)=8 AND uid NOT GLOB '*[^0-9]*'), user_id TEXT NOT NULL UNIQUE, allocated INTEGER NOT NULL);
CREATE TABLE users_next(
 id TEXT NOT NULL PRIMARY KEY, uid TEXT UNIQUE, nickname TEXT NOT NULL, avatar TEXT NOT NULL,
 disabled INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, updated INTEGER NOT NULL,
 account_type TEXT NOT NULL CHECK(account_type IN ('guest','permanent','deleted_guest','deleted_permanent')),
 last_activity INTEGER, expires INTEGER,
 CHECK((account_type='guest' AND uid IS NOT NULL AND length(uid)=4 AND uid NOT GLOB '*[^0-9]*' AND expires IS NOT NULL AND last_activity IS NOT NULL)
 OR (account_type='permanent' AND uid IS NOT NULL AND length(uid)=8 AND uid NOT GLOB '*[^0-9]*' AND expires IS NULL)
 OR (account_type IN ('deleted_guest','deleted_permanent') AND uid IS NULL AND disabled=1))
);
INSERT INTO users_next
 SELECT u.id,CASE WHEN a.user_id IS NOT NULL THEN u.uid ELSE printf('%04d',ROW_NUMBER() OVER(PARTITION BY a.user_id IS NOT NULL ORDER BY u.created,u.id)-1) END,
 u.nickname,u.avatar,u.disabled,u.created,u.updated,CASE WHEN a.user_id IS NOT NULL THEN 'permanent' ELSE 'guest' END,
 u.updated,CASE WHEN a.user_id IS NULL THEN u.updated+259200 ELSE NULL END
 FROM users u LEFT JOIN account_credentials a ON a.user_id=u.id;
INSERT INTO permanent_uid_ledger SELECT uid,id,created FROM users_next WHERE account_type='permanent';
DROP TABLE users;
ALTER TABLE users_next RENAME TO users;
CREATE INDEX guest_expiration ON users(account_type,expires);
CREATE TABLE guest_uid_slots(uid TEXT NOT NULL PRIMARY KEY CHECK(length(uid)=4 AND uid NOT GLOB '*[^0-9]*'),user_id TEXT UNIQUE REFERENCES users(id),claimed_at INTEGER);
WITH RECURSIVE numbers(n) AS(SELECT 0 UNION ALL SELECT n+1 FROM numbers WHERE n<9999)
 INSERT INTO guest_uid_slots(uid) SELECT printf('%04d',n) FROM numbers;
INSERT OR REPLACE INTO guest_uid_slots SELECT uid,id,created FROM users WHERE account_type='guest';
CREATE TRIGGER immutable_user_id BEFORE UPDATE OF id ON users WHEN NEW.id<>OLD.id BEGIN SELECT RAISE(ABORT,'immutable_user_id'); END;
CREATE TRIGGER reserve_guest_uid AFTER INSERT ON users WHEN NEW.account_type='guest' BEGIN
 UPDATE guest_uid_slots SET user_id=NEW.id,claimed_at=NEW.created WHERE uid=NEW.uid AND user_id IS NULL;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM guest_uid_slots WHERE uid=NEW.uid AND user_id=NEW.id) THEN RAISE(ABORT,'guest_uid_conflict') END;
END;
CREATE TRIGGER reserve_permanent_uid AFTER INSERT ON users WHEN NEW.account_type='permanent' BEGIN
 INSERT INTO permanent_uid_ledger VALUES(NEW.uid,NEW.id,NEW.created);
END;
CREATE TRIGGER stable_permanent_uid BEFORE UPDATE ON users WHEN OLD.account_type='permanent' AND (NEW.account_type NOT IN ('permanent','deleted_permanent') OR (NEW.account_type='permanent' AND NEW.uid<>OLD.uid)) BEGIN SELECT RAISE(ABORT,'immutable_permanent_uid'); END;
CREATE TRIGGER stable_guest_uid BEFORE UPDATE ON users WHEN OLD.account_type='guest' AND NEW.account_type='guest' AND NEW.uid<>OLD.uid BEGIN SELECT RAISE(ABORT,'immutable_guest_uid'); END;
CREATE TRIGGER never_restore_deleted BEFORE UPDATE ON users WHEN OLD.account_type LIKE 'deleted_%' BEGIN SELECT RAISE(ABORT,'identity_deleted'); END;
CREATE TRIGGER guest_upgrade AFTER UPDATE ON users WHEN OLD.account_type='guest' AND NEW.account_type='permanent' BEGIN
 INSERT INTO permanent_uid_ledger VALUES(NEW.uid,NEW.id,NEW.updated);
 UPDATE guest_uid_slots SET user_id=NULL,claimed_at=NULL WHERE user_id=NEW.id;
END;
CREATE TRIGGER guest_anonymize AFTER UPDATE ON users WHEN OLD.account_type='guest' AND NEW.account_type='deleted_guest' BEGIN
 DELETE FROM sessions WHERE user_id=NEW.id;
 DELETE FROM account_tokens WHERE user_id=NEW.id;
 DELETE FROM presentation_likes WHERE user_id=NEW.id;
 DELETE FROM comment_likes WHERE user_id=NEW.id OR comment_id IN(SELECT id FROM comments WHERE user_id=NEW.id AND visibility='private');
 DELETE FROM comments WHERE user_id=NEW.id AND visibility='private';
 DELETE FROM moderation_reviews WHERE user_id=NEW.id;
 DELETE FROM comment_submission_claims WHERE user_id=NEW.id;
 DELETE FROM comment_submission_state WHERE user_id=NEW.id;
 UPDATE guest_uid_slots SET user_id=NULL,claimed_at=NULL WHERE user_id=NEW.id;
END;
PRAGMA defer_foreign_keys=OFF;
