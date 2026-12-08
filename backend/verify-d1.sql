-- Requires migration 0003; do not run against the previous remote schema.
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
(SELECT COUNT(*) FROM comment_submission_claims) AS comment_submission_claims;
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
