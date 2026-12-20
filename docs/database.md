# SQLite foundation

The active library store uses IndexedDB in the browser and in Tauri's WebView. Preferences use localStorage. This document describes the existing schema and migration contract for a future SQLite adapter. Enable `PRAGMA foreign_keys = ON` on each SQLite connection before running migrations.

## Fresh database

Open an empty SQLite database through the selected platform adapter and call `migrateDatabase(connection)` from `src/services/database/migrations.ts`. The adapter implements `SqliteConnection`, including a transaction that rolls back on rejection, and reads/writes SQLite `PRAGMA user_version`. Migration 1 creates the schema. `docs/schema.sql` is the readable, cumulative SQL equivalent for inspection and manual setup; the application migration runner uses the versioned TypeScript registry.

The schema and the current IndexedDB store start with an empty library. The IndexedDB upgrade removes preview records from older app versions.

## Schema mapping

- Papers contain scalar bibliographic and reading fields; imported file metadata is retained, while file bytes remain the responsibility of a later platform file adapter. `file_path` is omitted because no such field exists in `Paper`.
- Authors and keyword/method terms are child rows with `ordinal` columns to preserve arrays.
- Annotations represent both highlights and standalone notes through the existing `quote` (empty for a note), `note`, and color fields.
- Conversation paper links, messages, and message sources have ordinals to preserve all domain arrays.
- Preferences use one constrained singleton row and match the existing `Preferences` model.
- Deleting a paper cascades its authors, terms, annotations, links, and cited source rows. Deleting a collection unassigns its papers. Deleting a conversation cascades messages and links; deleting a message cascades source references.

## Future migrations

Add each schema change as the next integer in `migrations`, with ordered SQL statements. Keep `schema.sql` updated to the cumulative schema. The runner rejects databases newer than the app, rejects gaps, and applies each migration's DDL and `user_version` update in the same transaction. SQLite DDL is transactional; the platform adapter must provide real transaction semantics. Never edit an already released migration: add a new version instead. Data transforms and destructive changes require explicit migration steps, backup/recovery behavior, and review before release.

The adapter/platform choice remains open (for example, browser SQLite, Tauri, or Capacitor). Once selected, its connection lifecycle, transaction API, foreign-key enforcement, and database location should be reviewed before implementing a `DataStore` or switching `src/services/index.ts`.
