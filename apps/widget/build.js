/**
 * Build script for widget
 * Bundles the widget into a single JS file
 */

const esbuild = require('esbuild');
const path = require('path');
const fs = require('fs');

async function build() {
  try {
    // Ensure dist directory exists
    const distDir = path.join(__dirname, 'dist');
    if (!fs.existsSync(distDir)) {
      fs.mkdirSync(distDir, { recursive: true });
    }

    await esbuild.build({
      entryPoints: [path.join(__dirname, 'src/index.ts')],
      bundle: true,
      outfile: path.join(distDir, 'widget.js'),
      format: 'iife',
      globalName: 'ChatLive',
      platform: 'browser',
      target: 'es2020',
      minify: false, // Keep readable for debugging
      sourcemap: false,
      external: [], // Bundle everything
      define: {
        'process.env.NODE_ENV': '"production"',
      },
      tsconfig: path.join(__dirname, 'tsconfig.json'),
    });
    console.log('✅ Widget built successfully to dist/widget.js');
  } catch (error) {
    console.error('❌ Widget build failed:', error);
    process.exit(1);
  }
}

build();

