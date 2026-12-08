-- Fails safely if historical duplicates need an explicit administrator cleanup.
DROP INDEX comment_duplicates;
CREATE UNIQUE INDEX comment_duplicates ON comments(user_id,fingerprint);
