CREATE TABLE gmail_settings (
  owner TEXT PRIMARY KEY COLLATE NOCASE,
  deployment TEXT NOT NULL
);
--> statement-breakpoint
ALTER TABLE inquiries ADD COLUMN notification TEXT;
