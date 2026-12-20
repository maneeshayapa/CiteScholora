/** Minimal SQLite boundary. A platform adapter supplies these operations later. */
export interface SqliteConnection {
  execute(sql: string): Promise<void>
  getUserVersion(): Promise<number>
  setUserVersion(version: number): Promise<void>
  transaction<T>(work: () => Promise<T>): Promise<T>
}

export interface Migration {
  version: number
  description: string
  statements: readonly string[]
}

/**
 * Versioned schema changes. Keep schema.sql in sync with the cumulative result.
 * Migrations are applied in order, each with its version update in one transaction.
 */
export const migrations: readonly Migration[] = [
  {
    version: 1,
    description: 'Initial CiteScholora schema',
    statements: [
      `CREATE TABLE collections (id TEXT PRIMARY KEY, name TEXT NOT NULL, color TEXT NOT NULL CHECK (color IN ('indigo','teal','rose','amber','sky')));`,
      `CREATE TABLE papers (id TEXT PRIMARY KEY, title TEXT NOT NULL, year INTEGER, venue TEXT NOT NULL, type TEXT NOT NULL CHECK (type IN ('journal','conference','preprint','thesis','unknown')), volume TEXT, issue TEXT, pages TEXT, doi TEXT, abstract TEXT NOT NULL, sample_size TEXT, collection_id TEXT REFERENCES collections(id) ON DELETE SET NULL, status TEXT NOT NULL CHECK (status IN ('unread','reading','read')), favourite INTEGER NOT NULL CHECK (favourite IN (0,1)), page_count INTEGER CHECK (page_count IS NULL OR page_count >= 0), current_page INTEGER NOT NULL CHECK (current_page >= 1), added_at TEXT NOT NULL, opened_at TEXT, source_kind TEXT NOT NULL CHECK (source_kind IN ('sample','imported')), file_name TEXT, size_bytes INTEGER CHECK (size_bytes IS NULL OR size_bytes >= 0), CHECK ((source_kind='sample' AND file_name IS NULL AND size_bytes IS NULL) OR (source_kind='imported' AND file_name IS NOT NULL AND size_bytes IS NOT NULL)));`,
      `CREATE INDEX papers_collection_id_idx ON papers(collection_id);`,
      `CREATE INDEX papers_status_idx ON papers(status);`,
      `CREATE INDEX papers_added_at_idx ON papers(added_at);`,
      `CREATE TABLE paper_authors (paper_id TEXT NOT NULL REFERENCES papers(id) ON DELETE CASCADE, ordinal INTEGER NOT NULL CHECK (ordinal >= 0), family TEXT NOT NULL, given TEXT NOT NULL, PRIMARY KEY (paper_id, ordinal));`,
      `CREATE TABLE paper_terms (paper_id TEXT NOT NULL REFERENCES papers(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK (kind IN ('keyword','method')), ordinal INTEGER NOT NULL CHECK (ordinal >= 0), term TEXT NOT NULL, PRIMARY KEY (paper_id, kind, ordinal));`,
      `CREATE INDEX paper_terms_lookup_idx ON paper_terms(kind, term);`,
      `CREATE TABLE annotations (id TEXT PRIMARY KEY, paper_id TEXT NOT NULL REFERENCES papers(id) ON DELETE CASCADE, page INTEGER NOT NULL CHECK (page >= 1), quote TEXT NOT NULL, note TEXT NOT NULL, color TEXT NOT NULL CHECK (color IN ('yellow','teal','rose')), created_at TEXT NOT NULL);`,
      `CREATE INDEX annotations_paper_page_idx ON annotations(paper_id, page);`,
      `CREATE TABLE conversations (id TEXT PRIMARY KEY, title TEXT NOT NULL, updated_at TEXT NOT NULL);`,
      `CREATE TABLE conversation_papers (conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE, paper_id TEXT NOT NULL REFERENCES papers(id) ON DELETE CASCADE, ordinal INTEGER NOT NULL CHECK (ordinal >= 0), PRIMARY KEY (conversation_id, ordinal), UNIQUE (conversation_id, paper_id));`,
      `CREATE INDEX conversation_papers_paper_idx ON conversation_papers(paper_id);`,
      `CREATE TABLE messages (id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE, ordinal INTEGER NOT NULL CHECK (ordinal >= 0), role TEXT NOT NULL CHECK (role IN ('user','assistant','notice')), text TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE (conversation_id, ordinal));`,
      `CREATE INDEX messages_conversation_idx ON messages(conversation_id, ordinal);`,
      `CREATE TABLE message_sources (message_id TEXT NOT NULL REFERENCES messages(id) ON DELETE CASCADE, ordinal INTEGER NOT NULL CHECK (ordinal >= 0), paper_id TEXT NOT NULL REFERENCES papers(id) ON DELETE CASCADE, page INTEGER NOT NULL CHECK (page >= 1), PRIMARY KEY (message_id, ordinal));`,
      `CREATE INDEX message_sources_paper_idx ON message_sources(paper_id);`,
      `CREATE TABLE reading_activity (date TEXT PRIMARY KEY, pages_read INTEGER NOT NULL CHECK (pages_read >= 0));`,
      `CREATE TABLE preferences (id INTEGER PRIMARY KEY CHECK (id = 1), theme TEXT NOT NULL CHECK (theme IN ('light','dark','system')), citation_style TEXT NOT NULL CHECK (citation_style IN ('apa','mla','chicago','ieee','bibtex')), display_name TEXT NOT NULL, onboarded INTEGER NOT NULL CHECK (onboarded IN (0,1)));`,
    ],
  },
]

export async function migrateDatabase(connection: SqliteConnection): Promise<void> {
  const current = await connection.getUserVersion()
  const latest = migrations.at(-1)?.version ?? 0
  if (!Number.isInteger(current) || current < 0) throw new Error(`Invalid SQLite schema version: ${current}`)
  if (current > latest) throw new Error(`Database schema version ${current} is newer than supported version ${latest}`)

  for (const migration of migrations) {
    if (migration.version <= current) continue
    if (migration.version !== current + 1) throw new Error(`Missing migration after schema version ${current}`)
    await connection.transaction(async () => {
      for (const statement of migration.statements) await connection.execute(statement)
      await connection.setUserVersion(migration.version)
    })
  }
}
