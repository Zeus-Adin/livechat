/**
 * GET /api/conversations/:id/messages - Get messages for a conversation
 * Returns messages from the Message document array for the visitorId
 */

import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { MessageModel, ConversationModel } from '@packages/db';
import { verifyToken } from '@/lib/auth';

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

    // Get conversation to find visitorId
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

    // Get messages for this visitorId
    const messageDoc = await MessageModel.findOne({ visitorId: conversation.visitorId });
    
    const messages = messageDoc?.messages || [];

    // Mark conversation as read if operator is viewing
    if (payload.role !== 'visitor') {
      conversation.unreadCount = 0;
      await conversation.save();
    }

    return NextResponse.json({
      messages: messages.map((msg) => ({
        id: msg.messageId || `msg_${msg.timestamp.getTime()}`,
        sender: msg.sender,
        msg: msg.msg,
        timestamp: msg.timestamp,
      })),
      total: messages.length,
    });
  } catch (error) {
    console.error('Get messages error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
