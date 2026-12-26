/*
  Shrinks the source models into what the two rope scenes load: one small .glb with the shape only, and WebP textures
  beside it. Keeping textures out of the .glb means the browser never needs blob: files, so the security policy stays
  as it is. The tools are not site dependencies:

    npm install --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions meshoptimizer
    node art/models.mjs <folder with the source .glb files> [names]
*/
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const tools = createRequire(join(process.env.TOOLS ?? process.cwd(), 'x.js'));
const load = (name) => import(tools.resolve(name));
const { NodeIO } = await load('@gltf-transform/core');
const { ALL_EXTENSIONS } = await load('@gltf-transform/extensions');
const { dedup, prune, quantize, reorder, simplify, weld } = await load('@gltf-transform/functions');
const { MeshoptEncoder, MeshoptSimplifier } = await load('meshoptimizer');
const sharp = (await load('sharp')).default;

const from = process.argv[2];
const to = new URL('../src/assets/stage/', import.meta.url).pathname;
mkdirSync(to, { recursive: true });

// name: source file, share of triangles kept, sizes of the colour, roughness/metal and normal textures (0 = left out)
const only = process.argv.slice(3);
const models = {
  carabiner: ['climbing-carabiner', 0.3, 0, 0, 512],
  laptop: ['open-laptop-computer', 0.42, 1024, 512, 512],
  axe: ['ice-axe', 0.5, 768, 512, 512],
  phone: ['retro-flip-phone', 0.5, 1024, 512, 512],
  clipboard: ['clipboard', 0.8, 768, 512, 512],
  boot: ['brown-hiking-boot', 0.5, 2048, 512, 2048],
  helmet: ['black-motorcycle-helmet', 0.5, 1024, 0, 0],
};

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;
await MeshoptEncoder.ready;

for (const [name, [file, ratio, ...sizes]] of Object.entries(models)) {
  if (only.length && !only.includes(name)) continue;
  const doc = await io.read(join(from, `${file}.glb`));
  const material = doc.getRoot().listMaterials()[0];
  const maps = [material.getBaseColorTexture(), material.getMetallicRoughnessTexture(), material.getNormalTexture()];
  for (const [i, kind] of ['color', 'orm', 'normal'].entries()) {
    if (!sizes[i]) continue;
    await sharp(maps[i].getImage())
      .resize(sizes[i])
      .webp({ quality: kind === 'color' ? 80 : 74, effort: 6, smartSubsample: true })
      .toFile(join(to, `${name}-${kind}.webp`));
  }
  for (const primitive of doc.getRoot().listMeshes()[0].listPrimitives()) primitive.setMaterial(null);
  await doc.transform(
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.002 }),
    reorder({ encoder: MeshoptEncoder }),
    quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }),
    dedup(),
    prune({ keepAttributes: true }),
  );
  await io.write(join(to, `${name}.glb`), doc);
  const p = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  console.log(name, p.getAttribute('POSITION').getCount(), 'points', p.getIndices().getCount() / 3, 'triangles');
}
