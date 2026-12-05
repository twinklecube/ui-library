import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);

function run(packageName, args) {
    const manifestPath = require.resolve(`${packageName}/package.json`);
    const { bin } = require(manifestPath);
    const entry = join(dirname(manifestPath), bin[packageName]);
    return spawn(process.execPath, [entry, ...args], { stdio: 'inherit' });
}

const processes = [
    run('rollup', ['-c', '--watch']),
    run('webpack', ['serve', ...process.argv.slice(2)])
];

let stopping = false;
function stop(exitCode) {
    if (stopping) return;
    stopping = true;
    process.exitCode = exitCode;
    for (const child of processes) {
        if (child.exitCode === null && child.signalCode === null) child.kill();
    }
}

for (const child of processes) {
    child.on('exit', (code) => stop(code ?? 1));
    child.on('error', (error) => {
        console.error(error.message);
        stop(1);
    });
}

process.on('SIGINT', () => stop(130));
process.on('SIGTERM', () => stop(143));
