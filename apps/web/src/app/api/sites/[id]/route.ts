/**
 * GET /api/sites/:id - Get site details
 * PUT /api/sites/:id - Update site settings
 */

import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { SiteModel } from '@packages/db';
import { verifyToken } from '@/lib/auth';
import { z } from 'zod';

const updateSiteSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  allowedDomains: z.array(z.string()).optional(),
  settings: z.object({
    themeColor: z.string().optional(),
    position: z.enum(['bottom-right', 'bottom-left', 'top-right', 'top-left']).optional(),
    welcomeMessage: z.string().optional(),
    offlineMessage: z.string().optional(),
    aiEnabled: z.boolean().optional(),
    aiAutoReply: z.boolean().optional(),
    aiConfidenceThreshold: z.number().min(0).max(1).optional(),
  }).optional(),
});

export async function GET(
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

    // Check access (admin or same site)
    if (payload.role !== 'admin' && site._id.toString() !== payload.siteId) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      );
    }

    return NextResponse.json({
      site: {
        id: site._id.toString(),
        name: site.name,
        widgetKey: site.widgetKey,
        allowedDomains: site.allowedDomains,
        settings: site.settings,
        createdAt: site.createdAt,
        updatedAt: site.updatedAt,
      },
    });
  } catch (error) {
    console.error('Get site error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function PUT(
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

    const body = await request.json();
    const data = updateSiteSchema.parse(body);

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

    // Update fields
    if (data.name) site.name = data.name;
    if (data.allowedDomains) site.allowedDomains = data.allowedDomains;
    if (data.settings) {
      site.settings = { ...site.settings, ...data.settings };
    }

    await site.save();

    return NextResponse.json({
      site: {
        id: site._id.toString(),
        name: site.name,
        widgetKey: site.widgetKey,
        allowedDomains: site.allowedDomains,
        settings: site.settings,
        createdAt: site.createdAt,
        updatedAt: site.updatedAt,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request data', details: error.errors },
        { status: 400 }
      );
    }

    console.error('Update site error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}





