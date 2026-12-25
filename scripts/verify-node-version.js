#!/usr/bin/env node

/**
 * Verify Node.js version meets project requirements
 * Usage: node scripts/verify-node-version.js
 */

const fs = require('fs');
const path = require('path');

const COLORS = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
};

function log(message, color = COLORS.reset) {
  console.log(`${color}${message}${COLORS.reset}`);
}

function getCurrentNodeVersion() {
  return process.version.slice(1); // Remove 'v' prefix
}

function getRequiredNodeVersion() {
  try {
    const packageJsonPath = path.join(__dirname, '..', 'package.json');
    const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
    return packageJson.engines?.node || '^22.18.0 || ^24.11.0 || >=26.0.0';
  } catch (error) {
    log(`Error reading package.json: ${error.message}`, COLORS.red);
    process.exit(1);
  }
}

function getNvmrcVersion() {
  try {
    const nvmrcPath = path.join(__dirname, '..', '.nvmrc');
    if (!fs.existsSync(nvmrcPath)) {
      return null;
    }
    return fs.readFileSync(nvmrcPath, 'utf8').trim();
  } catch (error) {
    return null;
  }
}

function compareVersions(current, required) {
  const currentParts = current.split('.').map(Number);
  const requiredParts = required.split('.').map(Number);

  for (let i = 0; i < 3; i++) {
    if (currentParts[i] > requiredParts[i]) return 1;
    if (currentParts[i] < requiredParts[i]) return -1;
  }
  return 0;
}

// Supports the forms used in package.json engines: `^x.y.z` and `>=x.y.z`,
// joined with `||`.
function satisfiesRequirement(current, requirement) {
  // Like npm's engines check: prereleases count, but sort below their release.
  const [version, prerelease] = current.split('-');

  return requirement.split('||').some((range) => {
    const match = range.trim().match(/^(\^|>=)\s*(\d+\.\d+\.\d+)$/);
    if (!match) {
      throw new Error(`Unsupported Node.js version range: ${range.trim()}`);
    }
    const [, operator, minimum] = match;
    const sameMajor = version.split('.')[0] === minimum.split('.')[0];
    const comparison = compareVersions(version, minimum);
    const highEnough = prerelease ? comparison > 0 : comparison >= 0;
    return highEnough && (operator === '>=' || sameMajor);
  });
}

function main() {
  log('\n🔍 Node.js Version Verification\n', COLORS.blue);

  const currentVersion = getCurrentNodeVersion();
  const requiredVersionSpec = getRequiredNodeVersion();
  const nvmrcVersion = getNvmrcVersion();

  log(`Current Node.js version: ${currentVersion}`, COLORS.blue);
  log(`Required version: ${requiredVersionSpec}`, COLORS.blue);
  if (nvmrcVersion) {
    log(`.nvmrc version: ${nvmrcVersion}`, COLORS.blue);
  }
  log(''); // Empty line

  if (satisfiesRequirement(currentVersion, requiredVersionSpec)) {
    log('✅ Node.js version meets requirements', COLORS.green);

    if (nvmrcVersion && currentVersion !== nvmrcVersion) {
      log(
        `⚠️  Note: Current version (${currentVersion}) differs from .nvmrc (${nvmrcVersion})`,
        COLORS.yellow
      );
      log(
        '   This is OK as long as it meets minimum requirements',
        COLORS.yellow
      );
    }

    process.exit(0);
  } else {
    log(`❌ Unsupported Node.js version!`, COLORS.red);
    log(`   Current: ${currentVersion}`, COLORS.red);
    log(`   Required: ${requiredVersionSpec}`, COLORS.red);
    log('', COLORS.reset);
    log('Please install a supported version:', COLORS.yellow);
    log('  - Using nvm: nvm install 22.18.0 && nvm use 22.18.0', COLORS.yellow);
    log('  - Using fnm: fnm install 22.18.0 && fnm use 22.18.0', COLORS.yellow);
    log('  - Or download from: https://nodejs.org', COLORS.yellow);
    process.exit(1);
  }
}

main();
