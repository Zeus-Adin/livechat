/**
 * POST /api/sites - Create a new site
 * GET /api/sites - List sites (admin only, requires auth)
 */

import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { SiteModel } from '@packages/db';
import { generateApiKey, generateWidgetKey, hashPassword } from '@/lib/auth';
import { verifyToken } from '@/lib/auth';
import { z } from 'zod';

const createSiteSchema = z.object({
  name: z.string().min(1).max(100),
  allowedDomains: z.array(z.string()).default([]),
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

export async function POST(request: NextRequest) {
  try {
    // Verify authentication (admin only)
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const token = authHeader.substring(7);
    const payload = verifyToken(token);
    if (!payload || payload.role !== 'admin') {
      return NextResponse.json(
        { error: 'Unauthorized - Admin access required' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const data = createSiteSchema.parse(body);

    await connectDB();

    // Generate keys
    const widgetKey = generateWidgetKey();
    const apiKey = generateApiKey();
    const apiKeyHash = await hashPassword(apiKey);

    // Create site
    const site = await SiteModel.create({
      name: data.name,
      widgetKey,
      apiKey: apiKeyHash,
      allowedDomains: data.allowedDomains,
      settings: data.settings || {},
      siteId: payload.siteId, // Associate with operator's site or create new
    });

    // Return site with API key (only shown once)
    return NextResponse.json({
      site: {
        id: site._id.toString(),
        name: site.name,
        widgetKey: site.widgetKey,
        apiKey, // Return plain API key only on creation
        allowedDomains: site.allowedDomains,
        settings: site.settings,
        createdAt: site.createdAt,
      },
    }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request data', details: error.errors },
        { status: 400 }
      );
    }

    console.error('Create site error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    // Verify authentication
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

    // Get sites (admin sees all, support sees only their site)
    const query = payload.role === 'admin' ? {} : { _id: payload.siteId };
    const sites = await SiteModel.find(query).select('-apiKey').sort({ createdAt: -1 });

    return NextResponse.json({
      sites: sites.map((site) => ({
        id: site._id.toString(),
        name: site.name,
        widgetKey: site.widgetKey,
        allowedDomains: site.allowedDomains,
        settings: site.settings,
        createdAt: site.createdAt,
        updatedAt: site.updatedAt,
      })),
    });
  } catch (error) {
    console.error('Get sites error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}





