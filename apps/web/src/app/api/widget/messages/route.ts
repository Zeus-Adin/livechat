/**
 * GET /api/widget/messages - Fetch messages for widget (public endpoint)
 * Uses widgetKey and visitorId for authentication
 */

import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { MessageModel, ConversationModel, SiteModel } from '@packages/db';
import mongoose from 'mongoose';

// Handle OPTIONS for CORS preflight
export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    },
  });
}

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const visitorId = searchParams.get('visitorId');
    const conversationId = searchParams.get('conversationId');
    const widgetKey = searchParams.get('widgetKey');

    if (!visitorId || !widgetKey) {
      return NextResponse.json(
        { error: 'Missing required parameters' },
        { status: 400 }
      );
    }

    await connectDB();

    // Verify widget key
    const site = await SiteModel.findOne({ widgetKey });
    if (!site) {
      return NextResponse.json(
        { error: 'Invalid widget key' },
        { status: 401 }
      );
    }

    // Convert visitorId to ObjectId
    let visitorObjectId: mongoose.Types.ObjectId;
    try {
      visitorObjectId = new mongoose.Types.ObjectId(visitorId);
    } catch (error) {
      return NextResponse.json(
        { error: 'Invalid visitorId' },
        { status: 400 }
      );
    }

    // Find conversation if conversationId provided
    let conversation = null;
    if (conversationId) {
      try {
        conversation = await ConversationModel.findOne({
          _id: conversationId,
          visitorId: visitorObjectId,
          siteId: site._id,
        });
      } catch (error) {
        // Invalid conversationId, continue without it
      }
    }

    // If no conversation found, try to find by visitorId
    if (!conversation) {
      conversation = await ConversationModel.findOne({
        visitorId: visitorObjectId,
        siteId: site._id,
        status: 'open',
      });
    }

    if (!conversation) {
      return NextResponse.json({
        messages: [],
        total: 0,
        status: null,
        operatorPresent: false,
      });
    }

    // If conversation is closed, return empty messages and status
    if (conversation.status === 'closed') {
      return NextResponse.json({
        messages: [],
        total: 0,
        status: 'closed',
        operatorPresent: false,
      });
    }

    // Find message document for this visitor
    const messageDoc = await MessageModel.findOne({ 
      visitorId: visitorObjectId 
    }).lean();

    if (!messageDoc || !messageDoc.messages || messageDoc.messages.length === 0) {
      return NextResponse.json({
        messages: [],
        total: 0,
        status: conversation.status,
        operatorPresent: conversation.operatorPresent || false,
      });
    }

    // Return messages in the format expected by widget
    const messages = messageDoc.messages.map((msg: any, index: number) => ({
      id: msg.messageId || `msg_${index}_${msg.timestamp?.getTime() || Date.now()}`,
      sender: msg.sender,
      msg: msg.msg,
      timestamp: msg.timestamp,
      encrypted: msg.encrypted || false,
      aiConfidence: msg.aiConfidence,
      requiresHuman: msg.requiresHuman,
    }));

    const response = NextResponse.json({
      messages,
      total: messages.length,
      status: conversation.status,
      operatorPresent: conversation.operatorPresent || false, // Include operator presence status
    });
    
    // Add CORS headers
    response.headers.set('Access-Control-Allow-Origin', '*');
    response.headers.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type');
    
    return response;
  } catch (error) {
    console.error('Widget messages fetch error:', error);
    const errorResponse = NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
    errorResponse.headers.set('Access-Control-Allow-Origin', '*');
    return errorResponse;
  }
}

