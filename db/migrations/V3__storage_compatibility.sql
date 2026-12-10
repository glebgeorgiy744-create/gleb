CREATE FUNCTION gleb.storage_history()
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog
AS $history$
  SELECT coalesce(jsonb_agg(jsonb_build_array(
    h.version, h.type, h.checksum, h.success
  ) ORDER BY h.installed_rank), '[]'::jsonb)
  FROM gleb.flyway_schema_history h;
$history$;

CREATE FUNCTION gleb.storage_shape_ok() RETURNS boolean
LANGUAGE sql STABLE SET search_path = pg_catalog
AS $shape$
SELECT (
  SELECT count(*) = 9 FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  JOIN pg_policy p ON p.polrelid = c.oid
  WHERE n.nspname = 'gleb' AND c.relrowsecurity
    AND c.relname IN ('accounts','profiles','settings','photos','contacts','messages','drafts','operations','import_runs')
    AND p.polname = 'account_scope' AND p.polcmd = '*' AND p.polpermissive
    AND p.polroles = ARRAY[(SELECT oid FROM pg_roles WHERE rolname = 'gleb_app')]
    AND (SELECT count(*) FROM pg_policy other WHERE other.polrelid = c.oid) = 1
    AND pg_get_expr(p.polqual,c.oid) = '(account_id = gleb.current_account_id())'
    AND pg_get_expr(p.polwithcheck,c.oid) = '(account_id = gleb.current_account_id())'
) AND (
  SELECT bool_and(a.atttypid = wanted.type) AND count(a.attnum) = count(*)
  FROM (VALUES
    ('gleb.contacts'::regclass,'contact_id','uuid'::regtype),
    ('gleb.contacts'::regclass,'account_id','uuid'::regtype),
    ('gleb.contacts'::regclass,'name','gleb.utf16le'::regtype),
    ('gleb.contacts'::regclass,'revision','bigint'::regtype),
    ('gleb.messages'::regclass,'account_id','uuid'::regtype),
    ('gleb.messages'::regclass,'contact_id','uuid'::regtype),
    ('gleb.messages'::regclass,'message_id','uuid'::regtype),
    ('gleb.messages'::regclass,'sequence','bigint'::regtype),
    ('gleb.messages'::regclass,'role','gleb.utf16le'::regtype),
    ('gleb.messages'::regclass,'body','gleb.utf16le'::regtype),
    ('gleb.messages'::regclass,'sent_at_ms','bigint'::regtype),
    ('gleb.operations'::regclass,'account_id','uuid'::regtype),
    ('gleb.operations'::regclass,'operation_id','text'::regtype),
    ('gleb.operations'::regclass,'contact_id','uuid'::regtype),
    ('gleb.operations'::regclass,'method','text'::regtype),
    ('gleb.operations'::regclass,'request_bytes','gleb.utf16le'::regtype),
    ('gleb.operations'::regclass,'response_bytes','gleb.utf16le'::regtype)
  ) wanted(relation, column_name, type)
  LEFT JOIN pg_attribute a ON a.attrelid = wanted.relation AND a.attname = wanted.column_name AND NOT a.attisdropped
);
$shape$;

REVOKE ALL ON FUNCTION gleb.storage_history() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION gleb.storage_history() TO gleb_app;
REVOKE ALL ON FUNCTION gleb.storage_shape_ok() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION gleb.storage_shape_ok() TO gleb_app;
