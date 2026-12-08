PRAGMA defer_foreign_keys=ON;
DROP TRIGGER active_comment_author;
DROP TRIGGER active_presentation_like;
DROP TRIGGER active_comment_like;
CREATE TABLE users_next(
 id TEXT NOT NULL PRIMARY KEY, uid TEXT UNIQUE, nickname TEXT NOT NULL, avatar TEXT NOT NULL,
 disabled INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL, updated INTEGER NOT NULL,
 account_type TEXT NOT NULL CHECK(account_type IN ('guest','permanent','system','deleted_guest','deleted_permanent')),
 last_activity INTEGER, expires INTEGER,
 role TEXT DEFAULT 'user' CHECK(role IN ('user','moderator','admin','owner')),
 identity_operation TEXT,
 CHECK((account_type='guest' AND role='user' AND uid IS NOT NULL AND length(uid)=4 AND uid NOT GLOB '*[^0-9]*' AND expires IS NOT NULL AND last_activity IS NOT NULL)
 OR (account_type='permanent' AND role IS NOT NULL AND uid IS NOT NULL AND length(uid)=8 AND uid NOT GLOB '*[^0-9]*' AND expires IS NULL)
 OR (account_type='system' AND uid='00000000' AND nickname='Qihang Studio' AND role IS NULL AND disabled=1 AND expires IS NULL)
 OR (account_type IN ('deleted_guest','deleted_permanent') AND uid IS NULL AND disabled=1))
);
INSERT INTO users_next(id,uid,nickname,avatar,disabled,created,updated,account_type,last_activity,expires,role)
 SELECT id,uid,nickname,avatar,disabled,created,updated,account_type,last_activity,expires,'user' FROM users;
DROP TABLE users;
ALTER TABLE users_next RENAME TO users;
CREATE INDEX guest_expiration ON users(account_type,expires);
CREATE TABLE ledger_next(uid TEXT NOT NULL PRIMARY KEY CHECK(length(uid)=8 AND uid NOT GLOB '*[^0-9]*'),user_id TEXT,status TEXT NOT NULL CHECK(status IN ('reserved','assigned','retired')),allocated INTEGER,retired_at INTEGER,
 CHECK((status='reserved' AND user_id IS NULL AND allocated IS NULL AND uid<='00000010') OR (status IN ('assigned','retired') AND user_id IS NOT NULL AND allocated IS NOT NULL)),CHECK(status<>'retired' OR retired_at IS NOT NULL));
INSERT INTO ledger_next SELECT uid,user_id,'assigned',allocated,NULL FROM permanent_uid_ledger;
DROP TABLE permanent_uid_ledger;
ALTER TABLE ledger_next RENAME TO permanent_uid_ledger;
CREATE UNIQUE INDEX permanent_current_owner ON permanent_uid_ledger(user_id) WHERE status='assigned';
-- A collision with a pre-launch regular UID aborts the migration, never overwrites it.
WITH RECURSIVE reserved(n) AS(SELECT 0 UNION ALL SELECT n+1 FROM reserved WHERE n<10)
 INSERT INTO permanent_uid_ledger(uid,status) SELECT printf('%08d',n),'reserved' FROM reserved;
