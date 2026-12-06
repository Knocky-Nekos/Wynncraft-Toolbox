// vite.config.ts
import { defineConfig } from "vite";
import solidPlugin from "vite-plugin-solid";
import fs from "fs";
import path from "path";
import os from "os";

function getUserDataDir() {
	const home = os.homedir();
	const appName = "wynncraft-toolbox";
	if (process.platform === "win32") return path.join(process.env.APPDATA || path.join(home, "AppData", "Roaming"), appName);
	if (process.platform === "darwin") return path.join(home, "Library", "Application Support", appName);
	return path.join(process.env.XDG_CONFIG_HOME || path.join(home, ".config"), appName);
}

function getEngineDir(): string {
	try {
		const hint = JSON.parse(fs.readFileSync(path.join(process.cwd(), ".wb-engine-path.json"), "utf-8"));
		if (hint.userData) {
			let custom: string | null = null;
			try {
				custom = JSON.parse(fs.readFileSync(path.join(hint.userData, "config.json"), "utf-8")).customDataPath || null;
			} catch {}
			return path.join(custom || path.join(hint.userData, "wynn_data"), "wb_engine");
		}
	} catch {}
	const userData = getUserDataDir();
	let custom: string | null = null;
	try {
		custom = JSON.parse(fs.readFileSync(path.join(userData, "config.json"), "utf-8")).customDataPath || null;
	} catch {}
	return path.join(custom || path.join(userData, "wynn_data"), "wb_engine");
}

// Wynnbuilder builds some URLs as `${base}/data/...` where base already ends
// in "/", producing "//data/...". Collapse duplicate slashes before matching.
function normalizeUrlPath(raw: string): string {
	return raw.replace(/\/{2,}/g, "/");
}

function resolveEngineFile(engineRoot: string, urlPath: string): string | null {
	let rel = urlPath.replace(/^\/+/, "");
	if (rel.startsWith("wb/")) rel = rel.slice(3);
	const parts = rel.split("/");
	const candidates = [rel, ...parts.slice(1).map((_, i) => parts.slice(i + 2).join("/"))];
	for (const c of candidates) {
		if (!c) continue;
		const f = path.normalize(path.join(engineRoot, c));
		if (f.startsWith(engineRoot) && fs.existsSync(f) && fs.statSync(f).isFile()) return f;
	}
	return null;
}

const MIME: Record<string, string> = {
	".html": "text/html",
	".js": "text/javascript",
	".mjs": "text/javascript",
	".css": "text/css",
	".json": "application/json",
	".png": "image/png",
	".webp": "image/webp",
	".svg": "image/svg+xml",
	".woff": "font/woff",
	".woff2": "font/woff2",
	".txt": "text/plain",
	".ico": "image/x-icon",
};

const ENGINE_PREFIXES = ["/wb/", "/data/", "/thirdparty/", "/js/", "/css/", "/media/"];

export default defineConfig({
	plugins: [
		solidPlugin(),
		{
			name: "wb-engine-routes",
			configureServer(server) {
				server.middlewares.use((req, res, next) => {
					const raw = decodeURIComponent((req.url || "").split("?")[0]);
					const urlPath = normalizeUrlPath(raw);
					if (!ENGINE_PREFIXES.some((p) => urlPath.startsWith(p))) return next();

					const engineRoot = getEngineDir();
					const file = resolveEngineFile(engineRoot, urlPath);
					if (file) {
						const ext = path.extname(file);
						res.setHeader("Content-Type", MIME[ext] || (ext === "" ? "text/javascript" : "application/octet-stream"));
						res.setHeader("Cache-Control", "no-store");
						fs.createReadStream(file).pipe(res);
						return;
					}
					// Never fall through to the SPA fallback (that caused recursive frames).
					console.log("[wb-engine] MISSING:", raw, "-> looked in", engineRoot);
					res.statusCode = 404;
					res.setHeader("Content-Type", "text/plain");
					res.end("Engine file missing: " + raw + "\nEngine folder: " + engineRoot);
				});
			},
		},
	],
	server: { port: 5173 },
	build: {
		target: "esnext",
		outDir: "dist",
		emptyOutDir: true,
		chunkSizeWarningLimit: 1000,
		rollupOptions: {
			output: {
				manualChunks(id) {
					if (id.includes("node_modules")) {
						return id.toString().split("node_modules/")[1].split("/")[0].toString();
					}
				},
			},
		},
	},
	base: "./",
});
