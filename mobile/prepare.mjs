import { cp, writeFile } from "node:fs/promises";
await cp("../web", "www", { recursive: true });
await writeFile("www/runtime.js", "window.localOnly = true;\n");