INSERT INTO users(id,uid,nickname,avatar,disabled,created,updated,account_type,role) VALUES('16055845-3189-4153-9468-da059980f2e5','00000000','Qihang Studio','12-periwinkle-star',1,unixepoch(),unixepoch(),'system',NULL);
UPDATE permanent_uid_ledger SET user_id='16055845-3189-4153-9468-da059980f2e5',status='assigned',allocated=unixepoch() WHERE uid='00000000';
CREATE TABLE identity_grants(id TEXT PRIMARY KEY,target_user_id TEXT NOT NULL REFERENCES users(id),old_uid TEXT NOT NULL,new_uid TEXT NOT NULL,old_role TEXT NOT NULL,new_role TEXT NOT NULL CHECK(new_role IN ('user','moderator','admin','owner')),operator_user_id TEXT NOT NULL REFERENCES users(id),access_email TEXT NOT NULL,action TEXT NOT NULL CHECK(action IN ('bootstrap','assign')),created INTEGER NOT NULL,consumed INTEGER NOT NULL DEFAULT 0 CHECK(consumed IN (0,1)));
CREATE INDEX identity_grant_target ON identity_grants(target_user_id,created);
CREATE TABLE official_actions(id TEXT PRIMARY KEY,comment_id TEXT NOT NULL REFERENCES comments(id) DEFERRABLE INITIALLY DEFERRED,operator_user_id TEXT NOT NULL REFERENCES users(id),access_email TEXT NOT NULL,action TEXT NOT NULL CHECK(action IN ('create','edit','approved','removed')),created INTEGER NOT NULL);
CREATE INDEX official_comment_audit ON official_actions(comment_id,created);
CREATE TRIGGER immutable_user_id BEFORE UPDATE OF id ON users WHEN NEW.id<>OLD.id BEGIN SELECT RAISE(ABORT,'immutable_user_id'); END;
CREATE TRIGGER identity_kept BEFORE DELETE ON users BEGIN SELECT RAISE(ABORT,'identity_tombstone_required'); END;
CREATE TRIGGER no_new_system BEFORE INSERT ON users WHEN NEW.account_type='system' BEGIN SELECT RAISE(ABORT,'system_identity_fixed'); END;
CREATE TRIGGER system_fixed BEFORE UPDATE ON users WHEN OLD.account_type='system' OR NEW.account_type='system' BEGIN SELECT RAISE(ABORT,'system_identity_fixed'); END;
CREATE TRIGGER public_identity_insert BEFORE INSERT ON users WHEN NEW.id IS NULL OR NEW.identity_operation IS NOT NULL OR NEW.role IS NOT 'user' OR (NEW.account_type='permanent' AND (NEW.uid IS NULL OR NEW.uid<'00000011')) OR (NEW.account_type='guest' AND NEW.uid IS NULL) BEGIN SELECT RAISE(ABORT,'reserved_identity'); END;
CREATE TRIGGER active_uid_update BEFORE UPDATE ON users WHEN NEW.account_type IN ('guest','permanent') AND NEW.uid IS NULL BEGIN SELECT RAISE(ABORT,'invalid_identity'); END;
CREATE TRIGGER reserve_guest_uid AFTER INSERT ON users WHEN NEW.account_type='guest' BEGIN
 UPDATE guest_uid_slots SET user_id=NEW.id,claimed_at=NEW.created WHERE uid=NEW.uid AND user_id IS NULL;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM guest_uid_slots WHERE uid=NEW.uid AND user_id=NEW.id) THEN RAISE(ABORT,'guest_uid_conflict') END;
END;
CREATE TRIGGER reserve_permanent_uid AFTER INSERT ON users WHEN NEW.account_type='permanent' BEGIN
 INSERT INTO permanent_uid_ledger(uid,user_id,status,allocated) VALUES(NEW.uid,NEW.id,'assigned',NEW.created);
