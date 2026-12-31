-- Optional, kept separate from public profiles and session payloads.
CREATE TABLE private_birthdays (
  user_id TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  birthday TEXT NOT NULL CHECK(length(birthday)=10 AND date(birthday,'+0 days') IS birthday)
);
CREATE TRIGGER erase_private_birthday AFTER UPDATE OF account_type ON users
WHEN NEW.account_type IN ('deleted_guest','deleted_permanent')
BEGIN
  DELETE FROM private_birthdays WHERE user_id=NEW.id;
END;
