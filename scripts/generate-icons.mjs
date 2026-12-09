import { resolve } from "node:path";
import sharp from "sharp";

const source = resolve(process.cwd(), "public/icons/Icon.png");
const sizes = [16, 32, 48, 128];

for (const size of sizes) {
  await sharp(source)
    .resize(size, size, { fit: "cover" })
    .png()
    .toFile(resolve(process.cwd(), `public/icons/icon${size}.png`));
}

console.log(`Generated extension icons at ${sizes.join(", ")} px.`);
