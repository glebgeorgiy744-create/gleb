\set ON_ERROR_STOP on
BEGIN;
SELECT set_config('gleb.account_id', :'account', true);
SELECT set_config('gleb.fixture_foreign', :'foreign', true);

DO $matrix$
DECLARE
  own uuid := gleb.current_account_id();
  other uuid := current_setting('gleb.fixture_foreign')::uuid;
  relation text;
  editable boolean;
  actual bigint;
BEGIN
  FOREACH relation IN ARRAY ARRAY[
    'accounts','profiles','settings','photos','contacts','messages','drafts','operations','import_runs'
  ] LOOP
    editable := relation IN ('profiles','settings','photos','contacts','drafts');
    EXECUTE format('SELECT count(*) FROM gleb.%I', relation) INTO actual;
    IF actual <> 1 THEN RAISE EXCEPTION 'expected one visible row for %', relation; END IF;
    EXECUTE format('SELECT count(*) FROM gleb.%I WHERE account_id=$1', relation) INTO actual USING other;
    IF actual <> 0 THEN RAISE EXCEPTION 'foreign read from %', relation; END IF;

    -- Same keys and identical valid values, with only ownership changed.
    BEGIN
      EXECUTE format(
        'INSERT INTO gleb.%1$I SELECT (jsonb_populate_record(NULL::gleb.%1$I,
           to_jsonb(fixture) || jsonb_build_object(''account_id'', $1))).* FROM gleb.%1$I AS fixture',
        relation
      ) USING other;
      RAISE EXCEPTION 'foreign insert accepted for %', relation;
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;

    IF editable THEN
      EXECUTE format('UPDATE gleb.%I SET account_id=$1 WHERE account_id=$1', relation) USING own;
      GET DIAGNOSTICS actual = ROW_COUNT;
      IF actual <> 1 THEN RAISE EXCEPTION 'own update rejected for %', relation; END IF;
      EXECUTE format('UPDATE gleb.%I SET account_id=$1 WHERE account_id=$1', relation) USING other;
      GET DIAGNOSTICS actual = ROW_COUNT;
      IF actual <> 0 THEN RAISE EXCEPTION 'foreign update affected %', relation; END IF;
      EXECUTE format('DELETE FROM gleb.%I WHERE account_id=$1', relation) USING other;
      GET DIAGNOSTICS actual = ROW_COUNT;
      IF actual <> 0 THEN RAISE EXCEPTION 'foreign delete affected %', relation; END IF;
      BEGIN
        EXECUTE format('UPDATE gleb.%I SET account_id=$1 WHERE account_id=$2', relation) USING other, own;
        RAISE EXCEPTION 'ownership transfer accepted for %', relation;
      EXCEPTION WHEN insufficient_privilege THEN NULL;
      END;
      -- Referenced photos/contacts must remain intact while children exist.
      BEGIN
        EXECUTE format('DELETE FROM gleb.%I WHERE account_id=$1', relation) USING own;
        GET DIAGNOSTICS actual = ROW_COUNT;
        IF actual <> 1 OR relation IN ('photos','contacts') THEN
          RAISE EXCEPTION 'unexpected own delete result for %', relation;
        END IF;
        RAISE no_data_found;
      EXCEPTION
        WHEN no_data_found THEN NULL; -- Roll back the successful synthetic delete.
        WHEN foreign_key_violation THEN
          IF relation NOT IN ('photos','contacts') THEN RAISE; END IF;
      END;
    ELSE
      BEGIN
        EXECUTE format('UPDATE gleb.%I SET account_id=$1 WHERE account_id=$1', relation) USING own;
        RAISE EXCEPTION 'immutable row updated for %', relation;
      EXCEPTION WHEN insufficient_privilege THEN NULL;
      END;
      BEGIN
        EXECUTE format('DELETE FROM gleb.%I WHERE account_id IN ($1,$2)', relation) USING own,other;
        RAISE EXCEPTION 'immutable row deleted for %', relation;
      EXCEPTION WHEN insufficient_privilege THEN NULL;
      END;
    END IF;
  END LOOP;
END
$matrix$;
COMMIT;

DO $clean$
DECLARE
  relation text;
  actual bigint;
BEGIN
  IF gleb.current_account_id() IS NOT NULL THEN RAISE EXCEPTION 'transaction context leaked'; END IF;
  FOREACH relation IN ARRAY ARRAY[
    'accounts','profiles','settings','photos','contacts','messages','drafts','operations','import_runs'
  ] LOOP
    EXECUTE format('SELECT count(*) FROM gleb.%I', relation) INTO actual;
    IF actual <> 0 THEN RAISE EXCEPTION 'no-context read from %', relation; END IF;
  END LOOP;
END
$clean$;

BEGIN;
SELECT set_config('gleb.account_id', :'foreign', true);
\set ON_ERROR_STOP off
SELECT 1 / 0;
\if :ERROR
\else
  \set ON_ERROR_STOP on
  DO $$ BEGIN RAISE EXCEPTION 'expected failed transaction'; END $$;
\endif
\set ON_ERROR_STOP on
ROLLBACK;
DO $clean$
BEGIN
  IF gleb.current_account_id() IS NOT NULL THEN RAISE EXCEPTION 'failed transaction context leaked'; END IF;
END
$clean$;
