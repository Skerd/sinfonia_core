import fs from "node:fs";
import path from "path";
import { fileURLToPath } from "node:url";
import {defineConfig, loadEnv, normalizePath, type Plugin} from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteStaticCopy } from 'vite-plugin-static-copy';
import {createRequire} from "node:module";
// import checker from "vite-plugin-checker";
import {visualizer} from "rollup-plugin-visualizer";
import { resolveSinfoniaApp } from "./scripts/sinfoniaApps";
import { studioSourcePlugin } from "./scripts/studioSourcePlugin";
import { buildViteModuleAliases, syncTsconfigModulePaths, } from "./scripts/moduleAliases";
import { resolveEnabledModules } from "./scripts/enabledModules";

const require = createRequire(import.meta.url);
const cMapsDir = normalizePath(
    path.join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'cmaps'),
);
const standardFontsDir = normalizePath(
    path.join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'standard_fonts'),
);
const wasmDir = normalizePath(
    path.join(path.dirname(require.resolve('pdfjs-dist/package.json')), 'wasm'),
);

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function sinfoniaAppHtmlPlugin(appHtmlPath: string, appId: string): Plugin {
    const rootHtmlPath = path.resolve(__dirname, "index.html");

    return {
        name: "sinfonia-app-html",
        buildStart() {
            if (!fs.existsSync(appHtmlPath)) {
                throw new Error(`Missing ${appHtmlPath} for client "${appId}".`);
            }
        },
        transformIndexHtml: {
            order: "pre",
            handler(html, ctx) {
                if (path.normalize(ctx.filename) !== path.normalize(rootHtmlPath)) {
                    return html;
                }
                return fs.readFileSync(appHtmlPath, "utf-8");
            },
        },
    };
}

/**
 * Serve / copy each client's own `apps/<id>/assets/` files at the same paths from the site root, overriding the shared
 * `public/` file there: its `favIcon.png`, its install manifest `manifest.webmanifest`, and its own `pwa/` icons (the
 * panel's carry "panel" under the "k").
 */
const APP_FILE_TYPES: Record<string, string> = {
    ".png": "image/png",
    ".webmanifest": "application/manifest+json",
};

function sinfoniaAppRootFilesPlugin(appRoot: string): Plugin {
    const assetsDir = path.join(appRoot, "assets");
    let outDir = path.resolve(__dirname, "dist");

    return {
        name: "sinfonia-app-root-files",
        configResolved(config) {
            outDir = path.resolve(config.root, config.build.outDir);
        },
        configureServer(server) {
            if (!fs.existsSync(assetsDir)) {
                return;
            }
            server.middlewares.use((req, res, next) => {
                const pathname = (req.url ?? "").split("?")[0] ?? "";
                const filePath = path.join(assetsDir, pathname);
                const contentType = APP_FILE_TYPES[path.extname(pathname)];
                if (!contentType || !filePath.startsWith(assetsDir + path.sep) || !fs.existsSync(filePath)) {
                    next();
                    return;
                }
                res.setHeader("Content-Type", contentType);
                res.setHeader("Cache-Control", "no-cache");
                fs.createReadStream(filePath).pipe(res);
            });
        },
        writeBundle() {
            if (!fs.existsSync(assetsDir)) {
                return;
            }
            fs.cpSync(assetsDir, outDir, {recursive: true});
        },
    };
}

/**
 * When a module selection is active, stub files under disabled `src/modules/<name>`
 * packages so eager contribution globs do not pull them into the graph.
 * `rolesPermissions.json` is left intact: the roles catalog in the database is global.
 * `enabledModules` comes from `resolveEnabledModules`, so it already includes `core` (which holds the shared
 * `apiClient`) and every `dependsOn` module.
 */
function enabledModulesExcludePlugin(enabledModules: string[] | null): Plugin {
    if (!enabledModules) {
        return {name: "sinfonia-enabled-modules"};
    }
    const enabled = new Set(enabledModules);
    const marker = "/src/modules/";

    return {
        name: "sinfonia-enabled-modules",
        enforce: "pre",
        load(id) {
            const normalized = id.split("?")[0]!.replace(/\\/g, "/");
            const idx = normalized.indexOf(marker);
            if (idx === -1) {
                return null;
            }
            const moduleName = normalized.slice(idx + marker.length).split("/")[0];
            if (!moduleName || enabled.has(moduleName)) {
                return null;
            }
            // The roles screen lists every permission stored in the database, including models
            // from modules that are disabled in this build. Keep their labels.
            if (normalized.endsWith("/rolesPermissions.json")) {
                return null;
            }
            if (/\.(?:[cm]?[jt]sx?)$/.test(normalized)) {
                return "export default undefined;\n";
            }
            if (normalized.endsWith(".json")) {
                return "{}\n";
            }
            return null;
        },
    };
}


