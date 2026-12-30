import type { ImageMetadata } from "astro";

/**
 * Project pictures, found by folder: src/assets/projects/<project id>/<NN>-<name>.webp.
 * The number sets the order (the first is the card's cover) and the name becomes the caption and alt text.
 * An animation keeps a still frame next to it as <NN>-<name>.poster.webp. `npm run shots` writes all of this.
 */
export interface Shot {
	/** "01-chart-editor.webp" gives "Chart editor". */
	caption: string;
	image: ImageMetadata;
	/** Still frame of an animated picture. */
	poster?: ImageMetadata;
}

const files = import.meta.glob<{ default: ImageMetadata }>("../assets/projects/**/*.{webp,png,jpg,jpeg,avif,gif}", {
	eager: true,
});

const byProject = new Map<string, Shot[]>();
const posters = new Map<string, ImageMetadata>();
const entries = Object.entries(files)
	.map(([path, mod]) => ({ path: path.replace("../assets/projects/", ""), image: mod.default }))
	.sort((a, b) => a.path.localeCompare(b.path, "en", { numeric: true }));

const POSTER = /\.poster\.\w+$/;
for (const { path, image } of entries) if (POSTER.test(path)) posters.set(path.replace(POSTER, ""), image);
for (const { path, image } of entries) {
	if (POSTER.test(path)) continue;
	const [id, file, ...rest] = path.split("/");
	if (!file || rest.length > 0) {
		throw new Error(`src/assets/projects/${path}: put pictures in a folder named after the project id.`);
	}
	const words = file
		.replace(/\.\w+$/, "")
		.replace(/^\d+-/, "")
		.replaceAll("-", " ");
	const shot: Shot = {
		caption: words.charAt(0).toUpperCase() + words.slice(1),
		image,
		poster: posters.get(path.replace(/\.\w+$/, "")),
	};
	byProject.set(id, [...(byProject.get(id) ?? []), shot]);
}

export const getShots = (projectId: string): Shot[] => byProject.get(projectId) ?? [];

/** A misspelt folder would otherwise just leave its project on the placeholder. */
export function assertShotFolders(projectIds: string[]) {
	const unknown = [...byProject.keys()].filter((id) => !projectIds.includes(id));
	if (unknown.length > 0) {
		throw new Error(`src/assets/projects: no project in projects.yaml has the id ${unknown.join(", ")}.`);
	}
}
