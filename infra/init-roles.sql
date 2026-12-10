\set ON_ERROR_STOP on
BEGIN;
REVOKE ALL ON DATABASE gleb FROM PUBLIC;
CREATE ROLE gleb_migrator LOGIN;
CREATE ROLE gleb_app LOGIN;
SELECT format('ALTER ROLE gleb_migrator PASSWORD %L',
              trim(pg_read_file('/run/secrets/db_migrator'))) \gexec
SELECT format('ALTER ROLE gleb_app PASSWORD %L',
              trim(pg_read_file('/run/secrets/db_app'))) \gexec
GRANT CONNECT ON DATABASE gleb TO gleb_migrator, gleb_app;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
CREATE SCHEMA gleb AUTHORIZATION gleb_migrator;
GRANT USAGE ON SCHEMA gleb TO gleb_app;
COMMIT;
