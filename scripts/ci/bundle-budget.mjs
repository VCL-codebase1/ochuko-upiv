import { readdir, stat } from 'node:fs/promises';

const directory = new URL(
  '../../apps/mobile/dist/_expo/static/js/',
  import.meta.url,
);
const maximum = 3 * 1024 * 1024;
for (const platform of ['android', 'ios']) {
  const files = await readdir(new URL(platform + '/', directory));
  const bundles = files.filter((file) => /\.(hbc|js)$/.test(file));
  if (!bundles.length) throw new Error('No bundles found for ' + platform);
  let bytes = 0;
  for (const file of bundles)
    bytes += (await stat(new URL(platform + '/' + file, directory))).size;
  console.log(platform + ' bundle bytes: ' + bytes + ' / ' + maximum);
  if (bytes > maximum)
    throw new Error(platform + ' bundle exceeds the 3 MiB budget');
}
