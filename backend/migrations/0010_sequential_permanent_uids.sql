-- Widen the ledger CHECK. Copy every allocation, including retired UIDs.
-- A collision in the new staff range must abort the entire migration.
CREATE TABLE ledger_next(uid TEXT NOT NULL PRIMARY KEY CHECK(length(uid)=8 AND uid NOT GLOB '*[^0-9]*'),user_id TEXT,status TEXT NOT NULL CHECK(status IN ('reserved','assigned','retired')),allocated INTEGER,retired_at INTEGER,
 CHECK((status='reserved' AND user_id IS NULL AND allocated IS NULL AND uid<='00000030') OR (status IN ('assigned','retired') AND user_id IS NOT NULL AND allocated IS NOT NULL)),CHECK(status<>'retired' OR retired_at IS NOT NULL));
INSERT INTO ledger_next SELECT uid,user_id,status,allocated,retired_at FROM permanent_uid_ledger;
WITH RECURSIVE staff(n) AS (VALUES(11) UNION ALL SELECT n+1 FROM staff WHERE n<30)
INSERT INTO ledger_next(uid,status) SELECT printf('%08d',n),'reserved' FROM staff;

DROP TRIGGER public_identity_insert;
DROP TRIGGER reserve_permanent_uid;
DROP TRIGGER valid_guest_transition;
DROP TRIGGER authorize_identity_change;
DROP TRIGGER apply_identity_change;
DROP TRIGGER permanent_ledger_kept;
DROP TRIGGER permanent_ledger_transition;
DROP TRIGGER guest_upgrade;
DROP TRIGGER no_replace_allocation;
DROP TABLE permanent_uid_ledger;
ALTER TABLE ledger_next RENAME TO permanent_uid_ledger;
CREATE UNIQUE INDEX permanent_current_owner ON permanent_uid_ledger(user_id) WHERE status='assigned';
CREATE TRIGGER public_identity_insert BEFORE INSERT ON users WHEN NEW.id IS NULL OR NEW.identity_operation IS NOT NULL OR NEW.role IS NOT 'user' OR (NEW.account_type='permanent' AND (NEW.uid IS NULL OR NEW.uid<'10000000')) OR (NEW.account_type='guest' AND NEW.uid IS NULL) BEGIN SELECT RAISE(ABORT,'reserved_identity'); END;
CREATE TRIGGER reserve_permanent_uid AFTER INSERT ON users WHEN NEW.account_type='permanent' BEGIN
 INSERT INTO permanent_uid_ledger(uid,user_id,status,allocated) VALUES(NEW.uid,NEW.id,'assigned',NEW.created);
END;
CREATE TRIGGER valid_guest_transition BEFORE UPDATE ON users WHEN OLD.account_type='guest' AND (NEW.role IS NOT 'user' OR NEW.identity_operation IS NOT NULL OR (NEW.account_type='permanent' AND NEW.uid<'10000000')) BEGIN SELECT RAISE(ABORT,'reserved_identity'); END;
CREATE TRIGGER authorize_identity_change BEFORE UPDATE ON users WHEN OLD.account_type='permanent' AND (NEW.role IS NOT OLD.role OR NEW.identity_operation IS NOT OLD.identity_operation OR (NEW.account_type='permanent' AND NEW.uid IS NOT OLD.uid) OR NEW.account_type NOT IN ('permanent','deleted_permanent')) BEGIN
 SELECT CASE WHEN NEW.account_type<>'permanent' OR NOT EXISTS(
 SELECT 1 FROM identity_grants g JOIN account_credentials c ON c.user_id=g.target_user_id JOIN users actor ON actor.id=g.operator_user_id JOIN account_credentials a ON a.user_id=actor.id
 WHERE g.id=NEW.identity_operation AND g.consumed=0 AND g.target_user_id=OLD.id AND g.old_uid=OLD.uid AND g.new_uid=NEW.uid AND g.old_role=OLD.role AND g.new_role=NEW.role AND OLD.disabled=0 AND NEW.disabled=0
 AND a.email=g.access_email AND actor.disabled=0 AND actor.account_type='permanent'
 AND ((g.action='bootstrap' AND g.operator_user_id=OLD.id AND NEW.uid='00000001' AND NEW.role='owner' AND NOT EXISTS(SELECT 1 FROM users WHERE role='owner'))
 OR (g.action='assign' AND actor.role='owner' AND NEW.uid BETWEEN '00000002' AND '00000030' AND NEW.role IN ('user','moderator','admin') AND (NEW.role<>'user' OR NEW.uid=OLD.uid))))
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
CREATE TRIGGER guest_upgrade AFTER UPDATE ON users WHEN OLD.account_type='guest' AND NEW.account_type='permanent' BEGIN
 INSERT INTO permanent_uid_ledger(uid,user_id,status,allocated) VALUES(NEW.uid,NEW.id,'assigned',NEW.updated);
 UPDATE guest_uid_slots SET user_id=NULL,claimed_at=NULL WHERE user_id=NEW.id;
END;
CREATE TRIGGER no_replace_allocation BEFORE INSERT ON permanent_uid_ledger WHEN EXISTS(SELECT 1 FROM permanent_uid_ledger WHERE uid=NEW.uid) BEGIN SELECT RAISE(ABORT,'permanent_uid_retained'); END;

-- The cursor and ledger advance in the same transaction as signup/upgrade.
-- Legacy random allocations only affect the cursor when it reaches them.
CREATE TABLE permanent_uid_cursor (
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 candidate INTEGER NOT NULL CHECK(candidate BETWEEN 10000000 AND 100000000)
);
INSERT INTO permanent_uid_cursor VALUES(1,10000000);
CREATE VIEW first_unused_permanent_uid AS
 WITH RECURSIVE scan(n) AS (
   SELECT candidate FROM permanent_uid_cursor
   UNION ALL
   SELECT n+1 FROM scan WHERE n<=99999999
     AND EXISTS(SELECT 1 FROM permanent_uid_ledger WHERE uid=printf('%08d',n))
 )
 SELECT max(n) AS available FROM scan;
UPDATE permanent_uid_cursor SET candidate=(SELECT available FROM first_unused_permanent_uid);
CREATE TRIGGER advance_permanent_uid AFTER INSERT ON permanent_uid_ledger
 WHEN NEW.uid=(SELECT printf('%08d',candidate) FROM permanent_uid_cursor)
 BEGIN
   UPDATE permanent_uid_cursor SET candidate=(SELECT available FROM first_unused_permanent_uid);
 END;