END;
CREATE TRIGGER stable_guest_uid BEFORE UPDATE ON users WHEN OLD.account_type='guest' AND NEW.account_type='guest' AND NEW.uid<>OLD.uid BEGIN SELECT RAISE(ABORT,'immutable_guest_uid'); END;
CREATE TRIGGER never_restore_deleted BEFORE UPDATE ON users WHEN OLD.account_type LIKE 'deleted_%' BEGIN SELECT RAISE(ABORT,'identity_deleted'); END;
CREATE TRIGGER valid_guest_transition BEFORE UPDATE ON users WHEN OLD.account_type='guest' AND (NEW.role IS NOT 'user' OR NEW.identity_operation IS NOT NULL OR (NEW.account_type='permanent' AND NEW.uid<'00000011')) BEGIN SELECT RAISE(ABORT,'reserved_identity'); END;
CREATE TRIGGER authorize_identity_change BEFORE UPDATE ON users WHEN OLD.account_type='permanent' AND (NEW.role IS NOT OLD.role OR NEW.identity_operation IS NOT OLD.identity_operation OR (NEW.account_type='permanent' AND NEW.uid IS NOT OLD.uid) OR NEW.account_type NOT IN ('permanent','deleted_permanent')) BEGIN
 SELECT CASE WHEN NEW.account_type<>'permanent' OR NOT EXISTS(
 SELECT 1 FROM identity_grants g JOIN account_credentials c ON c.user_id=g.target_user_id JOIN users actor ON actor.id=g.operator_user_id JOIN account_credentials a ON a.user_id=actor.id
 WHERE g.id=NEW.identity_operation AND g.consumed=0 AND g.target_user_id=OLD.id AND g.old_uid=OLD.uid AND g.new_uid=NEW.uid AND g.old_role=OLD.role AND g.new_role=NEW.role AND OLD.disabled=0 AND NEW.disabled=0
 AND a.email=g.access_email AND actor.disabled=0 AND actor.account_type='permanent'
 AND ((g.action='bootstrap' AND g.operator_user_id=OLD.id AND NEW.uid='00000001' AND NEW.role='owner' AND NOT EXISTS(SELECT 1 FROM users WHERE role='owner'))
 OR (g.action='assign' AND actor.role='owner' AND NEW.uid BETWEEN '00000002' AND '00000010' AND NEW.role IN ('user','moderator','admin') AND (NEW.role<>'user' OR NEW.uid=OLD.uid))))
 THEN RAISE(ABORT,'privileged_identity_required') END;
END;
CREATE TRIGGER apply_identity_change AFTER UPDATE ON users WHEN OLD.account_type='permanent' AND NEW.account_type='permanent' AND (NEW.role IS NOT OLD.role OR NEW.uid IS NOT OLD.uid OR NEW.identity_operation IS NOT OLD.identity_operation) BEGIN
 UPDATE permanent_uid_ledger SET status='retired',retired_at=NEW.updated WHERE uid=OLD.uid AND user_id=OLD.id AND status='assigned' AND OLD.uid<>NEW.uid;
 UPDATE permanent_uid_ledger SET user_id=NEW.id,status='assigned',allocated=NEW.updated WHERE uid=NEW.uid AND status='reserved' AND OLD.uid<>NEW.uid;
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM permanent_uid_ledger WHERE uid=NEW.uid AND user_id=NEW.id AND status='assigned') THEN RAISE(ABORT,'reserved_uid_used') END;
 UPDATE identity_grants SET consumed=1 WHERE id=NEW.identity_operation;
END;
CREATE TRIGGER permanent_ledger_kept BEFORE DELETE ON permanent_uid_ledger BEGIN SELECT RAISE(ABORT,'permanent_uid_retained'); END;
CREATE TRIGGER permanent_ledger_transition BEFORE UPDATE ON permanent_uid_ledger BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM identity_grants g JOIN users u ON u.id=g.target_user_id WHERE g.id=u.identity_operation AND g.consumed=0 AND u.role=g.new_role AND u.uid=g.new_uid
 AND ((OLD.status='reserved' AND NEW.status='assigned' AND OLD.uid=NEW.uid AND NEW.uid=g.new_uid AND NEW.user_id=g.target_user_id AND NEW.allocated IS NOT NULL AND NEW.retired_at IS NULL)
 OR (OLD.status='assigned' AND NEW.status='retired' AND OLD.uid=NEW.uid AND OLD.uid=g.old_uid AND OLD.user_id=g.target_user_id AND NEW.user_id=OLD.user_id AND NEW.allocated=OLD.allocated AND NEW.retired_at IS NOT NULL))) THEN RAISE(ABORT,'permanent_uid_immutable') END;
