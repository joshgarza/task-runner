import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { test } from 'node:test';
import { applyDiskSamples, windowsBackingSample } from './disk.ts';
import { emptyState, lifecycleConfig } from './model.ts';

test('scheduled probe selects Windows PowerShell with a Linux-only PATH', async t => {
  const previous = process.env.PATH;
  t.after(() => {
    if (previous === undefined) delete process.env.PATH;
    else process.env.PATH = previous;
  });
  process.env.PATH = '/usr/bin:/bin';
  const expected = { path: 'windows-backing:fixture', freeBytes: 20 * 1024 ** 3 };
  const launch = (file: string, args: string[]) => {
    assert.equal(file, '/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe');
    assert.deepEqual(args.slice(0, 3), ['-NoProfile', '-NonInteractive', '-EncodedCommand']);
    return spawn(process.execPath, ['-e', 'process.stdin.resume(); console.log(process.argv[1])', JSON.stringify(expected)]);
  };
  assert.deepEqual(await windowsBackingSample(launch), expected);
});

test('unavailable Windows PowerShell keeps checkout creation on hold', async () => {
  const sample = await windowsBackingSample(() => spawn('/nonexistent/task-runner/powershell.exe'));
  assert.equal(sample.error, 'Windows disk probe unavailable');
  const state = emptyState();
  applyDiskSamples(state, [sample], lifecycleConfig());
  assert.equal(state.disk.held, true);
});
