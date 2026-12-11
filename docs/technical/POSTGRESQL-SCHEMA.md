# PostgreSQL schema — GLEB-04-005E

The versioned SQL in [db/migrations](../../db/migrations) defines the schema below. Flyway owns the system migration history. The bootstrap in [infra/init-roles.sql](../../infra/init-roles.sql) provisions administrator, migration and application credentials independently of data migrations.

```mermaid
erDiagram
  ACCOUNTS ||--o| PROFILES : owns
  ACCOUNTS ||--o| SETTINGS : owns
  ACCOUNTS ||--o{ PHOTOS : owns
  ACCOUNTS ||--o{ CONTACTS : owns
  ACCOUNTS ||--o{ IMPORT_RUNS : owns
  PHOTOS o|--o{ PROFILES : illustrates
  PHOTOS o|--o{ CONTACTS : illustrates
  CONTACTS ||--o{ MESSAGES : contains
  CONTACTS ||--o| DRAFTS : has
  CONTACTS ||--o{ OPERATIONS : targets
  ACCOUNTS {
    uuid account_id PK
  }
  PROFILES {
    uuid account_id PK,FK
    uuid photo_id FK
    utf16le about
    utf16le english
  }
  SETTINGS {
    uuid account_id PK,FK
    utf16le theme
    utf16le notification_sound
    utf16le interface_scale
  }
  PHOTOS {
    uuid account_id PK,FK
    uuid photo_id PK
    bytea jpeg
  }
  CONTACTS {
    uuid account_id PK,FK
    uuid contact_id PK
    uuid photo_id FK
    bigint revision
    utf16le name
    utf16le source
    utf16le character
    utf16le history
    utf16le mode
    utf16le local_about
    boolean use_profile
  }
  MESSAGES {
    uuid account_id PK,FK
    uuid contact_id PK,FK
    uuid message_id PK
    bigint sequence
    utf16le role
    utf16le body
    bigint sent_at_ms
  }
  DRAFTS {
    uuid account_id PK,FK
    uuid contact_id PK,FK
    utf16le body
  }
  OPERATIONS {
    uuid account_id PK,FK
    text operation_id PK
    uuid contact_id FK
    text method
    utf16le request_bytes
    utf16le response_bytes
  }
  IMPORT_RUNS {
    uuid account_id PK,FK
    uuid import_id PK
    bytea source_sha256
    utf16le source_snapshot
    utf16le id_map
    timestamptz imported_at
  }
```

Each relation owns its current data. Drafts are keyed by contact, photos are referenced by ID, and message order is stored as a unique sequence within each account/contact pair. Composite foreign keys repeat the account ID so PostgreSQL rejects cross-account references even independently of RLS. Photo references are optional. A contact with dependent history cannot be deleted by deleting the parent alone.

The operation ledger stores immutable request and response snapshots so a retry can return the original result after the live contact revision changes. Its primary key covers the account and operation ID across both POST and PATCH. The storage adapter must compare the method, target and deterministic request encoding, resolve replays before checking revisions, and write the operation and mutation in one transaction. The schema alone does not provide those API guarantees.

The import ledger intentionally stores the original snapshot and the legacy-to-technical ID map once per account and source digest. It preserves unknown fields, original roles and exact date forms, including absent values. Normalized rows serve current application reads. The importer must verify the digest and source bytes, and persist the map and imported rows atomically. UTF-16LE uses even-length `BYTEA` for arbitrary JavaScript strings. JPEG validation and resource limits belong to the future adapter. No runtime codec, API integration or Legacy import runs in 005E.

Primary keys support account-local lookups. The unique message sequence index supports conversation reads in order. Operation and contact-photo indexes support foreign-key checks on their referenced rows. Validate plans at realistic scale in 005F/005G using an account-local contact list, paginated conversation reads and operation lookups under competing writes. Capture `EXPLAIN (ANALYZE, BUFFERS)`, latency distributions and lock waits before adding search indexes.

The application role is a non-owner subject to RLS. The migrator owns the objects so versioned administrative migrations can run without application context. The app can read its account row, modify its editable entities and append messages, operations and import records. The server must set `gleb.account_id` transaction-locally on the borrowed connection using its trusted account context. A client with direct SQL access as the app role could set that context, so database credentials and arbitrary SQL execution are outside the client boundary.

Run the isolated migration, RLS and restore diagnostics from the repository root with Docker Desktop running. Add the absolute Docker executable path as the first argument if it is unavailable on PATH.

```powershell
node tests/diagnostics/run-postgres-005e.mjs
```

The runner uses a fresh internal network and named volume. It deliberately tests a failed migration and retains the stopped synthetic database and ignored fixture files for diagnosis. Keep applied migrations immutable. A transactional failure can be corrected before retrying an unapplied version. An applied checksum mismatch or unknown applied version requires investigation before proceeding.

The opt-in Compose migration service pins Flyway Community 13.14.0 to the verified digest. The following commands apply the schema and then validate the history. Use a fresh project name for synthetic verification.

```powershell
node infra/init-local-secrets.mjs
docker compose -p gleb-schema-check -f compose.yaml -f compose.migrations.yaml run --rm migrate
docker compose -p gleb-schema-check -f compose.yaml -f compose.migrations.yaml run --rm migrate validate
docker compose -p gleb-schema-check -f compose.yaml -f compose.migrations.yaml stop db
```