END;
CREATE TRIGGER grant_immutable BEFORE UPDATE ON identity_grants WHEN OLD.consumed<>0 OR NEW.consumed<>1 OR NEW.id<>OLD.id OR NEW.target_user_id<>OLD.target_user_id OR NEW.old_uid<>OLD.old_uid OR NEW.new_uid<>OLD.new_uid OR NEW.old_role<>OLD.old_role OR NEW.new_role<>OLD.new_role OR NEW.operator_user_id<>OLD.operator_user_id OR NEW.access_email<>OLD.access_email OR NEW.action<>OLD.action OR NEW.created<>OLD.created BEGIN SELECT RAISE(ABORT,'audit_immutable'); END;
CREATE TRIGGER grant_kept BEFORE DELETE ON identity_grants BEGIN SELECT RAISE(ABORT,'audit_immutable'); END;
CREATE TRIGGER official_audit_kept BEFORE DELETE ON official_actions BEGIN SELECT RAISE(ABORT,'audit_immutable'); END;
CREATE TRIGGER official_audit_fixed BEFORE UPDATE ON official_actions BEGIN SELECT RAISE(ABORT,'audit_immutable'); END;
CREATE TRIGGER official_operator BEFORE INSERT ON official_actions BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM users u JOIN account_credentials c ON c.user_id=u.id WHERE u.id=NEW.operator_user_id AND u.account_type='permanent' AND u.disabled=0 AND u.role='owner' AND c.email=NEW.access_email) THEN RAISE(ABORT,'privileged_identity_required') END;
END;
CREATE TRIGGER human_sessions BEFORE INSERT ON sessions BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND account_type IN ('guest','permanent') AND disabled=0) THEN RAISE(ABORT,'system_non_login') END;
END;
CREATE TRIGGER human_credentials BEFORE INSERT ON account_credentials BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND account_type='permanent' AND disabled=0) THEN RAISE(ABORT,'system_non_login') END;
END;
CREATE TRIGGER fixed_credential_owner BEFORE UPDATE OF user_id ON account_credentials WHEN NEW.user_id<>OLD.user_id BEGIN SELECT RAISE(ABORT,'credential_owner_fixed'); END;
CREATE TRIGGER guest_upgrade AFTER UPDATE ON users WHEN OLD.account_type='guest' AND NEW.account_type='permanent' BEGIN
 INSERT INTO permanent_uid_ledger(uid,user_id,status,allocated) VALUES(NEW.uid,NEW.id,'assigned',NEW.updated);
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
CREATE TRIGGER active_comment_author BEFORE INSERT ON comment_submission_claims BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND ((disabled=0 AND (account_type='permanent' OR (account_type='guest' AND expires>NEW.created))) OR (account_type='system' AND uid='00000000' AND EXISTS(SELECT 1 FROM official_actions a WHERE a.comment_id=NEW.id AND a.action='create')))) THEN RAISE(ABORT,'identity_expired') END;
END;
CREATE TRIGGER active_presentation_like BEFORE INSERT ON presentation_likes BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND disabled=0 AND (account_type='permanent' OR (account_type='guest' AND expires>NEW.created))) THEN RAISE(ABORT,'identity_expired') END;
END;
CREATE TRIGGER active_comment_like BEFORE INSERT ON comment_likes BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND disabled=0 AND (account_type='permanent' OR (account_type='guest' AND expires>NEW.created))) THEN RAISE(ABORT,'identity_expired') END;
END;

PRAGMA defer_foreign_keys=OFF;
CREATE TRIGGER fixed_session_owner BEFORE UPDATE OF user_id ON sessions WHEN NEW.user_id<>OLD.user_id BEGIN SELECT RAISE(ABORT,'session_owner_fixed'); END;
CREATE TRIGGER fixed_comment_author BEFORE UPDATE OF user_id ON comments WHEN NEW.user_id<>OLD.user_id BEGIN SELECT RAISE(ABORT,'comment_author_fixed'); END;
CREATE TRIGGER no_replace_allocation BEFORE INSERT ON permanent_uid_ledger WHEN EXISTS(SELECT 1 FROM permanent_uid_ledger WHERE uid=NEW.uid) BEGIN SELECT RAISE(ABORT,'permanent_uid_retained'); END;
CREATE TRIGGER no_replace_identity BEFORE INSERT ON users WHEN EXISTS(SELECT 1 FROM users WHERE id=NEW.id) BEGIN SELECT RAISE(ABORT,'immutable_user_id'); END;
