import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const desktopDir = dirname(fileURLToPath(import.meta.url));
const frontendDist = resolve(desktopDir, '..', 'dist');
const embeddedDist = resolve(desktopDir, 'dist');
const appIcon = resolve(desktopDir, 'build', 'appicon.png');
const windowsIcon = resolve(desktopDir, 'build', 'windows', 'icon.ico');

await rm(embeddedDist, { recursive: true, force: true });
await cp(frontendDist, embeddedDist, { recursive: true });
await mkdir(dirname(appIcon), { recursive: true });
await cp(resolve(desktopDir, '..', 'public', 'assets', 'nazmli-icon.png'), appIcon);
await rm(windowsIcon, { force: true });
