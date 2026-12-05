import {transformAsync} from "@babel/core";
import resolve from '@rollup/plugin-node-resolve';
import commonjs from "@rollup/plugin-commonjs";
import postcss from "rollup-plugin-postcss";
import replace from "@rollup/plugin-replace";
import url from "@rollup/plugin-url";
import terser from "@rollup/plugin-terser";

import {createRequire} from "module";
const require = createRequire(import.meta.url);
const packageJson = require("./package.json");
const peerDependencies = Object.keys(packageJson.peerDependencies);
const extensions = [
    '.js', '.jsx', '.ts', '.tsx'
];

export default {
    input: './src/index.ts',
    output: [
        {
            dir: './dist/cjs/',
            format: 'cjs',
            interop: 'auto'
        },
        {
            dir: './dist/esm/',
            format: 'esm',
            entryFileNames: '[name].mjs',
            chunkFileNames: '[name]-[hash].mjs',
            plugins: [{
                name: 'esm-declaration-entry',
                generateBundle() {
                    this.emitFile({
                        type: 'asset',
                        fileName: 'index.d.mts',
                        source: 'export * from "./src/index.js";\n'
                    });
                }
            }]
        },
    ],
    plugins: [
        postcss ({
            modules: {
                localsConvention: 'camelCase',
            },
            inject: true,
        }),
        commonjs({
            include: /node_modules/,
            requireReturnsDefault: "auto"
        }),
        resolve({extensions}),
        replace({
            'process.env.NODE_ENV': JSON.stringify('production'),
            preventAssignment: true
        }),
        {
            name: 'babel',
            transform(code, filename) {
                if (/[/\\]node_modules[/\\]/.test(filename) || !extensions.some(extension => filename.endsWith(extension))) {
                    return null;
                }
                return transformAsync(code, {filename, sourceMaps: true, envName: 'production'});
            }
        },
        url({
            include : [
                '**/*.svg', '**/*.png', '**/*.jp(e)?g', '**/*.gif', '**/*.webp', '**/*.woff2', '**/*.woff',
                '**/*.ttf', '**/*.otf', '**/*.eot'
            ],
            // Data URLs work in dependency prebundles and in both Node entry points.
            limit: Infinity
        }),
        terser()
    ],
    external: id => peerDependencies.some(dependency => id === dependency || id.startsWith(dependency + "/"))
}
