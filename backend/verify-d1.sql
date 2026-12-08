-- Requires migration 0007; do not run against the previous remote schema.
-- Read-only checks: do not create production activity while verifying connectivity.
SELECT 1 AS connection_ok;
SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name;
SELECT name FROM d1_migrations ORDER BY id;
SELECT (SELECT COUNT(*) FROM users) AS users,
(SELECT COUNT(*) FROM sessions) AS sessions,
(SELECT COUNT(*) FROM presentation_likes) AS presentation_likes,
(SELECT COUNT(*) FROM comments) AS comments,
(SELECT COUNT(*) FROM comment_likes) AS comment_likes,
(SELECT COUNT(*) FROM moderation_rules) AS moderation_rules,
(SELECT COUNT(*) FROM moderation_reviews) AS moderation_reviews,
(SELECT COUNT(*) FROM moderation_audit) AS moderation_audit,
(SELECT COUNT(*) FROM rate_limits) AS rate_limits,
(SELECT COUNT(*) FROM account_credentials) AS account_credentials,
(SELECT COUNT(*) FROM account_tokens) AS account_tokens,
(SELECT COUNT(*) FROM comment_submission_state) AS comment_submission_state,
(SELECT COUNT(*) FROM comment_submission_claims) AS comment_submission_claims,
(SELECT COUNT(*) FROM guest_uid_slots WHERE user_id IS NULL) AS available_guest_slots,
(SELECT COUNT(*) FROM permanent_uid_ledger) AS allocated_permanent_uids;
PRAGMA foreign_key_check;
PRAGMA index_list('users');
PRAGMA index_list('presentation_likes');
PRAGMA index_list('comment_likes');
PRAGMA index_list('comments');
EXPLAIN QUERY PLAN SELECT u.uid,u.nickname,u.avatar FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.hash='read-only-connectivity-check' AND s.expires>0 AND u.disabled=0;
EXPLAIN QUERY PLAN SELECT c.id,c.body,u.nickname,u.avatar,u.uid FROM comments c JOIN users u ON c.user_id=u.id WHERE c.presentation='lalm' AND c.visibility='public' AND c.status='approved' AND c.slide=4 ORDER BY c.created DESC LIMIT 200;

PRAGMA index_list('account_credentials');
PRAGMA index_list('comment_submission_claims');
SELECT name FROM sqlite_master WHERE type='trigger' ORDER BY name;

-- Counts only: do not expose profile/private content in connectivity checks.
SELECT COUNT(*) AS inconsistent_guest_slots FROM users u WHERE u.account_type='guest' AND NOT EXISTS(SELECT 1 FROM guest_uid_slots s WHERE s.user_id=u.id AND s.uid=u.uid);
SELECT COUNT(*) AS missing_permanent_allocations FROM users u WHERE u.account_type='permanent' AND NOT EXISTS(SELECT 1 FROM permanent_uid_ledger p WHERE p.user_id=u.id AND p.uid=u.uid AND p.status='assigned');
SELECT COUNT(*) AS invalid_tombstones FROM users WHERE account_type LIKE 'deleted_%' AND (uid IS NOT NULL OR nickname<>'' OR avatar<>'' OR disabled<>1);
PRAGMA index_list('permanent_uid_ledger');
PRAGMA index_list('guest_uid_slots');

SELECT COUNT(*) AS official_system_principals FROM users WHERE account_type='system' AND uid='00000000' AND role IS NULL AND disabled=1;
SELECT COUNT(*) AS protected_reserved_uids FROM permanent_uid_ledger WHERE uid BETWEEN '00000000' AND '00000010';
SELECT COUNT(*) AS forbidden_system_credentials FROM account_credentials c JOIN users u ON u.id=c.user_id WHERE u.account_type='system';
SELECT COUNT(*) AS forbidden_system_sessions FROM sessions s JOIN users u ON u.id=s.user_id WHERE u.account_type='system';
SELECT COUNT(*) AS unconsumed_identity_grants FROM identity_grants WHERE consumed=0;
SELECT COUNT(*) AS reused_retired_uids FROM permanent_uid_ledger l JOIN users u ON u.uid=l.uid WHERE l.status='retired';
