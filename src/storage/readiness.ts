import { readFile, readdir } from 'node:fs/promises';
import { crc32 } from 'node:zlib';
import type { Pool } from 'pg';

type Migration = [version: string, type: 'SQL', checksum: number, success: true];

const readinessQuery = `
  SELECT gleb.storage_history() AS history, gleb.storage_shape_ok() AS shape_ok,
    current_user = 'gleb_app'
    AND EXISTS (SELECT FROM pg_roles WHERE rolname = current_user AND NOT rolsuper AND NOT rolbypassrls)
    AND has_schema_privilege('gleb', 'USAGE') AND NOT has_schema_privilege('gleb', 'CREATE')
    AND has_function_privilege('gleb.current_account_id()', 'EXECUTE')
    AND NOT has_table_privilege('gleb.flyway_schema_history', 'SELECT')
    AND (SELECT count(*) = 9 AND bool_and(
      NOT pg_has_role(c.relowner, 'MEMBER') AND row_security_active(c.oid)
      AND has_table_privilege(c.oid, 'SELECT')
      AND has_table_privilege(c.oid, 'INSERT') = wanted.can_insert
      AND has_table_privilege(c.oid, 'UPDATE') = wanted.can_edit
      AND has_table_privilege(c.oid, 'DELETE') = wanted.can_edit
      AND NOT has_table_privilege(c.oid, 'TRUNCATE, REFERENCES, TRIGGER, MAINTAIN')
    )
    FROM (VALUES
      ('accounts',false,false), ('photos',true,true), ('profiles',true,true),
      ('settings',true,true), ('contacts',true,true), ('drafts',true,true),
      ('messages',true,false), ('operations',true,false), ('import_runs',true,false)
    ) wanted(name,can_insert,can_edit)
    JOIN pg_class c ON c.oid = to_regclass('gleb.' || wanted.name)
    ) AS privileges_ok`;

export async function expectedStorageHistory(): Promise<Migration[]> {
  const directory = new URL('../../db/migrations/', import.meta.url);
  const migrations = (await readdir(directory)).filter(name => /^V[1-9][0-9]*__.+\.sql$/.test(name))
    .map(name => ({ name, version: name.slice(1, name.indexOf('__')) }))
    .sort((a, b) => Number(a.version) - Number(b.version));
  if (!migrations.length) throw Error('No bundled storage migrations.');
  return Promise.all(migrations.map(async ({ name, version }, index): Promise<Migration> => {
    if (version !== String(index + 1)) throw Error('Invalid bundled migration sequence.');
    const sql = await readFile(new URL(name, directory), 'utf8');
    // Flyway CRC32 excludes line delimiters and the leading UTF-8 BOM.
    return [version, 'SQL', crc32(sql.replace(/^\uFEFF/, '').replace(/\r\n|\r|\n/g, '')) | 0, true];
  }));
}

export async function storageReadiness(pool: Pool): Promise<() => Promise<boolean>> {
  const expected = JSON.stringify(await expectedStorageHistory());
  let running: Promise<boolean> | undefined;
  return () => {
    running ??= pool.query(readinessQuery).then(
      result => result.rows[0]?.shape_ok === true && result.rows[0]?.privileges_ok === true &&
        JSON.stringify(result.rows[0]?.history) === expected,
      () => false,
    ).finally(() => { running = undefined; });
    const check = running;
    return new Promise(resolve => {
      const timer = setTimeout(() => resolve(false), 1500);
      timer.unref();
      void check.then(ready => { clearTimeout(timer); resolve(ready); });
    });
  };
}
