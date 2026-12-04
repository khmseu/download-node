#!/usr/bin/env node
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const console_1 = require("console");
const decompress_bzip2_1 = __importDefault(require("decompress-bzip2"));
const decompress_tar_1 = __importDefault(require("decompress-tar"));
const decompress_tarbz2_1 = __importDefault(require("decompress-tarbz2"));
const decompress_targz_1 = __importDefault(require("decompress-targz"));
const decompress_tarxz_1 = __importDefault(require("@hola.org/decompress-tarxz"));
const decompress_unzip_1 = __importDefault(require("decompress-unzip"));
const promises_1 = require("fs/promises");
const path_1 = require("path");
const url_1 = require("url");
const start_url = "https://nodejs.org/en/download/";
async function download(url, directory) {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Download failed: ${response.status} ${response.statusText}`);
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    await (0, promises_1.mkdir)(directory, { recursive: true });
    await (0, promises_1.writeFile)((0, path_1.join)(directory, (0, path_1.basename)(new url_1.URL(url).pathname)), buffer);
    return buffer;
}
function getHrefs(html) {
    return Array.from(html.matchAll(/\bhref\s*=\s*(["'])(.*?)\1/gi), (match) => match[2]);
}
(async () => {
    try {
        const { default: Decompress } = await import("@xhmikosr/decompress");
        let html;
        try {
            html = await download(start_url, "work");
        }
        catch (e) {
            (0, console_1.error)("catch: Download:", { start_url, e });
        }
        const urls = getHrefs(html?.toString("utf8") ?? "");
        let todo = [];
        for (const u_s of urls) {
            const u = new url_1.URL(u_s, start_url);
            if (u.hostname.match(/nodejs\.org$/i) &&
                u.pathname.match(/^\/dist\//i) &&
                !u.pathname.match(/[0-9]$/))
                todo.push(u);
        }
        // log(todo);
        try {
            await Promise.all(todo.map((u) => download(u.href, "dist")
                .catch((e) => {
                (0, console_1.error)("catch: Download:", { u, e });
                return e;
            })
                .then((v) => {
                (0, console_1.log)(`Got ${u.href}`);
                return v;
            })));
        }
        catch (e) {
            (0, console_1.error)("catch: Download.all:", { e });
        }
        (0, console_1.log)("\nDone, extracting binaries");
        const targ = (0, path_1.join)("dist", "binaries");
        await (0, promises_1.mkdir)(targ, { recursive: true });
        Promise.all(todo.map((u) => {
            try {
                const p = path_1.posix.parse(u.pathname);
                const dist = (0, path_1.join)("dist", p.base);
                return Decompress(dist, targ, {
                    filter: (file) => {
                        try {
                            const ret = (0, path_1.basename)(file.path) == "node.exe" ||
                                ((0, path_1.basename)(file.path) == "node" &&
                                    (0, path_1.basename)((0, path_1.dirname)(file.path)) == "bin");
                            return ret;
                        }
                        catch (e) {
                            (0, console_1.error)("catch: filter:", { file, e });
                            return false;
                        }
                    },
                    map: (file) => {
                        try {
                            let pieces = file.path.split(path_1.sep);
                            const fn = pieces.pop();
                            file.path = (0, path_1.join)(pieces[0], fn);
                            return file;
                        }
                        catch (e) {
                            (0, console_1.error)("catch: map:", { file, e });
                            return file;
                        }
                    },
                    plugins: [
                        (0, decompress_bzip2_1.default)(),
                        (0, decompress_tar_1.default)(),
                        (0, decompress_tarbz2_1.default)(),
                        (0, decompress_targz_1.default)(),
                        (0, decompress_tarxz_1.default)(),
                        (0, decompress_unzip_1.default)(),
                    ],
                })
                    .catch((e) => {
                    (0, console_1.error)("catch: Decompress:", { u, e });
                    return e;
                })
                    .then((v) => {
                    (0, console_1.log)(`Unpacked ${dist}`);
                    return v;
                });
            }
            catch (e) {
                (0, console_1.error)("catch: Decompress:", { u, e });
                return undefined;
            }
        }));
        (0, console_1.log)("\nDone.");
    }
    catch (e) {
        (0, console_1.error)("catch: global:", { e });
    }
})();
