/**
 * POST /api/messages - Create a new message
 * Used by operators to send messages via REST API
 * Messages are stored in an array within a single Message document per visitorId
 */

import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { MessageModel, ConversationModel, VisitorModel } from '@packages/db';
import { verifyToken } from '@/lib/auth';
import { checkRateLimit } from '@/lib/rate-limit';
import { SOCKET_EVENTS } from '@packages/shared';
import { z } from 'zod';

const createMessageSchema = z.object({
  visitorId: z.string(),
  message: z.string().min(1).max(5000),
});

export async function POST(request: NextRequest) {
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

    // Rate limiting
    if (!checkRateLimit(`message:${payload.operatorId}`, 20, 60000)) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const data = createMessageSchema.parse(body);

    await connectDB();

    // Find conversation by visitorId
    const conversation = await ConversationModel.findOne({
      visitorId: data.visitorId,
      siteId: payload.siteId,
    });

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

    // Find or create message document for this visitorId
    let messageDoc = await MessageModel.findOne({ visitorId: data.visitorId });
    
    if (!messageDoc) {
      messageDoc = await MessageModel.create({
        visitorId: data.visitorId,
        messages: [],
      });
    }

    // Add operator message to array
    const messageItem = {
      sender: 'operator' as const,
      msg: data.message,
      timestamp: new Date(),
      messageId: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    };

    messageDoc.messages.push(messageItem);
    await messageDoc.save();

    // Update conversation
    conversation.lastMessageAt = new Date();
    conversation.status = 'open';
    conversation.operatorPresent = true;
    await conversation.save();

    // Broadcast message via Socket.IO
    const { getSocketIO } = await import('@/lib/socket-server');
    const io = getSocketIO();
    if (io) {
      const messageData = {
        id: messageItem.messageId,
        conversationId: conversation._id.toString(), // Include conversationId for widget filtering
        visitorId: data.visitorId,
        sender: 'operator',
        msg: data.message,
        timestamp: messageItem.timestamp,
      };
      // Emit to both visitor room and conversation room for reliability
      io.to(`visitor:${data.visitorId}`).emit(SOCKET_EVENTS.MESSAGE_RECEIVE, {
        message: messageData,
      });
      io.to(`conversation:${conversation._id.toString()}`).emit(SOCKET_EVENTS.MESSAGE_RECEIVE, {
        message: messageData,
      });
    }

    return NextResponse.json({
      message: messageItem,
    }, { status: 201 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request data', details: error.errors },
        { status: 400 }
      );
    }

    console.error('Create message error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
