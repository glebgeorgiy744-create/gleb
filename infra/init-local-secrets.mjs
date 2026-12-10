import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { chmod, lstat, mkdir, realpath, writeFile } from 'node:fs/promises';
import { basename, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = new URL('../.gleb-local/', import.meta.url);
const workspace = await realpath(new URL('../', import.meta.url));
const canonicalDirectory = resolve(workspace, '.gleb-local');
if (/(?:^|[\\/])(?:OneDrive[^\\/]*|Dropbox[^\\/]*|Google Drive[^\\/]*|iCloudDrive)(?:[\\/]|$)/i.test(workspace)) {
  throw Error('Use a nonsynchronized workspace for local database credentials.');
}

async function protect(location, isDirectory) {
  const stat = await lstat(location);
  if (stat.isSymbolicLink() || (isDirectory ? !stat.isDirectory() : !stat.isFile() || stat.nlink !== 1)) {
    throw Error('Unexpected secret path type.');
  }
  const expected = isDirectory ? canonicalDirectory : resolve(canonicalDirectory, basename(fileURLToPath(location)));
  if (relative(expected, await realpath(location)) !== '') throw Error('Secret path escapes its canonical destination.');
  if (process.platform !== 'win32') {
    if (stat.uid !== process.getuid()) throw Error('Local secret path is not owned by the operator.');
    const mode = isDirectory ? 0o700 : 0o644;
    await chmod(location, mode);
    if (((await lstat(location)).mode & 0o777) !== mode) throw Error('Local secret mode verification failed.');
    return;
  }
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `
    $ErrorActionPreference = 'Stop'
    $path = $env:GLEB_ACL_TARGET
    $item = Get-Item -Force -LiteralPath $path
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Reparse point rejected' }
    $me = [Security.Principal.WindowsIdentity]::GetCurrent().User
    $system = [Security.Principal.SecurityIdentifier]::new('S-1-5-18')
    $inherit = [Security.AccessControl.InheritanceFlags]::None
    if ($item.PSIsContainer) {
      $inherit = [Security.AccessControl.InheritanceFlags]'ContainerInherit,ObjectInherit'
    }
    $acl = Get-Acl -LiteralPath $path
    if ($acl.GetOwner([Security.Principal.SecurityIdentifier]) -ne $me) { throw 'Local secret owner rejected' }
    $acl.SetAccessRuleProtection($true, $false)
    foreach ($rule in $acl.GetAccessRules($true,$false,[Security.Principal.SecurityIdentifier])) {
      $acl.RemoveAccessRuleSpecific($rule)
    }
    foreach ($sid in @($me, $system)) {
      $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
        $sid, 'FullControl', $inherit, 'None', 'Allow'))
    }
    $item.SetAccessControl($acl)
    $verified = Get-Acl -LiteralPath $path
    $rules = @($verified.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier]))
    if (!$verified.AreAccessRulesProtected -or $verified.GetOwner([Security.Principal.SecurityIdentifier]) -ne $me -or
        $rules.Count -ne 2 -or @($rules | Where-Object {
          $_.IdentityReference -notin @($me,$system) -or $_.AccessControlType -ne 'Allow'
        }).Count) { throw 'Local secret ACL verification failed' }
  `], { env: { ...process.env, GLEB_ACL_TARGET: fileURLToPath(location) }, stdio: ['ignore', 'ignore', 'inherit'] });
}

try {
  await mkdir(directory, { mode: 0o700 });
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
}
await protect(directory, true);
for (const name of ['db-admin', 'db-migrator', 'db-app']) {
  const location = new URL(name, directory);
  try {
    await writeFile(location, randomBytes(32).toString('hex'), {
      flag: 'wx',
      // The directory is private on POSIX. The mounted file must be readable by postgres.
      mode: 0o644,
    });
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  await protect(location, false);
}
