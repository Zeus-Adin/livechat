/**
 * Socket.IO Server Setup
 * 
 * This file sets up the Socket.IO server for real-time messaging.
 * Messages are stored as arrays in Message documents per visitorId
 */

import { Server as SocketIOServer } from 'socket.io';
import { Server as HTTPServer } from 'http';
import mongoose from 'mongoose';
import { verifyToken } from './auth';
import { connectDB } from './db';
import { SiteModel, VisitorModel, ConversationModel, MessageModel, OperatorModel } from '@packages/db';
import { generateAIResponse } from './ai';
import { checkRateLimit } from './rate-limit';
import { SOCKET_EVENTS } from '@packages/shared';

let io: SocketIOServer | null = null;

/**
 * Initialize Socket.IO server
 */
export function initSocketIO(httpServer: HTTPServer): SocketIOServer {
  if (io) {
    return io;
  }

  io = new SocketIOServer(httpServer, {
    cors: {
      origin: '*', // In production, restrict this
      methods: ['GET', 'POST'],
    },
    path: '/api/socket',
  });

  setupSocketHandlers(io);
  return io;
}

/**
 * Get existing Socket.IO instance
 */
export function getSocketIO(): SocketIOServer | null {
  return io;
}

/**
 * Setup Socket.IO event handlers
 */
