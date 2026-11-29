import { defineConfig } from 'tsup';
import { GLOBAL_FILE, GLOBAL_NAME } from './src/brand';

export default defineConfig([
    {
        entry: { index: 'src/index.ts', react: 'src/react.ts' },
        format: ['esm'],
        target: 'es2020',
        platform: 'browser',
        sourcemap: true,
        splitting: true,
        treeshake: true,
        noExternal: [/^preact/],
    },
    {
        entry: { [GLOBAL_FILE]: 'src/global.ts' },
        format: ['iife'],
        globalName: GLOBAL_NAME,
        target: 'es2020',
        platform: 'browser',
        noExternal: ['modern-screenshot', /^preact/],
        minify: true,
        outExtension: () => ({ js: '.js' }),
    },
]);
