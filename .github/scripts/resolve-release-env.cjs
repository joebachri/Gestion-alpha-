#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const rootDir = path.resolve(__dirname, '..', '..');
const rootPkgPath = path.join(rootDir, 'package.json');
const pcPkgPath = path.join(rootDir, 'gestion-antiquite-pc', 'package.json');

const syncPcPackage = process.argv.includes('--sync-pc');
const tagPrefix = (process.env.TAG_PREFIX || 'pc-v').trim();

const rootPkg = JSON.parse(fs.readFileSync(rootPkgPath, 'utf8'));
let version = String(rootPkg.version || '1.0.0').trim().replace(/^v/i, '');

const githubRef = String(process.env.GITHUB_REF || '').trim();
const githubRefName = String(process.env.GITHUB_REF_NAME || '').trim();
if (tagPrefix && githubRef.startsWith(`refs/tags/${tagPrefix}`)) {
  const escaped = tagPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tagVer = githubRefName.replace(new RegExp(`^${escaped}`, 'i'), '').trim();
  if (tagVer) {
    version = tagVer;
  }
}

if (syncPcPackage && fs.existsSync(pcPkgPath)) {
  const pcPkg = JSON.parse(fs.readFileSync(pcPkgPath, 'utf8'));
  pcPkg.version = version;
  fs.writeFileSync(pcPkgPath, `${JSON.stringify(pcPkg, null, 2)}\n`, 'utf8');
}

const fullRepo =
  String(process.env.RAW_GITHUB_REPOSITORY || process.env.GITHUB_REPOSITORY || '').trim() ||
  `${String(process.env.REPO_OWNER || '').trim()}/${String(process.env.REPO_NAME || '').trim()}`;

const slashIdx = fullRepo.indexOf('/');
const owner = slashIdx > 0 ? fullRepo.slice(0, slashIdx) : String(process.env.REPO_OWNER || '').trim();
const repo = slashIdx > 0 ? fullRepo.slice(slashIdx + 1) : String(process.env.REPO_NAME || '').trim();

const defaultPublicUrl = `https://${owner.toLowerCase()}.github.io/${repo}`;
const rawCustom = String(process.env.CUSTOM_PUBLIC_URL || '').trim().replace(/\/+$/, '');
const publicUrl = /^https:\/\//i.test(rawCustom) ? rawCustom : defaultPublicUrl;
const manifestUrl = `${publicUrl}/version.json`;

const lines = [
  `APP_VERSION=${version}`,
  `RESOLVED_REPO_OWNER=${owner}`,
  `RESOLVED_REPO_NAME=${repo}`,
  `RESOLVED_PUBLIC_URL=${publicUrl}`,
  `UPDATE_MANIFEST_URL=${manifestUrl}`,
];

const githubEnvPath = process.env.GITHUB_ENV;
if (githubEnvPath) {
  fs.appendFileSync(githubEnvPath, `${lines.join('\n')}\n`, 'utf8');
}

console.log('[resolve-release-env]', {
  version,
  owner,
  repo,
  publicUrl,
  manifestUrl,
  syncPcPackage,
});
