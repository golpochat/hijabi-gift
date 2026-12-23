const fs = require('fs');
const path = require('path');

const apiRoot = path.join(__dirname, '..');
const workspaceRoot = path.join(apiRoot, '..', '..');
const generated = path.join(apiRoot, 'generated', 'prisma');

if (!fs.existsSync(path.join(generated, 'index.js'))) {
  console.warn('Prisma generated client not found at', generated);
  process.exit(0);
}

const clientDir = fs.realpathSync(path.dirname(require.resolve('@prisma/client/package.json')));
const prismaRoots = [
  path.join(clientDir, '..', '..', '.prisma'),
  path.join(apiRoot, 'node_modules', '.prisma'),
  path.join(workspaceRoot, 'node_modules', '.prisma'),
];
const linkType = process.platform === 'win32' ? 'junction' : 'dir';
const generatedReal = fs.realpathSync(generated);

function alreadyLinked(clientTarget) {
  try {
    return fs.realpathSync(clientTarget) === generatedReal;
  } catch {
    return false;
  }
}

for (const prismaRoot of prismaRoots) {
  const clientTarget = path.join(prismaRoot, 'client');
  try {
    fs.mkdirSync(prismaRoot, { recursive: true });
    if (alreadyLinked(clientTarget)) continue;
    fs.rmSync(clientTarget, { recursive: true, force: true });
    fs.symlinkSync(generated, clientTarget, linkType);
  } catch (err) {
    console.warn('Could not link Prisma client to', clientTarget, err instanceof Error ? err.message : err);
  }
}
