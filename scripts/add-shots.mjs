/**
 * Adds pictures to a project: npm run shots -- <project id> <file or folder>...
 *
 * Writes src/assets/projects/<project id>/<NN>-<name>.webp, numbered after the ones already there.
 * Stills are capped at 2000px wide and lose their metadata. GIFs become animated WebP plus a .poster.webp still.
 * The name comes from the source file ("Chart editor.png" gives chart-editor) and is shown as the caption;
 * default screenshot names become "screen". Rename or renumber files afterwards to change captions or order.
 */
import { mkdir, readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(import.meta.dirname, "..");
const MAX_WIDTH = 2000;
const PICTURE = /\.(png|jpe?g|webp|avif|gif)$/i;

const [id, ...inputs] = process.argv.slice(2);
if (!id || inputs.length === 0) {
	console.error("Usage: npm run shots -- <project id> <file or folder>...");
	process.exit(1);
}
const yaml = await readFile(path.join(ROOT, "src/data/projects.yaml"), "utf8");
const ids = [...yaml.matchAll(/^- id: ([\w-]+)/gm)].map((m) => m[1]);
if (!ids.includes(id)) {
	console.error(`No project with the id "${id}". Ids: ${ids.join(", ")}`);
	process.exit(1);
}

const sources = [];
for (const input of inputs) {
	if ((await stat(input)).isDirectory()) {
		const names = (await readdir(input)).filter((n) => PICTURE.test(n));
		names.sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
		sources.push(...names.map((n) => path.join(input, n)));
	} else if (PICTURE.test(input)) sources.push(input);
	else console.warn(`Skipped ${input}: not a picture`);
}

const slug = (file) => {
	const name = path.parse(file).name;
	if (/^(screenshot|screen shot|img|image|animation)\b/i.test(name)) return "screen";
	const words = name.replace(/^\d+[-_. ]+/, "").toLowerCase();
	return words.replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "screen";
};

const dir = path.join(ROOT, "src/assets/projects", id);
await mkdir(dir, { recursive: true });
let n = Math.max(0, ...(await readdir(dir)).map((f) => Number.parseInt(f, 10) || 0));

for (const source of sources) {
	n += 1;
	const base = path.join(dir, `${String(n).padStart(2, "0")}-${slug(source)}`);
	const animated = ((await sharp(source).metadata()).pages ?? 1) > 1;
	const resize = { width: MAX_WIDTH, withoutEnlargement: true };
	const out = await sharp(source, { animated })
		.rotate()
		.resize(resize)
		.webp({ quality: animated ? 70 : 88, effort: 5 })
		.toFile(`${base}.webp`);
	if (animated) await sharp(source).resize(resize).webp({ quality: 88 }).toFile(`${base}.poster.webp`);
	console.log(`${path.relative(ROOT, base)}.webp  ${Math.round(out.size / 1024)} KB${animated ? "  (animated)" : ""}`);
}
