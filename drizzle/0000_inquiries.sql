CREATE TABLE inquiries (
  id INTEGER PRIMARY KEY,
  request_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  email TEXT NOT NULL COLLATE NOCASE,
  topic TEXT NOT NULL,
  message TEXT NOT NULL,
  received_at INTEGER NOT NULL DEFAULT (unixepoch())
);
--> statement-breakpoint
CREATE INDEX inquiries_recent ON inquiries (email, received_at);
