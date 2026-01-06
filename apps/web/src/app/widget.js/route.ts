/**
 * Widget.js Route Handler
 * 
 * Serves the compiled widget JavaScript file
 */

import { NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import { join } from 'path';

export async function GET() {
  try {
    // Try multiple possible paths for the widget file
    // When Next.js runs, process.cwd() is usually apps/web
    const possiblePaths = [
      // From apps/web directory (most common when running Next.js)
      join(process.cwd(), '..', 'widget', 'dist', 'widget.js'),
      // From project root
      join(process.cwd(), 'apps', 'widget', 'dist', 'widget.js'),
      // Alternative structure
      join(process.cwd(), '..', '..', 'apps', 'widget', 'dist', 'widget.js'),
    ];
    
    let widgetCode: string | null = null;
    let foundPath: string | null = null;
    
    // Try each path
    for (const widgetPath of possiblePaths) {
      try {
        widgetCode = await readFile(widgetPath, 'utf-8');
        foundPath = widgetPath;
        console.log('✅ Widget file found at:', widgetPath);
        break;
      } catch (err) {
        // Continue to next path
        continue;
      }
    }
    
    if (widgetCode) {
      
      return new NextResponse(widgetCode, {
        headers: {
          'Content-Type': 'application/javascript',
          'Cache-Control': 'no-cache, no-store, must-revalidate', // Disable caching during development
          'Pragma': 'no-cache',
          'Expires': '0',
          'Access-Control-Allow-Origin': '*',
        },
      });
    } else {
      // If file doesn't exist, log all attempted paths for debugging
      console.error('❌ Widget file not found!');
      console.error('Current working directory:', process.cwd());
      console.error('Tried paths:');
      possiblePaths.forEach((p, i) => {
        console.error(`  ${i + 1}. ${p}`);
      });
      console.error('Please run: cd apps/widget && npm run build');
      
      // Return a minimal widget that shows an error
      const errorWidget = `
        (function() {
          console.error('ChatLive Widget: Widget file not found. Please build the widget first.');
          console.error('Run: cd apps/widget && npm run build');
          console.error('Current directory:', '${process.cwd()}');
        })();
      `;
      
      return new NextResponse(errorWidget, {
        headers: {
          'Content-Type': 'application/javascript',
          'Cache-Control': 'no-cache',
          'Access-Control-Allow-Origin': '*',
        },
      });
    }
  } catch (error) {
    console.error('Error serving widget:', error);
    return new NextResponse('Error loading widget', { status: 500 });
  }
}


