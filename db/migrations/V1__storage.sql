CREATE DOMAIN gleb.utf16le AS bytea CHECK (octet_length(VALUE) % 2 = 0);

CREATE TABLE gleb.accounts (
  account_id uuid PRIMARY KEY
);

CREATE TABLE gleb.photos (
  account_id uuid NOT NULL REFERENCES gleb.accounts,
  photo_id uuid NOT NULL,
  jpeg bytea NOT NULL CHECK (octet_length(jpeg) > 0),
  PRIMARY KEY (account_id, photo_id)
);

CREATE TABLE gleb.profiles (
  account_id uuid PRIMARY KEY REFERENCES gleb.accounts,
  about gleb.utf16le NOT NULL,
  english gleb.utf16le NOT NULL,
  photo_id uuid,
  FOREIGN KEY (account_id, photo_id) REFERENCES gleb.photos
);

CREATE TABLE gleb.settings (
  account_id uuid PRIMARY KEY REFERENCES gleb.accounts,
  theme gleb.utf16le NOT NULL,
  notification_sound gleb.utf16le NOT NULL,
  interface_scale gleb.utf16le NOT NULL
);

CREATE TABLE gleb.contacts (
  account_id uuid NOT NULL REFERENCES gleb.accounts,
  contact_id uuid NOT NULL,
  revision bigint NOT NULL DEFAULT 0 CHECK (revision BETWEEN 0 AND 9007199254740991),
  name gleb.utf16le NOT NULL,
  source gleb.utf16le,
  character gleb.utf16le,
  history gleb.utf16le,
  mode gleb.utf16le,
  local_about gleb.utf16le,
  use_profile boolean,
  photo_id uuid,
  PRIMARY KEY (account_id, contact_id),
  FOREIGN KEY (account_id, photo_id) REFERENCES gleb.photos
);

CREATE TABLE gleb.messages (
  account_id uuid NOT NULL,
  contact_id uuid NOT NULL,
  message_id uuid NOT NULL,
  sequence bigint NOT NULL CHECK (sequence BETWEEN 1 AND 9007199254740991),
  role gleb.utf16le NOT NULL,
  body gleb.utf16le NOT NULL,
  sent_at_ms bigint CHECK (sent_at_ms BETWEEN -8640000000000000 AND 8640000000000000),
  PRIMARY KEY (account_id, contact_id, message_id),
  UNIQUE (account_id, contact_id, sequence),
  FOREIGN KEY (account_id, contact_id) REFERENCES gleb.contacts
);

CREATE TABLE gleb.drafts (
  account_id uuid NOT NULL,
  contact_id uuid NOT NULL,
  body gleb.utf16le NOT NULL,
  PRIMARY KEY (account_id, contact_id),
  FOREIGN KEY (account_id, contact_id) REFERENCES gleb.contacts
);

CREATE TABLE gleb.operations (
  account_id uuid NOT NULL,
  operation_id text NOT NULL CHECK (operation_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  contact_id uuid NOT NULL,
  method text NOT NULL CHECK (method IN ('POST', 'PATCH')),
  request_bytes gleb.utf16le NOT NULL,
  response_bytes gleb.utf16le NOT NULL,
  PRIMARY KEY (account_id, operation_id),
  FOREIGN KEY (account_id, contact_id) REFERENCES gleb.contacts
);

CREATE TABLE gleb.import_runs (
  account_id uuid NOT NULL REFERENCES gleb.accounts,
  import_id uuid NOT NULL,
  source_sha256 bytea NOT NULL CHECK (octet_length(source_sha256) = 32),
  source_snapshot gleb.utf16le NOT NULL,
  id_map gleb.utf16le NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (account_id, import_id),
  UNIQUE (account_id, source_sha256)
);

CREATE INDEX contacts_photo_idx ON gleb.contacts (account_id, photo_id)
  WHERE photo_id IS NOT NULL;
CREATE INDEX operations_contact_idx ON gleb.operations (account_id, contact_id);
