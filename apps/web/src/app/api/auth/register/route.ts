/**
 * POST /api/auth/register
 * Register a new operator/admin account
 */

import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { OperatorModel, SiteModel } from '@packages/db';
import { hashPassword, generateApiKey, generateWidgetKey } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { z } from 'zod';

const registerSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email(),
  password: z.string().min(6).max(100),
  createSite: z.boolean().optional().default(true),
  siteName: z.string().min(1).max(100).optional(),
});

export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const ip = request.headers.get('x-forwarded-for') || request.ip || 'unknown';
    if (!checkRateLimit(`register:${ip}`, 5, 60000)) {
      return NextResponse.json(
        { error: 'Too many registration attempts. Please try again later.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { name, email, password, createSite, siteName } = registerSchema.parse(body);

    await connectDB();

    // Check if operator already exists
    const existingOperator = await OperatorModel.findOne({ email: email.toLowerCase() });
    if (existingOperator) {
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 400 }
      );
    }

    // Create site first (if requested)
    let siteId: string;
    let plainApiKey: string | undefined;
    let plainWidgetKey: string | undefined;
    
    if (createSite) {
      const widgetKey = generateWidgetKey();
      const apiKey = generateApiKey();
      const apiKeyHash = await hashPassword(apiKey);

      // Store plain keys before hashing (we'll return them)
      plainApiKey = apiKey;
      plainWidgetKey = widgetKey;

      const site = await SiteModel.create({
        name: siteName || `${name}'s Site`,
        widgetKey,
        apiKey: apiKeyHash,
        allowedDomains: [],
        settings: {},
      });

      siteId = site._id.toString();
    } else {
      // For now, we'll require a site. In the future, operators could join existing sites
      return NextResponse.json(
        { error: 'Site creation is required for new accounts' },
        { status: 400 }
      );
    }

    // Create operator
    const passwordHash = await hashPassword(password);
    const operator = await OperatorModel.create({
      siteId,
      name,
      email: email.toLowerCase(),
      passwordHash,
      role: 'admin', // First operator is admin
      online: false,
      lastSeenAt: new Date(),
    });

    // Get the site
    const site = await SiteModel.findById(siteId);

    return NextResponse.json({
      message: 'Account created successfully',
      operator: {
        id: operator._id.toString(),
        name: operator.name,
        email: operator.email,
        role: operator.role,
        siteId: operator.siteId,
      },
      site: site ? {
        id: site._id.toString(),
        name: site.name,
        widgetKey: plainWidgetKey || site.widgetKey,
        apiKey: plainApiKey, // Return plain API key (only shown once!)
      } : null,
      warning: '⚠️ IMPORTANT: Save your API key now! It cannot be retrieved later.',
    }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request data', details: error.errors },
        { status: 400 }
      );
    }

    console.error('Registration error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    return NextResponse.json(
      { error: errorMessage, details: error instanceof Error ? error.stack : undefined },
      { status: 500 }
    );
  }
}

