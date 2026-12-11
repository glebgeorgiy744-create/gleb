import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const sevenDays = 7 * 24 * 60 * 60 * 1000;
const projectPattern = /^gleb-(005c-[a-z0-9]{6}|005[d-f]-[a-f0-9]{8}|006-[a-z0-9]{6})$/;
const projectLabel = 'com.docker.compose.project';

export function expiredFailures(records, now) {
  return records.filter(record => !record.pinned && ['failed', 'interrupted'].includes(record.result))
    .sort((a, b) => b.ended - a.ended)
    .filter((record, index) => index >= 2 || now - record.ended >= sevenDays);
}

export function cleanSyntheticProject(project, docker) {
  if (!projectPattern.test(project)) throw new Error('Invalid diagnostic project name');
  const rows = (...args) => docker(...args).trim().split(/\r?\n/).filter(Boolean);
  const label = ['--filter', `label=${projectLabel}=${project}`];
  const containers = rows('ps', '-a', ...label, '--format', '{{.Names}}');
  const networks = rows('network', 'ls', ...label, '--format', '{{.Name}}');
  const volumes = rows('volume', 'ls', ...label, '--format', '{{.Name}}');
  const image = `${project}-app:latest`;
  const images = rows('image', 'ls', '--no-trunc', '--format', '{{.Repository}}:{{.Tag}} {{.ID}}');
  const imageRow = images.find(row => row.startsWith(image + ' '));
  const inspect = (...args) => JSON.parse(docker(...args));
  for (const name of containers) {
    const info = inspect('container', 'inspect', '--format', '{{json .}}', name);
    if (![`${project}-app-1`, `${project}-db-1`, `${project}-crash`].includes(name) ||
        info.Config.Labels[projectLabel] !== project || info.State.Status !== 'exited') {
      throw new Error(`Unexpected or active diagnostic container: ${name}`);
    }
  }
  for (const name of networks) {
    const info = inspect('network', 'inspect', '--format', '{{json .}}', name);
    if (![`${project}_database`, `${project}_default`].includes(name) ||
        info.Labels[projectLabel] !== project ||
        Object.values(info.Containers ?? {}).some(endpoint => !containers.includes(endpoint.Name))) {
      throw new Error(`Unexpected or shared diagnostic network: ${name}`);
    }
  }
  for (const name of volumes) {
    const info = inspect('volume', 'inspect', '--format', '{{json .}}', name);
    const users = rows('ps', '-a', '--filter', `volume=${name}`, '--format', '{{.Names}}');
    if (name !== `${project}_postgres-data` || info.Labels[projectLabel] !== project ||
        info.Labels['com.docker.compose.volume'] !== 'postgres-data' ||
        users.some(user => !containers.includes(user))) {
      throw new Error(`Unexpected or shared diagnostic volume: ${name}`);
    }
  }
  if (imageRow) {
    const info = inspect('image', 'inspect', '--format', '{{json .}}', image);
    const users = rows('ps', '-a', '--filter', `ancestor=${imageRow.split(' ')[1]}`, '--format', '{{.Names}}');
    if (info.Id !== imageRow.split(' ')[1] || info.Config.Labels?.[projectLabel] !== project ||
        users.some(user => !containers.includes(user))) {
      throw new Error(`Unexpected or shared diagnostic image: ${image}`);
    }
  }
  for (const name of containers) docker('container', 'rm', name);
  for (const name of networks) docker('network', 'rm', name);
  for (const name of volumes) docker('volume', 'rm', name);
  if (imageRow) docker('image', 'rm', image);
}

export function startSyntheticRun({ root, project, docker }) {
  const runner = project.match(projectPattern)?.[0].split('-').slice(0, 2).join('-');
  if (!runner) throw new Error('Invalid diagnostic project name');
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
  const state = join(git('rev-parse', '--show-toplevel'), '.tmp', 'synthetic-retention', runner);
  mkdirSync(state, { recursive: true });
  const command = (...args) => execFileSync(docker, args, { cwd: root, encoding: 'utf8' });
  const ledger = name => join(state, `${name}.json`);
  const save = record => {
    const temporary = `${ledger(record.project)}.${process.pid}.tmp`;
    writeFileSync(temporary, JSON.stringify(record, null, 2) + '\n');
    renameSync(temporary, ledger(record.project));
  };
  const collect = record => {
    if (record.cleaned || existsSync(join(state, `${record.project}.keep`))) return;
    try {
      cleanSyntheticProject(record.project, command);
      record.cleaned = true;
      save(record);
    } catch (error) {
      console.error(`Retained ${record.project}: ${error.message}`);
      process.exitCode = 1;
    }
  };
  if (existsSync(ledger(project))) throw new Error('Diagnostic project already recorded');
  for (const [args, format] of [
    [['ps', '-a'], '{{.Names}}'],
    [['network', 'ls'], '{{.Name}}'],
    [['volume', 'ls'], '{{.Name}}'],
  ]) {
    if (command(...args, '--filter', `label=${projectLabel}=${project}`, '--format', format).trim()) {
      throw new Error('Diagnostic project already exists');
    }
  }
  if (command('image', 'ls', `${project}-app:latest`, '--quiet').trim()) {
    throw new Error('Diagnostic app image already exists');
  }
  const records = readdirSync(state).filter(file => file.endsWith('.json')).map(file => {
    const record = JSON.parse(readFileSync(join(state, file), 'utf8'));
    if (!projectPattern.test(record.project) || !record.project.startsWith(runner + '-') ||
        file !== `${record.project}.json`) throw new Error('Invalid diagnostic retention record');
    if (record.result === 'running') {
      try {
        process.kill(record.pid, 0);
      } catch (error) {
        if (error.code !== 'ESRCH') throw error;
        Object.assign(record, { result: 'interrupted', ended: Date.now() });
        save(record);
      }
    }
    return { ...record, pinned: existsSync(join(state, `${record.project}.keep`)) };
  });
  for (const record of [...records.filter(item => item.result === 'passed'), ...expiredFailures(records, Date.now())]) {
    collect(record);
  }
  const record = {
    project, revision: git('rev-parse', 'HEAD'), cwd: root, node: process.version,
    pid: process.pid, started: Date.now(), result: 'running',
  };
  save(record);
  return passed => {
    Object.assign(record, { result: passed ? 'passed' : 'failed', ended: Date.now() });
    save(record);
    if (passed) collect(record);
    else collectExpired();
  };

  function collectExpired() {
    const failed = records.filter(item => ['failed', 'interrupted'].includes(item.result));
    for (const item of expiredFailures([...failed, record], Date.now())) collect(item);
  }
}
