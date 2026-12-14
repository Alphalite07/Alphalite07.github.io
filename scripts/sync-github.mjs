#!/usr/bin/env node
/**
 * Layer A — scheduled GitHub snapshot.
 *
 * Reads site.config.js, fetches the public GitHub data it needs, and writes
 * github-cache.json so the site can render instantly with no spinner and no
 * rate-limit risk. Zero npm dependencies: Node 20+ built-in fetch only.
 *
 * Run:            node scripts/sync-github.mjs
 * With a token:   GITHUB_TOKEN=... node scripts/sync-github.mjs
 *
 * The file is rewritten only when the data actually changed, so scheduled
 * runs stay quiet.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const CONFIG_FILE = path.join(ROOT, 'site.config.js');
const OUT_FILE = path.join(ROOT, 'github-cache.json');
const TOKEN = process.env.GITHUB_TOKEN || '';

const headers = {
  Accept: 'application/vnd.github+json',
  'User-Agent': 'alphalite07-portfolio-sync'
};
if (TOKEN) headers.Authorization = `Bearer ${TOKEN}`;

async function api(url) {
  const response = await fetch(url, { headers });
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`GitHub API ${response.status} for ${url}`);
  }
  return response.json();
}

/** Read site.config.js without a build step. It only assigns window.SITE_CONFIG. */
async function readConfig() {
  const source = await readFile(CONFIG_FILE, 'utf8');
  const sandbox = { window: {} };
  // eslint-disable-next-line no-new-func
  new Function('window', `${source}\nreturn window.SITE_CONFIG;`)(sandbox.window);
  return sandbox.window.SITE_CONFIG || {};
}

function sortByPush(a, b) {
  return new Date(b.pushedAt || 0) - new Date(a.pushedAt || 0);
}

async function latestRelease(fullName) {
  try {
    const release = await api(`https://api.github.com/repos/${fullName}/releases/latest`);
    return release && release.tag_name ? release.tag_name : null;
  } catch (error) {
    return null;
  }
}

function stable(payload) {
  const copy = { ...payload };
  delete copy.syncedAt;
  return JSON.stringify(copy);
}

async function main() {
  const config = await readConfig();
  const github = config.github || {};
  const user = github.username || 'Alphalite07';
  const topics = github.autoPromoteTopics || {};
  const featured = new Set(
    [...(config.flagships || []), ...(config.coreSystems || [])]
      .map((item) => String(item.repo || '').toLowerCase())
      .filter(Boolean)
  );

  console.log(`[sync] reading ${user} from GitHub`);

  const [profile, repoList] = await Promise.all([
    api(`https://api.github.com/users/${user}`),
    api(`https://api.github.com/users/${user}/repos?sort=updated&per_page=100&type=owner`)
  ]);

  if (!Array.isArray(repoList)) {
    throw new Error('GitHub did not return a repository list.');
  }

  const repos = repoList
    .filter((repo) => !repo.fork)
    .map((repo) => ({
      name: repo.name,
      description: repo.description || '',
      htmlUrl: repo.html_url,
      homepage: repo.homepage || '',
      language: repo.language || '',
      stars: repo.stargazers_count || 0,
      forks: repo.forks_count || 0,
      topics: Array.isArray(repo.topics) ? repo.topics : [],
      pushedAt: repo.pushed_at || '',
      updatedAt: repo.updated_at || '',
      hasPages: Boolean(repo.has_pages),
      archived: Boolean(repo.archived),
      release: null
    }));

  // Release tags are only needed for cards we actually render.
  const wanted = repos.filter((repo) => (
    featured.has(repo.name.toLowerCase())
    || repo.topics.includes(topics.flagship || 'flagship')
    || repo.topics.includes(topics.system || 'portfolio-system')
  ));

  for (const repo of wanted) {
    repo.release = await latestRelease(`${user}/${repo.name}`);
  }

  repos.sort(sortByPush);

  const payload = {
    syncedAt: new Date().toISOString(),
    profile: {
      login: profile ? profile.login : user,
      name: profile ? profile.name : '',
      publicRepos: profile ? profile.public_repos : repos.length,
      followers: profile ? profile.followers : 0
    },
    repos
  };

  let previous = null;
  try {
    previous = JSON.parse(await readFile(OUT_FILE, 'utf8'));
  } catch (error) {
    previous = null;
  }

  if (previous && stable(previous) === stable(payload)) {
    console.log('[sync] no changes, github-cache.json left as is');
    return;
  }

  await writeFile(OUT_FILE, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  const releases = repos.filter((repo) => repo.release).length;
  console.log(`[sync] wrote github-cache.json · ${repos.length} repos · ${releases} release tags`);
}

main().catch((error) => {
  console.error(`[sync] failed: ${error.message}`);
  process.exitCode = 1;
});
