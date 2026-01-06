/**
 * POST /api/auth/login
 * Operator authentication endpoint
 */

import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { OperatorModel } from '@packages/db';
import { comparePassword, generateToken } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { z } from 'zod';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  siteId: z.string().optional(), // Optional for multi-site operators
});

export async function POST(request: NextRequest) {
  try {
    // Rate limiting
    const ip = request.headers.get('x-forwarded-for') || request.ip || 'unknown';
    if (!checkRateLimit(`login:${ip}`, 5, 60000)) {
      return NextResponse.json(
        { error: 'Too many login attempts. Please try again later.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { email, password, siteId } = loginSchema.parse(body);

    await connectDB();

    // Find operator
    const query: any = { email: email.toLowerCase() };
    if (siteId) {
      query.siteId = siteId;
    }

    const operator = await OperatorModel.findOne(query);

    if (!operator) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    // Verify password
    const isValid = await comparePassword(password, operator.passwordHash);
    if (!isValid) {
      return NextResponse.json(
        { error: 'Invalid email or password' },
        { status: 401 }
      );
    }

    // Update last seen
    operator.lastSeenAt = new Date();
    await operator.save();

    // Generate JWT token
    const token = generateToken({
      operatorId: operator._id.toString(),
      siteId: operator.siteId,
      email: operator.email,
      role: operator.role,
    });

    // Set HTTP-only cookie for token (more secure than localStorage)
    const response = NextResponse.json({
      token,
      operator: {
        id: operator._id.toString(),
        name: operator.name,
        email: operator.email,
        role: operator.role,
        siteId: operator.siteId,
        online: operator.online,
      },
    });

    // Set cookie (optional - you can use localStorage on client instead)
    response.cookies.set('auth-token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request data', details: error.errors },
        { status: 400 }
      );
    }

    console.error('Login error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

