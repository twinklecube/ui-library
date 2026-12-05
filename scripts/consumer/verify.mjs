import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { chromium } from 'playwright-core';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as esm from 'ui-library';
import { build, createServer, preview } from 'vite';

const require = createRequire(import.meta.url);
const cjs = require('ui-library');
const esmEntry = new URL(import.meta.resolve('ui-library'));
const cjsEntry = require.resolve('ui-library');
assert.match(esmEntry.pathname, /\/dist\/esm\/index\.mjs$/);
assert.match(cjsEntry, /[/\\]dist[/\\]cjs[/\\]index\.js$/);
for (const entry of [esmEntry, cjsEntry]) {
    const resolveFromLibrary = createRequire(entry).resolve;
    for (const dependency of ['react', 'react/jsx-runtime', 'react-dom', 'react-dom/client', 'styled-components']) {
        assert.equal(resolveFromLibrary(dependency), require.resolve(dependency),
            `The app and ${entry} must share ${dependency}`);
    }
}
const componentExports = ['Card', 'Chip', 'ChipType', 'Icon', 'MunichCard'];
for (const library of [esm, cjs]) {
    assert.deepEqual(Object.keys(library).sort(), componentExports);
    assert.match(renderToStaticMarkup(createElement(library.Card, null, 'Packed Card')), /class="[^"]+">Packed Card/);
}

const browser = await chromium.launch({
    channel: process.env.CHROME_PATH ? undefined : 'chrome',
    executablePath: process.env.CHROME_PATH
});
const serverOptions = { host: '127.0.0.1', port: 0 };
const viteOptions = { configFile: false };

async function checkPage(url) {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
        if (message.type() === 'error') errors.push(message.text());
    });
    page.on('response', response => {
        if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`);
    });
    try {
        await page.goto(url);
        const card = page.getByText('Packed Card', { exact: true });
        await card.waitFor({ timeout: 10000 });
        assert.deepEqual(await card.evaluate(node => {
            const style = getComputedStyle(node);
            return [style.width, style.height, style.borderRadius];
        }), ['300px', '250px', '10px']);
        assert(await page.locator('img').evaluate(async image => {
            await image.decode();
            return image.naturalWidth > 0;
        }), 'MunichCard image failed to load');
        assert(await page.getByText('Munich', { exact: true }).evaluate(async city => {
            const style = getComputedStyle(city);
            if (!style.fontFamily.includes('custom font')) return false;
            const fonts = await document.fonts.load(`${style.fontSize} ${style.fontFamily}`, city.textContent);
            return fonts.some(font => font.status === 'loaded');
        }), 'MunichCard font failed to load');
        assert.deepEqual(errors, []);
    } finally {
        await page.close();
    }
}

try {
    const dev = await createServer({ ...viteOptions, server: serverOptions });
    try {
        await dev.listen();
        await checkPage(dev.resolvedUrls.local[0]);
    } finally {
        await dev.close();
    }

    await build(viteOptions);
    const production = await preview({ ...viteOptions, preview: serverOptions });
    try {
        await checkPage(production.resolvedUrls.local[0]);
    } finally {
        await production.close();
    }
} finally {
    await browser.close();
}
