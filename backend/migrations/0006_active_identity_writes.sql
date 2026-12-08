CREATE TRIGGER active_comment_author BEFORE INSERT ON comment_submission_claims BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND disabled=0 AND (account_type='permanent' OR (account_type='guest' AND expires>NEW.created))) THEN RAISE(ABORT,'identity_expired') END;
END;
CREATE TRIGGER active_presentation_like BEFORE INSERT ON presentation_likes BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND disabled=0 AND (account_type='permanent' OR (account_type='guest' AND expires>NEW.created))) THEN RAISE(ABORT,'identity_expired') END;
END;
CREATE TRIGGER active_comment_like BEFORE INSERT ON comment_likes BEGIN
 SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM users WHERE id=NEW.user_id AND disabled=0 AND (account_type='permanent' OR (account_type='guest' AND expires>NEW.created))) THEN RAISE(ABORT,'identity_expired') END;
END;
