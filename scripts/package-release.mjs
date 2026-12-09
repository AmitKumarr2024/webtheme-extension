import { createWriteStream } from "node:fs";
import { mkdir, readFile, readdir, stat } from "node:fs/promises";
import { basename, relative, resolve, sep } from "node:path";
import { finished } from "node:stream/promises";
import { ZipFile } from "yazl";

const root = process.cwd();
const distDirectory = resolve(root, "dist");
const releaseDirectory = resolve(root, "release");
const manifestPath = resolve(distDirectory, "manifest.json");

async function collectFiles(directory) {
  const entries = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const fullPath = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      entries.push(...(await collectFiles(fullPath)));
    } else if (entry.isFile()) {
      const relativePath = relative(distDirectory, fullPath)
        .split(sep)
        .join("/");
      if (!isDevelopmentArtifact(relativePath)) {
        entries.push({ fullPath, relativePath });
      }
    }
  }
  return entries;
}

function isDevelopmentArtifact(path) {
  return (
    path.endsWith(".map") ||
    /(^|\/)(?:tests?|playwright|devtools?)(\/|$)/i.test(path) ||
    /(?:^|\/)[^/]*\.dev\.[^/]+$/i.test(path)
  );
}

function readZipEntryNames(buffer) {
  const endSignature = Buffer.from([0x50, 0x4b, 0x05, 0x06]);
  const endOffset = buffer.lastIndexOf(endSignature);
  if (endOffset < 0 || endOffset + 22 > buffer.length) {
    throw new Error("Release ZIP is missing its end-of-directory record.");
  }

  const entryCount = buffer.readUInt16LE(endOffset + 10);
  let offset = buffer.readUInt32LE(endOffset + 16);
  const names = [];
  for (let index = 0; index < entryCount; index += 1) {
    if (buffer.readUInt32LE(offset) !== 0x02014b50) {
      throw new Error("Release ZIP has an invalid central directory entry.");
    }
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    names.push(buffer.toString("utf8", offset + 46, offset + 46 + nameLength));
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return names;
}

const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
if (typeof manifest.version !== "string" || !manifest.version.trim()) {
  throw new Error("Built manifest does not contain a valid version.");
}

const files = await collectFiles(distDirectory);
const expectedPaths = files.map(({ relativePath }) => relativePath).sort();
for (const requiredPath of ["manifest.json", "content.js", "background.js"]) {
  if (!expectedPaths.includes(requiredPath)) {
    throw new Error(`Built extension is missing ${requiredPath}.`);
  }
}

await mkdir(releaseDirectory, { recursive: true });
const zipPath = resolve(
  releaseDirectory,
  `webpage-bulb-${manifest.version}.zip`,
);
const archive = new ZipFile();
const output = createWriteStream(zipPath);
const outputFinished = finished(output);
archive.outputStream.pipe(output);
archive.on("error", (error) => output.destroy(error));

for (const file of files) {
  archive.addFile(file.fullPath, file.relativePath, { compress: true });
}
archive.end();
await outputFinished;

const archivedPaths = readZipEntryNames(await readFile(zipPath)).sort();
if (
  archivedPaths.length !== expectedPaths.length ||
  archivedPaths.some((path, index) => path !== expectedPaths[index])
) {
  throw new Error("Release ZIP contents do not match the filtered dist files.");
}

for (const path of archivedPaths) {
  if (isDevelopmentArtifact(path)) {
    throw new Error(`Development artifact was included in the ZIP: ${path}`);
  }
}

const outputStats = await stat(zipPath);
console.log(
  `Created ${basename(zipPath)} (${(outputStats.size / 1024 / 1024).toFixed(2)} MiB, ${archivedPaths.length} files).`,
);
