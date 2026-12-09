import { resolve } from "node:path";
import sharp from "sharp";

const source = resolve(process.cwd(), "public/icons/webpage-bulb.svg");
const sizes = [16, 32, 48, 128];

for (const size of sizes) {
  await sharp(source, { density: 384 })
    .resize(size, size, { fit: "contain" })
    .png()
    .toFile(resolve(process.cwd(), `public/icons/icon${size}.png`));
}

console.log(`Generated extension icons at ${sizes.join(", ")} px.`);
