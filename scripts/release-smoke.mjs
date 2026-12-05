import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const temp = await mkdtemp(join(tmpdir(), 'ui-library-release-'));
const npmCli = process.env.npm_execpath;
assert(npmCli, 'Run this test with npm run test:release');
const env = { ...process.env, npm_config_cache: process.env.npm_config_cache || join(temp, 'npm-cache') };

function run(command, args, cwd = root, capture = false) {
    return execFileSync(command, args, { cwd, env, stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit', encoding: 'utf8' });
}

function npm(args, cwd = root, capture = false) {
    return run(process.execPath, [npmCli, ...args], cwd, capture);
}

try {
    const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
    for (const dependency of ['react', 'react-dom', 'styled-components']) {
        assert(manifest.peerDependencies?.[dependency], `Missing peer dependency: ${dependency}`);
        assert(!manifest.dependencies?.[dependency], `Unexpected runtime dependency: ${dependency}`);
    }

    const packed = JSON.parse(npm(['pack', '--json', '--pack-destination', temp], root, true));
    const pack = Array.isArray(packed) ? packed[0] : packed[manifest.name];
    const tarball = join(temp, pack.filename);
    const files = new Set(pack.files.map(file => file.path));
    const entry = manifest.exports['.'];

    for (const path of [manifest.bin, manifest.main, manifest.module, manifest.types,
        entry.import.types, entry.require.types, entry.import.default, entry.require.default]) {
        assert(files.has(path.replace(/^\.\//, '')), `Missing from tarball: ${path}`);
    }

    for (const path of [manifest.main, manifest.module]) {
        const bundle = run('tar', ['-xOzf', tarball, `package/${path}`], root, true);
        assert.match(bundle, /["']react\/jsx-runtime["']/);
        assert.match(bundle, /["']styled-components["']/);
        assert.doesNotMatch(bundle, /jsxDEV|jsx-dev-runtime|react\.production\.js|react-dom\.production\.js|__REACT_DEVTOOLS_GLOBAL_HOOK__/);

        for (const [mime, asset] of [
            ['font/woff2', 'fonts/big-party-blue.woff2'],
            ['image/jpeg', 'images/olympia-park-munich-min.jpg']
        ]) {
            const payload = bundle.split(`data:${mime};base64,`)[1]?.match(/^[A-Za-z0-9+/=]+/);
            assert(payload, `Missing ${mime} in ${path}`);
            assert.deepEqual(Buffer.from(payload[0], 'base64'), await readFile(join(root, 'src/assets', asset)));
        }
    }

    for (const react of ['18.3.1', '19.0.0']) {
        const major = react.split('.')[0];
        const consumer = join(temp, `react-${major}`);
        await mkdir(consumer);
        await cp(join(root, 'scripts/consumer'), consumer, { recursive: true });
        await writeFile(join(consumer, 'package.json'), JSON.stringify({
            name: `ui-library-smoke-react-${major}`,
            private: true,
            type: 'module',
            dependencies: {
                'ui-library': `file:../${pack.filename}`,
                react,
                'react-dom': react,
                'styled-components': '^6.1.11'
            },
            devDependencies: {
                '@types/react': `^${major}.0.0`,
                '@types/react-dom': `^${major}.0.0`,
                'playwright-core': '1.65.2',
                typescript: '5.9.3',
                vite: '8.4.1'
            }
        }));
        npm(['install', '--no-audit', '--no-fund'], consumer);
        npm(['exec', '--', 'tsc', '--project', 'tsconfig.json'], consumer);
        npm(['exec', '--', 'tsc', '--project', 'tsconfig.node.json'], consumer);
        run(process.execPath, ['verify.mjs'], consumer);
        console.log(`React ${react}: TypeScript, Node, Vite development and Vite production passed`);
    }
} finally {
    await rm(temp, { recursive: true, force: true });
}
