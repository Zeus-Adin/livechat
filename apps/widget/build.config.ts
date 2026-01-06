/**
 * Build configuration for widget
 * Bundles the widget into a single JS file for embedding
 */

import * as esbuild from 'esbuild';

export async function buildWidget() {
  await esbuild.build({
    entryPoints: ['src/index.ts'],
    bundle: true,
    outfile: 'dist/widget.js',
    format: 'iife',
    globalName: 'ChatLive',
    platform: 'browser',
    target: 'es2020',
    minify: true,
    sourcemap: false,
    external: [], // Bundle everything
  });
}





