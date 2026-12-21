// Downloads the CC0 Poly Haven models used by build_login_site.py (glTF, 1k textures)
// into scripts/blender/assets/polyhaven/<asset>/. Run: node scripts/blender/fetch_assets.mjs
import { mkdir, writeFile, stat } from 'node:fs/promises';
import path from 'node:path';

const ASSETS = ['island_tree_01', 'island_tree_02'];
const ROOT = path.resolve('scripts/blender/assets/polyhaven');

async function get(url, dest) {
  try {
    await stat(dest);
    return; // already downloaded
  } catch {}
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  await mkdir(path.dirname(dest), { recursive: true });
  await writeFile(dest, Buffer.from(await res.arrayBuffer()));
}

for (const id of ASSETS) {
  const info = await (await fetch(`https://api.polyhaven.com/files/${id}`)).json();
  const g = info.gltf['1k'].gltf;
  const dir = path.join(ROOT, id);
  const jobs = [get(g.url, path.join(dir, path.basename(new URL(g.url).pathname)))];
  for (const [rel, f] of Object.entries(g.include ?? {})) {
    const dest = path.resolve(dir, rel);
    if (!dest.startsWith(dir)) throw new Error(`unexpected path ${rel}`);
    jobs.push(get(f.url, dest));
  }
  await Promise.all(jobs);
  console.log('ok', id);
}
