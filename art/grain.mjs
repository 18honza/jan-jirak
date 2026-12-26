/* The fine grain on the charcoal ground: a 128 px tile in four grey levels.   node art/grain.mjs */
import sharp from 'sharp';

const SIZE = 128;
let seed = 7;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const pixels = Buffer.alloc(SIZE * SIZE * 2);
for (let i = 0; i < SIZE * SIZE; i++) {
  const level = Math.floor(random() * 4);
  pixels[i * 2] = level > 1 ? 255 : 0;
  pixels[i * 2 + 1] = [13, 4, 4, 11][level];
}
await sharp(pixels, { raw: { width: SIZE, height: SIZE, channels: 2 } })
  .png({ palette: true, colours: 4, compressionLevel: 9 })
  .toFile(new URL('../src/assets/grain.png', import.meta.url).pathname);
