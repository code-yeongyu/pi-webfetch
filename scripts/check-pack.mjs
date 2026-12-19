import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const [pack] = JSON.parse(readFileSync(0, "utf8"));
const manifest = JSON.parse(readFileSync("package.json", "utf8"));
const paths = pack.files.map(({ path }) => path);
const sources = readdirSync("src", { recursive: true })
	.filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts"))
	.map((file) => `src/${file.replaceAll("\\", "/")}`);

assert.equal(pack.id, `${manifest.name}@${manifest.version}`);
for (const entry of manifest.pi.extensions) assert.ok(paths.includes(entry.replace(/^\.\//, "")), entry);
assert.deepEqual(new Set(paths), new Set(["CHANGELOG.md", "LICENSE", "README.md", "package.json", ...sources]));
console.log(`${pack.id}: ${paths.length} files, ${pack.size} bytes`);
