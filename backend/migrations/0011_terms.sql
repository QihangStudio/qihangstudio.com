-- Dates printed in the manuscript are not authorization to publish.
CREATE TABLE policy_versions(
 id TEXT PRIMARY KEY NOT NULL,
 policy_type TEXT NOT NULL,
 version TEXT NOT NULL,
 published_at INTEGER,
 effective_at INTEGER,
 content_hash TEXT NOT NULL CHECK(length(content_hash)=64 AND content_hash NOT GLOB '*[^0-9a-f]*'),
 status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
 requires_reacceptance INTEGER NOT NULL DEFAULT 0 CHECK(requires_reacceptance IN (0,1)),
 created_at INTEGER NOT NULL DEFAULT (unixepoch()),
 UNIQUE(policy_type,version),
 UNIQUE(policy_type,effective_at),
 CHECK(status='draft' OR (published_at IS NOT NULL AND effective_at IS NOT NULL AND effective_at>=published_at))
);
INSERT INTO policy_versions(id,policy_type,version,content_hash,requires_reacceptance)
 VALUES('terms:1.0','terms','1.0','3c3fb6a49272445d993c86bf27072df9351e00e201d230b26ac16fdc27022479',1);

CREATE VIEW current_terms AS SELECT * FROM policy_versions
 WHERE policy_type='terms' AND status='published' AND published_at<=unixepoch() AND effective_at<=unixepoch()
 ORDER BY effective_at DESC LIMIT 1;

CREATE TRIGGER policy_frozen BEFORE UPDATE ON policy_versions
 WHEN OLD.status<>'draft' AND NOT (
  OLD.status='published' AND NEW.status='archived' AND OLD.id=NEW.id AND OLD.policy_type=NEW.policy_type
  AND OLD.version=NEW.version AND OLD.content_hash=NEW.content_hash AND OLD.created_at=NEW.created_at
  AND OLD.published_at=NEW.published_at AND OLD.effective_at=NEW.effective_at
  AND OLD.requires_reacceptance=NEW.requires_reacceptance AND EXISTS(SELECT 1 FROM current_terms WHERE effective_at>OLD.effective_at))
 BEGIN SELECT RAISE(ABORT,'immutable_policy'); END;
CREATE TRIGGER policy_kept BEFORE DELETE ON policy_versions WHEN OLD.status<>'draft'
 BEGIN SELECT RAISE(ABORT,'immutable_policy'); END;
CREATE TRIGGER policy_no_replace BEFORE INSERT ON policy_versions WHEN EXISTS(
 SELECT 1 FROM policy_versions WHERE id=NEW.id OR (policy_type=NEW.policy_type AND (version=NEW.version OR effective_at=NEW.effective_at)))
 BEGIN SELECT RAISE(ABORT,'immutable_policy'); END;

-- users.id is stable across upgrades and changes of public UID.
CREATE TABLE user_policy_acceptances(
 id INTEGER PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES users(id),
 policy_version_id TEXT NOT NULL REFERENCES policy_versions(id),
 accepted_at INTEGER NOT NULL DEFAULT (unixepoch()),
 locale TEXT NOT NULL CHECK(locale IN ('en','zh-CN','fr','ja')),
 UNIQUE(user_id,policy_version_id)
);
CREATE INDEX policy_acceptance_lookup ON user_policy_acceptances(policy_version_id,accepted_at);
CREATE TRIGGER acceptance_current BEFORE INSERT ON user_policy_acceptances
 WHEN NOT EXISTS(SELECT 1 FROM current_terms WHERE id=NEW.policy_version_id)
 BEGIN SELECT RAISE(ABORT,'termsChanged'); END;
CREATE TRIGGER acceptance_immutable BEFORE UPDATE ON user_policy_acceptances BEGIN SELECT RAISE(ABORT,'immutable_acceptance'); END;
CREATE TRIGGER acceptance_kept BEFORE DELETE ON user_policy_acceptances BEGIN SELECT RAISE(ABORT,'immutable_acceptance'); END;

-- Read model for a future, separately authorized administrative interface.
CREATE VIEW policy_history AS
 SELECT p.*, CASE
   WHEN p.status='draft' THEN 'draft'
   WHEN p.status='archived' THEN 'archived'
   WHEN p.published_at>unixepoch() THEN 'scheduled'
   WHEN p.effective_at>unixepoch() THEN 'published'
   WHEN EXISTS(SELECT 1 FROM policy_versions n WHERE n.policy_type=p.policy_type
    AND n.status='published' AND n.effective_at>p.effective_at AND n.effective_at<=unixepoch()) THEN 'archived'
   ELSE 'effective' END AS phase
 FROM policy_versions p;
CREATE VIEW policy_acceptance_history AS
 SELECT a.user_id,u.uid,p.policy_type,p.version,p.content_hash,a.accepted_at,a.locale
 FROM user_policy_acceptances a JOIN users u ON u.id=a.user_id
 JOIN policy_versions p ON p.id=a.policy_version_id;

CREATE TRIGGER acceptance_no_replace BEFORE INSERT ON user_policy_acceptances
 WHEN EXISTS(SELECT 1 FROM user_policy_acceptances WHERE id=NEW.id)
 BEGIN SELECT RAISE(ABORT,'immutable_acceptance'); END;
CREATE TRIGGER acceptance_once BEFORE INSERT ON user_policy_acceptances
 WHEN EXISTS(SELECT 1 FROM user_policy_acceptances WHERE user_id=NEW.user_id AND policy_version_id=NEW.policy_version_id)
 BEGIN SELECT RAISE(IGNORE); END;
CREATE TRIGGER policy_draft_no_collision BEFORE UPDATE ON policy_versions
 WHEN OLD.status='draft' AND EXISTS(SELECT 1 FROM policy_versions p WHERE p.id<>OLD.id AND
  (p.id=NEW.id OR (p.policy_type=NEW.policy_type AND (p.version=NEW.version OR p.effective_at=NEW.effective_at))))
 BEGIN SELECT RAISE(ABORT,'immutable_policy'); END;
