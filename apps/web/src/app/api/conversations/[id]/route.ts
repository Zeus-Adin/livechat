/**
 * GET /api/conversations/:id - Get conversation details
 * PUT /api/conversations/:id - Update conversation (assign operator, close, etc.)
 */

import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { ConversationModel } from '@packages/db';
import { verifyToken } from '@/lib/auth';
import { z } from 'zod';

const updateConversationSchema = z.object({
  assignedOperatorId: z.string().optional().nullable(),
  status: z.enum(['open', 'closed', 'waiting']).optional(),
  operatorPresent: z.boolean().optional(),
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

    const conversation = await ConversationModel.findById(params.id)
      .populate('visitorId', 'sessionId metadata')
      .populate('assignedOperatorId', 'name email online')
      .lean();

    if (!conversation) {
      return NextResponse.json(
        { error: 'Conversation not found' },
        { status: 404 }
      );
    }

    // Check access
    if (payload.role === 'support' && conversation.assignedOperatorId?.toString() !== payload.operatorId) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      );
    }

    // Convert IDs to strings properly
    const visitorIdStr = typeof conversation.visitorId === 'object' && conversation.visitorId?._id
      ? conversation.visitorId._id.toString()
      : conversation.visitorId?.toString() || conversation.visitorId;

    return NextResponse.json({
      conversation: {
        id: conversation._id.toString(),
        siteId: conversation.siteId?.toString() || conversation.siteId,
        visitorId: visitorIdStr,
        assignedOperatorId: typeof conversation.assignedOperatorId === 'object' && conversation.assignedOperatorId?._id
          ? conversation.assignedOperatorId._id.toString()
          : conversation.assignedOperatorId?.toString() || conversation.assignedOperatorId,
        status: conversation.status,
        lastMessageAt: conversation.lastMessageAt,
        unreadCount: conversation.unreadCount || 0,
        operatorPresent: conversation.operatorPresent || false,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
      },
    });
  } catch (error) {
    console.error('Get conversation error:', error);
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
    const data = updateConversationSchema.parse(body);

    await connectDB();

    const conversation = await ConversationModel.findById(params.id);
    if (!conversation) {
      return NextResponse.json(
        { error: 'Conversation not found' },
        { status: 404 }
      );
    }

    // Check access
    if (payload.role === 'support' && conversation.assignedOperatorId?.toString() !== payload.operatorId) {
      return NextResponse.json(
        { error: 'Forbidden' },
        { status: 403 }
      );
    }

    // Update fields
    if (data.assignedOperatorId !== undefined) {
      conversation.assignedOperatorId = data.assignedOperatorId || undefined;
    }
    if (data.status) {
      conversation.status = data.status;
    }
    if (data.operatorPresent !== undefined) {
      conversation.operatorPresent = data.operatorPresent;
    }

    await conversation.save();

    // Convert IDs to strings properly
    const visitorIdStr = typeof conversation.visitorId === 'object' && conversation.visitorId?._id
      ? conversation.visitorId._id.toString()
      : conversation.visitorId?.toString() || conversation.visitorId;

    return NextResponse.json({
      conversation: {
        id: conversation._id.toString(),
        siteId: conversation.siteId?.toString() || conversation.siteId,
        visitorId: visitorIdStr,
        assignedOperatorId: typeof conversation.assignedOperatorId === 'object' && conversation.assignedOperatorId?._id
          ? conversation.assignedOperatorId._id.toString()
          : conversation.assignedOperatorId?.toString() || conversation.assignedOperatorId,
        status: conversation.status,
        lastMessageAt: conversation.lastMessageAt,
        unreadCount: conversation.unreadCount || 0,
        operatorPresent: conversation.operatorPresent || false,
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request data', details: error.errors },
        { status: 400 }
      );
    }

    console.error('Update conversation error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}





