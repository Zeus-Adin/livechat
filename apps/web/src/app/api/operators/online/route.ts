/**
 * GET /api/operators/online - Get online operators for a site
 */

import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { OperatorModel } from '@packages/db';
import { verifyToken } from '@/lib/auth';

export async function GET(request: NextRequest) {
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

    const { searchParams } = new URL(request.url);
    const siteId = searchParams.get('siteId') || payload.siteId;

    const operators = await OperatorModel.find({
      siteId,
      online: true,
    })
      .select('name email role online lastSeenAt')
      .sort({ lastSeenAt: -1 })
      .lean();

    return NextResponse.json({
      operators: operators.map((op) => ({
        id: op._id.toString(),
        name: op.name,
        email: op.email,
        role: op.role,
        online: op.online,
        lastSeenAt: op.lastSeenAt,
      })),
    });
  } catch (error) {
    console.error('Get online operators error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}