export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, __dirname, "");
    const enabledModules = resolveEnabledModules(
        process.env.VITE_ENABLED_MODULES ?? env.VITE_ENABLED_MODULES,
        __dirname,
    );
    if (enabledModules) {
        // Vite loads client env after this callback and lets process.env win over .env files,
        // so the client's `import.meta.env.VITE_ENABLED_MODULES` sees the resolved list.
        process.env.VITE_ENABLED_MODULES = enabledModules.join(",");
    }
    const sinfoniaApp = resolveSinfoniaApp(
        process.env.VITE_SINFONIA_APP ?? env.VITE_SINFONIA_APP,
    );
    const apiProxyTarget = env.VITE_API_BASE_URL || "http://localhost:81";
    const wsProxyTarget = env.VITE_WS_BASE_URL || "ws://localhost:82";
    // Scan `src/modules/*` → `@${dir}Module` aliases; keep tsconfig `paths` in sync for the IDE.
    syncTsconfigModulePaths();

    return {
        base: "/",
        // Set per client by scripts/dev/arpeggio.mjs: dev servers sharing one deps cache corrupt each other.
        cacheDir: process.env.VITE_CACHE_DIR || undefined,
        plugins: [
            enabledModulesExcludePlugin(enabledModules),
            sinfoniaAppHtmlPlugin(sinfoniaApp.indexHtml, sinfoniaApp.appId),
            sinfoniaAppRootFilesPlugin(sinfoniaApp.appRoot),
            /* Studio only, dev server only: reads and writes maestro's `*.views.ts`. The
               plugin is `apply: "serve"`, so it cannot reach a production build. */
            studioSourcePlugin({
                maestroRoot: path.resolve(__dirname, "../maestro"),
                enabled: sinfoniaApp.appId === "studio",
            }),
            /* Overlay tsc/eslint during `vite` is optional. Left off because typecheck is
               `npm run typecheck` (aliases + tsc) and the overlay doubled that cost on every
               save. Re-enable locally if you want in-browser errors:
               import checker from "vite-plugin-checker";
               checker({ typescript: true }) */
            // checker({
            //     typescript: true
            // }),
            viteStaticCopy({
                targets: [
                    { src: cMapsDir, dest: "" },
                    { src: standardFontsDir, dest: "" },
                    { src: wasmDir, dest: "" },
                ],
            }),
            visualizer({
                filename: "dist/bundle-analysis.html",
                open: false,
                gzipSize: true,
                brotliSize: true,
            }),
            react(),
            tailwindcss(),
        ],
        resolve: {
            // Prefer .ts over stale compiled .js siblings under ../armonia/src (CJS exports break ESM named imports).
            extensions: [".ts", ".tsx", ".mts", ".mjs", ".js", ".jsx", ".json"],
            alias: {
                ...buildViteModuleAliases(),
                "armonia/": `${path.resolve(__dirname, "../armonia")}/`,
                "@": path.resolve(__dirname, "./src/"),
                react: path.resolve(__dirname, "node_modules/react"),
                "react-dom": path.resolve(__dirname, "node_modules/react-dom"),
            },
            dedupe: ["react", "react-dom"],
        },
        server: {
            proxy: {
                "/api": {
                    target: apiProxyTarget,
                    changeOrigin: false,
                    xfwd: true,
                    rewrite: (path) => path, // optional: if you want to remove /api from the request
                },
                "/ws": {
                    target: wsProxyTarget,
                    changeOrigin: true,
                    rewrite: (path) => path.replace("/ws", ""), // optional: if you want to remove /api from the request
                },
            },
        },
        build: {
            sourcemap: false,
            rollupOptions: {
                output: {
                    manualChunks(id) {
                        if (id.includes("node_modules")) {
                            if (
                                id.includes("pdfjs-dist") ||
                                id.includes("react-pdf")
                            )
                                return "vendor-pdf";
                            if (
                                id.includes("docx-preview") ||
                                id.includes("/xlsx") ||
                                id.endsWith("xlsx")
                            )
                                return "vendor-office";
                            // Recharts 3 uses @reduxjs/toolkit internally. Splitting them into separate chunks
                            // makes Rollup emit a circular import (redux chunk imports React hooks from charts chunk)
                            // while charts imports RTK — ESM init then runs vg()/React shim before `K` exists →
                            // "Cannot set properties of undefined (setting 'Activity')".
                            if (
                                id.includes("recharts") ||
                                id.includes("@reduxjs/toolkit") ||
                                id.includes("react-redux")
                            ) {
                                return "vendor-recharts-redux";
                            }
                            if (id.includes("leaflet")) return "vendor-leaflet";
                            if (id.includes("@radix-ui")) return "vendor-radix";
                        }

                        return undefined;
                    },
                },
            },
        },
        esbuild: process.env.NODE_ENV === "production" ? { drop: ["console", "debugger"]} : undefined,
    };
});
