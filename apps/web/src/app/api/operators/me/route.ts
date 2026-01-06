/**
 * GET /api/operators/me - Get current operator details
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

    const operator = await OperatorModel.findById(payload.operatorId).lean();
    if (!operator) {
      return NextResponse.json(
        { error: 'Operator not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      operator: {
        id: operator._id.toString(),
        name: operator.name,
        email: operator.email,
        role: operator.role,
        siteId: operator.siteId,
        online: operator.online,
        lastSeenAt: operator.lastSeenAt,
        publicKey: operator.publicKey,
        createdAt: operator.createdAt,
      },
    });
  } catch (error) {
    console.error('Get operator error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}





