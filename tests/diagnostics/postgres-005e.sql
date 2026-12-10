\set ON_ERROR_STOP on
BEGIN;
SELECT set_config('gleb.account_id', '00000000-0000-4000-8000-000000000001', true);
INSERT INTO gleb.photos VALUES ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000011', decode('ffd8ffd9', 'hex'));
INSERT INTO gleb.profiles VALUES ('00000000-0000-4000-8000-000000000001', decode('4100000000d8', 'hex'), decode('', 'hex'), '00000000-0000-4000-8000-000000000011');
INSERT INTO gleb.settings VALUES ('00000000-0000-4000-8000-000000000001', decode('', 'hex'), decode('', 'hex'), decode('', 'hex'));
INSERT INTO gleb.contacts (account_id, contact_id, name) VALUES
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000021', decode('4100','hex')),
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000022', decode('4200','hex'));
INSERT INTO gleb.messages VALUES
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000021',
   '00000000-0000-4000-8000-000000000031', 1, decode('7500','hex'), decode('4100000000d8','hex'), 0);
INSERT INTO gleb.drafts VALUES
  ('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-000000000021', decode('4100','hex'));
INSERT INTO gleb.operations VALUES
  ('00000000-0000-4000-8000-000000000001', 'op1', '00000000-0000-4000-8000-000000000021',
   'POST', decode('4100000000d8','hex'), decode('4200000000dc','hex'));
INSERT INTO gleb.import_runs (account_id,import_id,source_sha256,source_snapshot,id_map) VALUES
  ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000041',decode(repeat('00',32),'hex'),
   decode('4100000000d8','hex'),decode('4200','hex'));

DO $test$
BEGIN
  BEGIN
    INSERT INTO gleb.drafts VALUES (gleb.current_account_id(), '00000000-0000-4000-8000-000000000099', decode('', 'hex'));
    RAISE EXCEPTION 'cross-account contact reference accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
  BEGIN
    UPDATE gleb.contacts SET photo_id = '00000000-0000-4000-8000-000000000099';
    RAISE EXCEPTION 'cross-account photo reference accepted';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
  BEGIN
    UPDATE gleb.contacts SET account_id = '00000000-0000-4000-8000-000000000002';
    RAISE EXCEPTION 'cross-account update accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO gleb.drafts VALUES ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-000000000099', decode('', 'hex'));
    RAISE EXCEPTION 'cross-account insert accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO gleb.messages SELECT account_id, contact_id, gen_random_uuid(), sequence, role, body, sent_at_ms FROM gleb.messages;
    RAISE EXCEPTION 'duplicate sequence accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    INSERT INTO gleb.operations SELECT account_id, operation_id, '00000000-0000-4000-8000-000000000022', 'PATCH', request_bytes, response_bytes FROM gleb.operations;
    RAISE EXCEPTION 'duplicate operation accepted';
  EXCEPTION WHEN unique_violation THEN NULL;
  END;
  BEGIN
    UPDATE gleb.contacts SET name = decode('ff','hex');
    RAISE EXCEPTION 'odd-length UTF-16 accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  BEGIN
    UPDATE gleb.operations SET response_bytes = decode('', 'hex');
    RAISE EXCEPTION 'operation mutation accepted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM * FROM gleb.flyway_schema_history;
    RAISE EXCEPTION 'history accessible to app';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END
$test$;
COMMIT;

DO $test$
DECLARE
  relation text;
  visible bigint;
BEGIN
  FOREACH relation IN ARRAY ARRAY['accounts','profiles','settings','photos','contacts','messages','drafts','operations','import_runs'] LOOP
    EXECUTE format('SELECT count(*) FROM gleb.%I', relation) INTO visible;
    IF visible <> 0 THEN RAISE EXCEPTION 'missing context leaked %', relation; END IF;
  END LOOP;
  PERFORM set_config('gleb.account_id', '00000000-0000-4000-8000-000000000002', true);
  FOREACH relation IN ARRAY ARRAY['profiles','settings','messages','drafts','operations','import_runs'] LOOP
    EXECUTE format('SELECT count(*) FROM gleb.%I', relation) INTO visible;
    IF visible <> 0 THEN RAISE EXCEPTION 'second account can see first account data in %', relation; END IF;
  END LOOP;
  IF (SELECT count(*) FROM gleb.accounts) <> 1 OR (SELECT count(*) FROM gleb.contacts) <> 1
     OR (SELECT count(*) FROM gleb.photos) <> 1 THEN RAISE EXCEPTION 'unexpected second-account rows'; END IF;
END
$test$;
