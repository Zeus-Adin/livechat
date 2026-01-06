/**
 * POST /api/sites/:id/regenerate-key
 * Regenerate API key for a site
 * Returns the new plain API key (only shown once)
 */

import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { SiteModel } from '@packages/db';
import { generateApiKey, hashPassword, verifyToken } from '@/lib/auth';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const token = authHeader.substring(7);
    const payload = verifyToken(token);
    if (!payload) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();

    const site = await SiteModel.findById(params.id);
    if (!site) {
      return NextResponse.json(
        { error: 'Site not found' },
        { status: 404 }
      );
    }

    // Check access
    if (payload.role !== 'admin' && site._id.toString() !== payload.siteId) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      );
    }

    // Generate new API key
    const newApiKey = generateApiKey();
    const apiKeyHash = await hashPassword(newApiKey);

    // Update site
    site.apiKey = apiKeyHash;
    await site.save();

    return NextResponse.json({
      message: 'API key regenerated successfully',
      apiKey: newApiKey, // Return plain key (only shown once!)
      warning: '⚠️ Save this API key now! It cannot be retrieved later.',
    });
  } catch (error) {
    console.error('Regenerate API key error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}





