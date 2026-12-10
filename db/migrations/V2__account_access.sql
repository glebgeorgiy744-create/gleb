CREATE FUNCTION gleb.current_account_id() RETURNS uuid
  LANGUAGE sql STABLE SET search_path = pg_catalog
  RETURN nullif(current_setting('gleb.account_id', true), '')::uuid;

REVOKE ALL ON FUNCTION gleb.current_account_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION gleb.current_account_id() TO gleb_app;
REVOKE USAGE ON DOMAIN gleb.utf16le FROM PUBLIC;
GRANT USAGE ON DOMAIN gleb.utf16le TO gleb_app;

DO $policies$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'accounts', 'photos', 'profiles', 'settings', 'contacts',
    'messages', 'drafts', 'operations', 'import_runs'
  ] LOOP
    EXECUTE format('ALTER TABLE gleb.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format(
      'CREATE POLICY account_scope ON gleb.%I TO gleb_app
       USING (account_id = gleb.current_account_id())
       WITH CHECK (account_id = gleb.current_account_id())', table_name);
  END LOOP;
END
$policies$;

GRANT SELECT ON gleb.accounts TO gleb_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  gleb.photos, gleb.profiles, gleb.settings, gleb.contacts, gleb.drafts TO gleb_app;
GRANT SELECT, INSERT ON gleb.messages, gleb.operations, gleb.import_runs TO gleb_app;

INSERT INTO gleb.accounts (account_id) VALUES ('00000000-0000-4000-8000-000000000001');
