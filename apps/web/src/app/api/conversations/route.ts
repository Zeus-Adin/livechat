/**
 * GET /api/conversations - List conversations
 * Query params: siteId, status, assignedOperatorId, limit, offset
 */

import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { ConversationModel } from '@packages/db';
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
    const status = searchParams.get('status');
    const assignedOperatorId = searchParams.get('assignedOperatorId');
    const limit = parseInt(searchParams.get('limit') || '50', 10);
    const offset = parseInt(searchParams.get('offset') || '0', 10);

    // Build query
    const query: any = { siteId };
    
    // Support operators can only see their assigned conversations
    if (payload.role === 'support') {
      query.assignedOperatorId = payload.operatorId;
    } else if (assignedOperatorId) {
      query.assignedOperatorId = assignedOperatorId;
    }

    if (status) {
      query.status = status;
    }

    const conversations = await ConversationModel.find(query)
      .sort({ lastMessageAt: -1 })
      .limit(limit)
      .skip(offset)
      .populate('visitorId', 'sessionId metadata')
      .populate('assignedOperatorId', 'name email online')
      .lean();

    const total = await ConversationModel.countDocuments(query);

    return NextResponse.json({
      conversations: conversations.map((conv) => ({
        id: conv._id.toString(),
        siteId: conv.siteId?.toString() || conv.siteId,
        visitorId: typeof conv.visitorId === 'object' && conv.visitorId?._id 
          ? conv.visitorId._id.toString() 
          : conv.visitorId?.toString() || conv.visitorId,
        assignedOperatorId: typeof conv.assignedOperatorId === 'object' && conv.assignedOperatorId?._id
          ? conv.assignedOperatorId._id.toString()
          : conv.assignedOperatorId?.toString() || conv.assignedOperatorId,
        status: conv.status,
        lastMessageAt: conv.lastMessageAt,
        unreadCount: conv.unreadCount || 0,
        createdAt: conv.createdAt,
        updatedAt: conv.updatedAt,
      })),
      total,
      limit,
      offset,
    });
  } catch (error) {
    console.error('Get conversations error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}