function setupSocketHandlers(io: SocketIOServer) {
  io.on('connection', async (socket) => {
    console.log('Socket connected:', socket.id);

    let userType: 'visitor' | 'operator' | null = null;
    let siteId: string | null = null;
    let visitorId: string | null = null;
    let operatorId: string | null = null;

    // Visitor initialization
    socket.on(SOCKET_EVENTS.VISITOR_INIT, async (data: { widgetKey: string; sessionId?: string; publicKey?: string }) => {
      try {
        await connectDB();

        // Rate limiting
        const clientIp = socket.handshake.address || 'unknown';
        if (!checkRateLimit(`visitor_init:${clientIp}`, 10, 60000)) {
          socket.emit(SOCKET_EVENTS.ERROR, { message: 'Rate limit exceeded', code: 'RATE_LIMIT' });
          return;
        }

        // Find site by widget key
        const site = await SiteModel.findOne({ widgetKey: data.widgetKey });
        if (!site) {
          socket.emit(SOCKET_EVENTS.ERROR, { message: 'Invalid widget key', code: 'INVALID_KEY' });
          return;
        }

        // Validate domain
        const origin = socket.handshake.headers.origin;
        if (site.allowedDomains.length > 0 && origin) {
          const allowed = site.allowedDomains.some((domain) => origin.includes(domain));
          if (!allowed) {
            socket.emit(SOCKET_EVENTS.ERROR, { message: 'Domain not allowed', code: 'DOMAIN_NOT_ALLOWED' });
            return;
          }
        }

        siteId = site._id.toString();

        // Find or create visitor
        const sessionId = data.sessionId || `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        let visitor = await VisitorModel.findOne({ siteId, sessionId });

        if (!visitor) {
          visitor = await VisitorModel.create({
            siteId,
            sessionId,
            metadata: {
              userAgent: socket.handshake.headers['user-agent'],
              ip: clientIp,
            },
            publicKey: data.publicKey,
          });
        } else if (data.publicKey) {
          visitor.publicKey = data.publicKey;
          await visitor.save();
        }

        visitorId = visitor._id.toString();
        userType = 'visitor';

        // Join rooms
        socket.join(`site:${siteId}`);
        socket.join(`visitor:${visitorId}`);

        // Find existing open conversation (don't create - wait for user to click chat button)
        const conversation = await ConversationModel.findOne({
          siteId,
          visitorId,
          status: 'open',
        });

        let existingMessages: any[] = [];
        let conversationId: string | null = null;
        let operatorPresent = false;

        if (conversation) {
          // If conversation exists, join room and load messages
          conversationId = conversation._id.toString();
          operatorPresent = conversation.operatorPresent || false;
          socket.join(`conversation:${conversationId}`);

          // Find existing messages for this visitor
          // Try both ObjectId and string visitorId to handle old data
          let messageDoc = await MessageModel.findOne({ 
            visitorId: visitor._id,
            conversationId: conversation._id 
          }).lean();
          
          // If not found, try with string visitorId (for backward compatibility)
          if (!messageDoc) {
            messageDoc = await MessageModel.findOne({ 
              visitorId: visitor._id.toString(),
              conversationId: conversation._id 
            }).lean();
          }
          
          // If still not found, try without conversationId (old format)
          if (!messageDoc) {
            messageDoc = await MessageModel.findOne({ 
              visitorId: visitor._id
            }).lean();
          }
          
          if (messageDoc) {
            existingMessages = messageDoc.messages || [];
            // Map 'user' sender to 'visitor' for backward compatibility
            existingMessages = existingMessages.map((msg: any) => ({
              ...msg,
              sender: msg.sender === 'user' ? 'visitor' : msg.sender,
            }));
            console.log(`Found ${existingMessages.length} existing messages for visitor ${visitor._id.toString()}`);
          } else {
            console.log(`No messages found for visitor ${visitor._id.toString()}, conversation ${conversation._id.toString()}`);
          }
        }

        socket.emit(SOCKET_EVENTS.VISITOR_INIT_RESPONSE, {
          visitorId,
          conversationId: conversationId || null, // null if no conversation exists yet
          siteId,
          operatorPresent,
          messages: existingMessages.length > 0 ? existingMessages.map((msg: any, index: number) => ({
            id: `msg_${index}_${msg.timestamp?.getTime() || Date.now()}`,
            conversationId: conversationId!,
            sender: msg.sender,
            msg: msg.msg,
            timestamp: msg.timestamp,
            encrypted: msg.encrypted || false,
            aiConfidence: msg.aiConfidence,
          })) : [],
        });
      } catch (error) {
        console.error('Visitor init error:', error);
        socket.emit(SOCKET_EVENTS.ERROR, { message: 'Initialization failed', code: 'INIT_ERROR' });
      }
    });

    // Operator connection
    socket.on(SOCKET_EVENTS.OPERATOR_CONNECT, async (data: { token: string }) => {
      try {
        const payload = verifyToken(data.token);
        if (!payload) {
          socket.emit(SOCKET_EVENTS.ERROR, { message: 'Invalid token', code: 'INVALID_TOKEN' });
          return;
        }

        await connectDB();

        const operator = await OperatorModel.findById(payload.operatorId);
        if (!operator) {
          socket.emit(SOCKET_EVENTS.ERROR, { message: 'Operator not found', code: 'OPERATOR_NOT_FOUND' });
          return;
        }

        operatorId = payload.operatorId;
        siteId = operator.siteId;
        userType = 'operator';

        // Update operator status
        operator.online = true;
        operator.lastSeenAt = new Date();
        await operator.save();

        // Join rooms
        socket.join(`site:${siteId}`);
        socket.join(`operator:${operatorId}`);

        // Join assigned conversations
        const conversations = await ConversationModel.find({
          siteId,
          assignedOperatorId: operatorId,
          status: 'open',
        });

        for (const conv of conversations) {
          socket.join(`conversation:${conv._id.toString()}`);
        }

        // Broadcast operator online
        io.to(`site:${siteId}`).emit(SOCKET_EVENTS.OPERATOR_ONLINE, {
          operatorId,
          online: true,
        });
      } catch (error) {
        console.error('Operator connect error:', error);
        socket.emit(SOCKET_EVENTS.ERROR, { message: 'Connection failed', code: 'CONNECTION_ERROR' });
      }
    });

    // Start conversation (when chat button is clicked)
    socket.on(SOCKET_EVENTS.CONVERSATION_START, async (data: { visitorId: string }) => {
      try {
        if (userType !== 'visitor' || !siteId) {
          socket.emit(SOCKET_EVENTS.ERROR, { message: 'Unauthorized', code: 'UNAUTHORIZED' });
          return;
        }

        await connectDB();

        // Convert visitorId string to ObjectId for queries
        const originalVisitorObjectId = new mongoose.Types.ObjectId(data.visitorId);

        // First, check for an open conversation with the original visitorId
        let conversation = await ConversationModel.findOne({
          siteId,
          visitorId: originalVisitorObjectId,
          status: 'open',
        });

        let visitorObjectId = originalVisitorObjectId;

        if (!conversation) {
          // Check if there's a closed conversation for this visitor
          const closedConversation = await ConversationModel.findOne({
            siteId,
            visitorId: originalVisitorObjectId,
            status: 'closed',
          });

          // If there's a closed conversation, create a new Visitor with timestamp to ensure uniqueness
          if (closedConversation) {
            console.log('Found closed conversation, creating new Visitor with timestamp for unique visitorId');
            
            // Get the original visitor to preserve metadata
            const originalVisitor = await VisitorModel.findById(originalVisitorObjectId);
            
            // Create a new Visitor with a unique sessionId (timestamp-based)
            const newSessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
            const newVisitor = await VisitorModel.create({
              siteId,
              sessionId: newSessionId,
              metadata: originalVisitor?.metadata || {
                userAgent: socket.handshake.headers['user-agent'],
                ip: socket.handshake.address || 'unknown',
              },
              publicKey: originalVisitor?.publicKey,
            });
            
            visitorObjectId = newVisitor._id;
            visitorId = visitorObjectId.toString();
            
            // Update socket room membership
            socket.leave(`visitor:${data.visitorId}`);
            socket.join(`visitor:${visitorId}`);
            
            // Clear old messages (they're tied to the old visitorId, so they won't interfere)
            // The new visitor will have a fresh Message document
          }

          // Create new conversation when user clicks chat button
          conversation = await ConversationModel.create({
            siteId,
            visitorId: visitorObjectId,
            status: 'open',
            lastMessageAt: new Date(),
            operatorPresent: false,
          });

          // Create new message document with empty messages array for new conversation
          await MessageModel.create({
            visitorId: visitorObjectId,
            conversationId: conversation._id,
            messages: [],
          });

          // Notify operators about new conversation
          io.to(`site:${siteId}`).emit('conversation:new', {
            conversationId: conversation._id.toString(),
            visitorId: visitorId,
          });
        }

        socket.join(`conversation:${conversation._id.toString()}`);

        // Find existing messages for this conversation (should be empty for new conversations)
        const messageDoc = await MessageModel.findOne({ 
          visitorId: visitorObjectId,
          conversationId: conversation._id 
        }).lean();
        const existingMessages = messageDoc?.messages || [];

        socket.emit(SOCKET_EVENTS.CONVERSATION_START_RESPONSE, {
          conversationId: conversation._id.toString(),
          visitorId: visitorObjectId.toString(), // Send the updated visitorId (may be new if conversation was closed)
          operatorPresent: conversation.operatorPresent || false, // Include operator presence status
          messages: existingMessages.map((msg: any, index: number) => ({
            id: msg.messageId || `msg_${index}_${msg.timestamp?.getTime() || Date.now()}`,
            conversationId: conversation._id.toString(),
            sender: msg.sender,
            msg: msg.msg,
            timestamp: msg.timestamp,
            encrypted: msg.encrypted || false,
            aiConfidence: msg.aiConfidence,
          })),
        });
      } catch (error) {
        console.error('Start conversation error:', error);
        socket.emit(SOCKET_EVENTS.ERROR, { message: 'Failed to start conversation', code: 'CONVERSATION_ERROR' });
      }
    });

    // Send message (from visitor or operator via socket)
    socket.on(SOCKET_EVENTS.MESSAGE_SEND, async (data: { visitorId: string; message: string }) => {
      try {
        if (!siteId) {
          socket.emit(SOCKET_EVENTS.ERROR, { message: 'Not initialized', code: 'NOT_INITIALIZED' });
          return;
        }

        // Rate limiting
        const identifier = userType === 'visitor' ? `visitor:${visitorId}` : `operator:${operatorId}`;
        if (!checkRateLimit(`message:${identifier}`, 20, 60000)) {
          socket.emit(SOCKET_EVENTS.ERROR, { message: 'Rate limit exceeded', code: 'RATE_LIMIT' });
          return;
        }

        await connectDB();

        // Convert visitorId string to ObjectId for queries
        const visitorObjectId = new mongoose.Types.ObjectId(data.visitorId);

        const conversation = await ConversationModel.findOne({
          siteId,
          visitorId: visitorObjectId,
        });

        if (!conversation) {
          socket.emit(SOCKET_EVENTS.ERROR, { message: 'Conversation not found', code: 'CONVERSATION_NOT_FOUND' });
          return;
        }

        // Find or create message document
        // Note: visitorId has a unique index, so we check by visitorId only
        let messageDoc = await MessageModel.findOne({ 
          visitorId: visitorObjectId
        });
        if (!messageDoc) {
          // Create new message document
          messageDoc = await MessageModel.create({
            visitorId: visitorObjectId,
            conversationId: conversation._id,
            messages: [],
          });
        } else {
          // Update conversationId if it's different or missing (for migration/consistency)
          if (!messageDoc.conversationId || messageDoc.conversationId.toString() !== conversation._id.toString()) {
            messageDoc.conversationId = conversation._id;
            await messageDoc.save();
          }
        }

        // Add message to array
        // Use 'visitor' instead of 'user' to match the widget's expected sender type
        const sender = userType === 'visitor' ? 'visitor' : 'operator';
        const messageItem = {
          sender: sender as 'operator' | 'visitor',
          msg: data.message,
          timestamp: new Date(),
          messageId: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        };

        messageDoc.messages.push(messageItem);
        await messageDoc.save();

        // Update conversation
        conversation.lastMessageAt = new Date();
        if (userType === 'visitor') {
          conversation.unreadCount = (conversation.unreadCount || 0) + 1;
        }
        await conversation.save();

        // Broadcast message
        const messageData = {
          id: messageItem.messageId,
          conversationId: conversation._id.toString(), // Include conversationId for widget filtering
          visitorId: data.visitorId,
          sender: messageItem.sender,
          msg: messageItem.msg,
          timestamp: messageItem.timestamp,
        };

        // Emit to visitor's room and conversation room for reliability
        io.to(`visitor:${data.visitorId}`).emit(SOCKET_EVENTS.MESSAGE_RECEIVE, {
          message: messageData,
        });
        io.to(`conversation:${conversation._id.toString()}`).emit(SOCKET_EVENTS.MESSAGE_RECEIVE, {
          message: messageData,
        });

        socket.emit(SOCKET_EVENTS.ACK, { messageId: messageItem.messageId, received: true });
      } catch (error) {
        console.error('Send message error:', error);
        socket.emit(SOCKET_EVENTS.ERROR, { message: 'Failed to send message', code: 'MESSAGE_ERROR' });
      }
    });

    // Operator start chat (indicates presence)
    socket.on('operator:start-chat', async (data: { visitorId: string }) => {
      try {
        if (userType !== 'operator' || !operatorId) {
          socket.emit(SOCKET_EVENTS.ERROR, { message: 'Unauthorized', code: 'UNAUTHORIZED' });
          return;
        }

        await connectDB();

        const conversation = await ConversationModel.findOne({
          siteId,
          visitorId: data.visitorId,
        });

        if (conversation) {
          conversation.operatorPresent = true;
          conversation.assignedOperatorId = operatorId;
          await conversation.save();

          // Notify visitor
          io.to(`visitor:${data.visitorId}`).emit('operator:present', {
            operatorId,
            present: true,
          });

          // Also notify operators in the conversation room
          io.to(`conversation:${conversation._id.toString()}`).emit('operator:present', {
            operatorId,
            present: true,
          });
        }
      } catch (error) {
        console.error('Operator start chat error:', error);
        socket.emit(SOCKET_EVENTS.ERROR, { message: 'Failed to start chat', code: 'START_CHAT_ERROR' });
      }
    });

    // Operator pause chat (sets operatorPresent to false but keeps conversation open)
    socket.on('operator:pause-chat', async (data: { visitorId: string }) => {
      try {
        if (userType !== 'operator' || !operatorId) {
          socket.emit(SOCKET_EVENTS.ERROR, { message: 'Unauthorized', code: 'UNAUTHORIZED' });
          return;
        }

        await connectDB();

        const conversation = await ConversationModel.findOne({
          siteId,
          visitorId: data.visitorId,
        });

        if (conversation) {
          // Update conversation to set operatorPresent to false (but keep status as 'open')
          conversation.operatorPresent = false;
          await conversation.save();

          // Notify visitor
          io.to(`visitor:${data.visitorId}`).emit('operator:present', {
            operatorId,
            present: false,
          });
        }
      } catch (error) {
        console.error('Operator pause chat error:', error);
      }
    });

    // Operator end chat
    socket.on('operator:end-chat', async (data: { visitorId: string }) => {
      try {
        if (userType !== 'operator' || !operatorId) {
          socket.emit(SOCKET_EVENTS.ERROR, { message: 'Unauthorized', code: 'UNAUTHORIZED' });
          return;
        }

        await connectDB();

        const conversation = await ConversationModel.findOne({
          siteId,
          visitorId: data.visitorId,
        });

        if (conversation) {
          // Clear all messages for this visitorId
          await MessageModel.findOneAndUpdate(
            { visitorId: data.visitorId },
            { $set: { messages: [] } }
          );

          // Update conversation status
          conversation.status = 'closed';
          conversation.operatorPresent = false;
          await conversation.save();

          // Notify visitor
          io.to(`visitor:${data.visitorId}`).emit('operator:present', {
            operatorId,
            present: false,
          });
        }
      } catch (error) {
        console.error('Operator end chat error:', error);
      }
    });

    // Typing indicators
    socket.on(SOCKET_EVENTS.VISITOR_TYPING, (data: { visitorId: string; typing: boolean }) => {
      socket.to(`visitor:${data.visitorId}`).emit(SOCKET_EVENTS.VISITOR_TYPING, {
        visitorId: data.visitorId,
        typing: data.typing,
      });
    });

    socket.on(SOCKET_EVENTS.OPERATOR_TYPING, (data: { visitorId: string; typing: boolean }) => {
      if (userType === 'operator' && operatorId) {
        socket.to(`visitor:${data.visitorId}`).emit(SOCKET_EVENTS.OPERATOR_TYPING, {
          visitorId: data.visitorId,
          operatorId,
          typing: data.typing,
        });
      }
    });

    // Disconnect
    socket.on('disconnect', async () => {
      console.log('Socket disconnected:', socket.id);

      if (userType === 'operator' && operatorId && siteId) {
        try {
          await connectDB();
          const operator = await OperatorModel.findById(operatorId);
          if (operator) {
            operator.online = false;
            operator.lastSeenAt = new Date();
            await operator.save();

            io.to(`site:${siteId}`).emit(SOCKET_EVENTS.OPERATOR_ONLINE, {
              operatorId,
              online: false,
            });
          }
        } catch (error) {
          console.error('Disconnect error:', error);
        }
      }
    });
  });
}
