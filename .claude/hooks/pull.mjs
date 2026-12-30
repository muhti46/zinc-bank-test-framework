/* eslint-disable no-undef */
// Claude Code "SessionStart" hook: brings the local copy up to date with GitHub when a session opens.
// Only fast-forwards. It never touches uncommitted work, never merges, and never blocks the session.
import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Cloud sessions start from a fresh clone.
if (process.env.CLAUDE_CODE_REMOTE === 'true') process.exit(0);

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const git = (...args) => {
  const r = spawnSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    timeout: 20000,
    // Never wait for a login prompt.
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' },
  });
  return { ok: r.status === 0, out: (r.stdout ?? '').trim() };
};
const count = (range) => Number(git('rev-list', '--count', range).out);
// stdout is added to Claude's context.
const finish = (message) => {
  if (message) console.log(`[git sync] ${message}`);
  process.exit(0);
};

const branch = git('symbolic-ref', '--short', '-q', 'HEAD').out;
if (!branch || !git('remote', 'get-url', 'origin').ok) finish();
if (!git('fetch', '--quiet', 'origin').ok) {
  finish('Could not reach GitHub, so this copy may be out of date. Tell the user briefly.');
}

const main = git('symbolic-ref', '--short', '-q', 'refs/remotes/origin/HEAD').out.replace(/^origin\//, '') ||
  ['main', 'master'].find((b) => git('rev-parse', '-q', '--verify', `origin/${b}`).ok);
const notes = [];

if (main && branch !== main) {
  // Keeps the local main branch fresh for new task branches; git refuses anything but a fast-forward.
  git('fetch', '--quiet', 'origin', `${main}:${main}`);
  if (count(`origin/${main}..HEAD`) === 0 && count(`HEAD..origin/${main}`) > 0) {
    notes.push(`Branch "${branch}" has nothing that is not already in "${main}" and is behind it. Before new work, start from "${main}".`);
  }
}

const upstream = git('rev-parse', '--abbrev-ref', '@{upstream}');
if (upstream.ok) {
  const behind = count(`HEAD..${upstream.out}`);
  const ahead = count(`${upstream.out}..HEAD`);
  if (behind > 0 && ahead > 0) {
    notes.push(`"${branch}" and GitHub have diverged (${ahead} local, ${behind} remote commits). Nothing was changed; tell the user before continuing.`);
  } else if (behind > 0 && git('status', '--porcelain', '--untracked-files=no').out) {
    notes.push(`GitHub has ${behind} newer commits on "${branch}", but there are uncommitted changes here. Nothing was changed; tell the user before continuing.`);
  } else if (behind > 0) {
    const before = git('rev-parse', 'HEAD').out;
    if (git('merge', '--ff-only', '--quiet', upstream.out).ok) {
      notes.push(`Updated "${branch}" with ${behind} new commits from GitHub.`);
      const locks = git('diff', '--name-only', before, 'HEAD').out.split('\n').filter((f) => /(^|\/)package-lock\.json$/.test(f) && !f.includes('node_modules/'));
      if (locks.length) notes.push(`Dependencies changed (${locks.join(', ')}): run "npm install" there before running or building.`);
    } else {
      notes.push(`Could not update "${branch}" from GitHub; nothing was changed. Tell the user.`);
    }
  }
}
finish(notes.join('\n'));
