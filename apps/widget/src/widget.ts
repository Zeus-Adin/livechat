/**
 * ChatWidget - Main widget class
 * Handles UI, socket connection, and message handling
 */

import { SocketClient } from './socket';
import { WidgetUI } from './ui';
import { Storage } from './storage';
import { CryptoManager } from './crypto';
import { SOCKET_EVENTS } from '@packages/shared';

export interface WidgetConfig {
  widgetKey: string;
  apiUrl: string;
  socketUrl: string;
}

export class ChatWidget {
  private config: WidgetConfig;
  private socket: SocketClient;
  private ui: WidgetUI;
  private storage: Storage;
  private crypto: CryptoManager;
  private visitorId: string | null = null;
  private conversationId: string | null = null;
  private siteId: string | null = null;
  private sessionId: string;
  private sharedSecret: string | null = null;
  private messageQueue: Array<{ visitorId: string; message: string }> = [];
  private isInitialized = false;
  private pendingMessageIds: Set<string> = new Set(); // Track temp message IDs to replace
  private pollingInterval: number | null = null; // Interval ID for message polling
  private lastMessageTimestamp: Date | null = null; // Track last message timestamp for polling
  private operatorPresent: boolean = false; // Track operator presence status

  constructor(config: WidgetConfig) {
    this.config = config;
    this.storage = new Storage();
    this.crypto = new CryptoManager();
    this.sessionId = this.storage.getSessionId();

    // Initialize UI
    this.ui = new WidgetUI({
      onOpen: () => this.handleOpen(),
      onClose: () => this.handleClose(),
      onSendMessage: (message: string) => this.handleSendMessage(message),
      onTyping: (typing: boolean) => this.handleTyping(typing),
    });

    // Initialize socket
    this.socket = new SocketClient({
      url: this.config.socketUrl,
      onConnect: () => this.handleSocketConnect(),
      onDisconnect: () => this.handleSocketDisconnect(),
      onError: (error: any) => this.handleSocketError(error),
    });

    // Load saved state
    this.loadSavedState();
  }

  /**
   * Initialize widget and connect to server
   */
  private async initialize() {
    if (this.isInitialized) {
      return;
    }

    try {
      // Generate encryption keys
      await this.crypto.generateKeys();
      const publicKey = await this.crypto.getPublicKey();

      // Initialize visitor
      this.socket.emit(SOCKET_EVENTS.VISITOR_INIT, {
        widgetKey: this.config.widgetKey,
        sessionId: this.sessionId,
        publicKey,
      });

      this.isInitialized = true;
    } catch (error) {
      console.error('Widget initialization error:', error);
      this.ui.showError('Failed to initialize chat. Please refresh the page.');
    }
  }

  /**
   * Handle socket connection
   */
  private handleSocketConnect() {
    console.log('Widget: Socket connected');
    this.ui.setConnectionStatus('connected');

    // Auto-initialize when socket connects (if not already initialized)
    if (!this.isInitialized) {
      this.initialize();
    }

    // Set up socket event listeners
    this.socket.on(SOCKET_EVENTS.VISITOR_INIT_RESPONSE, (data: any) => {
      console.log('Widget: VISITOR_INIT_RESPONSE received', data);
      this.visitorId = data.visitorId;
      this.siteId = data.siteId;

      this.storage.saveVisitorId(data.visitorId);
      
      // Update operator presence status
      if (data.operatorPresent !== undefined) {
        this.operatorPresent = data.operatorPresent;
        this.ui.setOperatorPresent(data.operatorPresent);
      }
      
      // Only set conversationId if one exists (user already clicked chat before)
      if (data.conversationId) {
        console.log('Widget: Existing conversation found', data.conversationId);
        this.conversationId = data.conversationId;
        this.storage.saveConversationId(data.conversationId);
        
        // Load existing messages if provided by server
        if (data.messages && Array.isArray(data.messages) && data.messages.length > 0) {
          console.log('Widget: Loading', data.messages.length, 'existing messages from server');
          this.ui.clearMessages();
          data.messages.forEach((msg: any) => {
            this.ui.addMessage({
              id: msg.id || `msg_${Date.now()}_${Math.random()}`,
              senderType: msg.sender,
              content: msg.msg,
              encrypted: msg.encrypted,
              aiConfidence: msg.aiConfidence,
              createdAt: new Date(msg.timestamp || Date.now()),
            });
          });
          
          // Update lastMessageTimestamp for polling
          const latestTimestamp = data.messages.reduce((latest: Date, msg: any) => {
            const msgTimestamp = new Date(msg.timestamp || Date.now());
            return msgTimestamp > latest ? msgTimestamp : latest;
          }, new Date(0));
          this.lastMessageTimestamp = latestTimestamp;
        }
        
        // If widget is already open, enable input
        if (this.ui.getWindowOpen()) {
          this.ui.clearError();
          this.ui.enableInput();
        }
        
        // Start polling now that we have a conversation
        this.startMessagePolling();
      } else {
        // No conversation exists yet - will be created when user clicks chat button
        console.log('Widget: No conversation yet - waiting for user to click chat button');
        this.conversationId = null;
      }
    });

    this.socket.on(SOCKET_EVENTS.CONVERSATION_START_RESPONSE, (data: any) => {
      console.log('Widget: CONVERSATION_START_RESPONSE received', data);
      this.conversationId = data.conversationId;
      this.storage.saveConversationId(data.conversationId);
      
      // Update visitorId if a new one was created (for unique visitorId on new chats)
      if (data.visitorId && data.visitorId !== this.visitorId) {
        console.log('Widget: VisitorId updated to', data.visitorId);
        this.visitorId = data.visitorId;
        this.storage.saveVisitorId(data.visitorId);
      }
      
      // Update operator presence status
      if (data.operatorPresent !== undefined) {
        this.operatorPresent = data.operatorPresent;
        this.ui.setOperatorPresent(data.operatorPresent);
      }
      
      // Clear the "waiting" message and enable input
      this.ui.clearError();
      this.ui.enableInput();
      
      // Always clear messages first to ensure we start fresh (messages array should be empty for new conversations)
      this.ui.clearMessages();
      this.lastMessageTimestamp = null;
      
      // Load any existing messages if provided (should be empty for new conversations after closed ones)
      if (data.messages && Array.isArray(data.messages) && data.messages.length > 0) {
        console.log('Widget: Loading', data.messages.length, 'messages from conversation start');
        data.messages.forEach((msg: any) => {
          this.ui.addMessage({
            id: msg.id || `msg_${Date.now()}_${Math.random()}`,
            senderType: msg.sender,
            content: msg.msg,
            encrypted: msg.encrypted,
            aiConfidence: msg.aiConfidence,
            createdAt: new Date(msg.timestamp || Date.now()),
          });
        });
        
        // Update lastMessageTimestamp for polling
        const latestTimestamp = data.messages.reduce((latest: Date, msg: any) => {
          const msgTimestamp = new Date(msg.timestamp || Date.now());
          return msgTimestamp > latest ? msgTimestamp : latest;
        }, new Date(0));
        this.lastMessageTimestamp = latestTimestamp;
      }
      
      // Start polling now that we have a conversation
      this.startMessagePolling();
    });

    this.socket.on(SOCKET_EVENTS.MESSAGE_RECEIVE, (data: any) => {
      console.log('Widget: Message received', data);
      // Handle messages for current conversation
      if (data.message) {
        // Check if message is for current conversation
        // Accept if: conversationId matches, OR visitorId matches (for backward compatibility)
        const isForCurrentConversation = 
          (data.message.conversationId && data.message.conversationId === this.conversationId) ||
          (!data.message.conversationId && data.message.visitorId === this.visitorId) ||
          (data.message.visitorId === this.visitorId); // Always accept if visitorId matches
        
        if (isForCurrentConversation) {
          console.log('Widget: Processing message for current conversation', data.message);
          this.handleReceiveMessage(data.message);
        } else {
          console.log('Widget: Ignoring message - not for current conversation', {
            messageConversationId: data.message.conversationId,
            currentConversationId: this.conversationId,
            messageVisitorId: data.message.visitorId,
            currentVisitorId: this.visitorId,
          });
        }
      }
    });

    // Listen for conversation close events
    this.socket.on(SOCKET_EVENTS.CONVERSATION_CLOSE, (data: { conversationId?: string }) => {
      console.log('Widget: Conversation closed event received', data);
      this.clearConversation();
    });

    // Listen for operator presence
    this.socket.on('operator:present', (data: { operatorId: string; present: boolean }) => {
      this.operatorPresent = data.present;
      this.ui.setOperatorPresent(data.present);
      
      if (data.present) {
        this.ui.addMessage({
          id: `sys_${Date.now()}`,
          senderType: 'system',
          content: 'An agent is now available',
          createdAt: new Date(),
        });
      } else {
        this.ui.addMessage({
          id: `sys_${Date.now()}`,
          senderType: 'system',
          content: 'Agent has left the chat',
          createdAt: new Date(),
        });
      }
    });

    this.socket.on(SOCKET_EVENTS.OPERATOR_TYPING, (data: any) => {
      this.ui.showOperatorTyping(data.typing);
    });

    this.socket.on(SOCKET_EVENTS.ACK, (data: any) => {
      this.ui.markMessageSent(data.messageId);
    });

    this.socket.on(SOCKET_EVENTS.ERROR, (error: any) => {
      this.ui.showError(error.message || 'An error occurred');
    });

      // Process queued messages
      this.processMessageQueue();

      // Start polling for messages as a fallback
      this.startMessagePolling();
    }

  /**
   * Handle socket disconnection
   */
  private handleSocketDisconnect() {
    console.log('Widget: Socket disconnected');
    this.ui.setConnectionStatus('disconnected');
  }

  /**
   * Handle socket errors
   */
  private handleSocketError(error: any) {
    console.error('Widget: Socket error:', error);
    this.ui.showError('Connection error. Attempting to reconnect...');
  }

  /**
   * Handle widget open
   */
  private async handleOpen() {
    await this.initialize();

    // If we already have a conversationId from saved state, enable input
    // Messages will be loaded via Socket.IO when VISITOR_INIT_RESPONSE is received
    if (this.conversationId) {
      this.ui.clearError();
      this.ui.enableInput();
      // Don't fetch via API - messages come via Socket.IO
      return;
    }

    // Wait a bit for visitor initialization if not ready
    if (!this.visitorId) {
      // Wait for VISITOR_INIT_RESPONSE
      return;
    }

    if (!this.conversationId) {
      // Start new conversation
      this.startConversation();
    } else {
      // Conversation exists - messages should already be loaded via VISITOR_INIT_RESPONSE
      this.ui.clearError();
      this.ui.enableInput();
      // Don't fetch via API - messages come via Socket.IO
    }
  }

  /**
   * Start a new conversation
   */
  private startConversation() {
    if (!this.visitorId) {
      console.warn('Cannot start conversation: visitorId not set');
      return;
    }

    console.log('Widget: Starting conversation for visitorId:', this.visitorId);
    
    // Clear any cached messages before starting a new conversation
    // This ensures we don't append old messages if the previous conversation was closed
    this.ui.clearMessages();
    this.lastMessageTimestamp = null;
    
    // Clear the old conversationId so we start fresh
    if (this.conversationId) {
      console.log('Widget: Clearing old conversationId before starting new conversation');
      this.conversationId = null;
      this.storage.saveConversationId('');
    }
    
    this.socket.emit(SOCKET_EVENTS.CONVERSATION_START, {
      visitorId: this.visitorId,
    });
  }

  /**
   * Handle widget close
   */
  private handleClose() {
    // Save state
    this.storage.saveConversationId(this.conversationId);
  }

  /**
   * Handle send message
   */
  private async handleSendMessage(content: string) {
    if (!this.visitorId) {
      this.ui.showError('Please wait for initialization...');
      return;
    }

    try {
      // Add to UI immediately (optimistic update)
      const tempId = `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      this.pendingMessageIds.add(tempId);
      
      this.ui.addMessage({
        id: tempId,
        senderType: 'visitor',
        content,
        encrypted: false,
        createdAt: new Date(),
      });

      // Send via socket with visitorId and message string
      this.socket.emit(SOCKET_EVENTS.MESSAGE_SEND, {
        visitorId: this.visitorId,
        message: content, // Send plain text message
      });

      // Queue for retry if offline
      this.messageQueue.push({
        visitorId: this.visitorId,
        message: content,
      });
    } catch (error) {
      console.error('Send message error:', error);
      this.ui.showError('Failed to send message. Please try again.');
    }
  }

  /**
   * Handle receive message
   */
  private async handleReceiveMessage(message: any) {
    try {
      // New format: {sender: 'operator' | 'visitor', msg: string, timestamp: Date}
      const sender = message.sender === 'operator' ? 'operator' : 'visitor';
      const content = message.msg;
      const messageId = message.id || `msg_${Date.now()}`;

      // If this is a visitor message (sent by us), check if we already have a temp version
      if (sender === 'visitor' && this.visitorId) {
        // Try to find and replace the temp message
        const replaced = this.ui.replaceTempMessage(content, messageId);
        if (replaced) {
          // Found and replaced temp message, remove from pending set
          this.pendingMessageIds.delete(replaced);
          return; // Don't add again
        }
      }

      // For operator messages or if no temp message found, add normally
      // But check for duplicates first
      if (!this.ui.hasMessage(messageId, content)) {
        this.ui.addMessage({
          id: messageId,
          senderType: sender,
          content,
          encrypted: message.encrypted || false,
          aiConfidence: message.aiConfidence,
          createdAt: new Date(message.timestamp || Date.now()),
        });
      }
    } catch (error) {
      console.error('Receive message error:', error);
    }
  }

  /**
   * Handle typing indicator
   */
  private handleTyping(typing: boolean) {
    if (this.visitorId) {
      this.socket.emit(SOCKET_EVENTS.VISITOR_TYPING, {
        visitorId: this.visitorId,
        typing,
      });
    }
  }

  /**
   * Load conversation history
   * Messages will be received via Socket.IO, so we don't need to fetch via API
   */
  private async loadConversationHistory() {
    if (!this.conversationId || !this.visitorId) {
      return;
    }

    // Messages will come via Socket.IO when they're sent
    // No need to fetch via REST API (avoids CORS and auth issues)
    console.log('Widget: Conversation ready, waiting for messages via Socket.IO');
  }

  /**
   * Process queued messages (retry failed sends)
   */
  private processMessageQueue() {
    while (this.messageQueue.length > 0) {
      const queued = this.messageQueue.shift();
      if (queued && this.visitorId) {
        this.socket.emit(SOCKET_EVENTS.MESSAGE_SEND, {
          visitorId: queued.visitorId,
          message: queued.message,
        });
      }
    }
  }

  /**
   * Start polling for messages every 5 seconds as a fallback
   */
  private startMessagePolling() {
    // Clear any existing interval
    if (this.pollingInterval !== null) {
      clearInterval(this.pollingInterval);
    }

    // Only poll if we have a conversationId
    if (!this.conversationId || !this.visitorId) {
      return;
    }

    // Poll immediately, then every 5 seconds
    this.pollMessages();
    this.pollingInterval = window.setInterval(() => {
      this.pollMessages();
    }, 5000);
  }

  /**
   * Stop polling for messages
   */
  private stopMessagePolling() {
    if (this.pollingInterval !== null) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
  }

  /**
   * Clear conversation and all cached messages
   */
  private clearConversation() {
    console.log('Widget: Clearing conversation and all messages');
    this.ui.clearMessages();
    this.lastMessageTimestamp = null;
    this.stopMessagePolling();
    this.ui.disableInput('This conversation has been closed.');
    this.conversationId = null;
    this.storage.saveConversationId('');
  }

  /**
   * Poll for new messages from the server
   */
  private async pollMessages() {
    if (!this.conversationId || !this.visitorId || !this.config.apiUrl) {
      return;
    }

    try {
      // Clean up apiUrl to remove any query parameters or trailing slashes
      let baseUrl = this.config.apiUrl.trim();
      // Remove query parameters if any
      baseUrl = baseUrl.split('?')[0];
      // Remove trailing slash
      baseUrl = baseUrl.replace(/\/$/, '');
      
      // Use the widget API endpoint to fetch messages
      const url = `${baseUrl}/api/widget/messages?visitorId=${this.visitorId}&conversationId=${this.conversationId}&widgetKey=${this.config.widgetKey}`;
      
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        console.log('Widget: Polling - Failed to fetch messages', response.status);
        return;
      }

      const data = await response.json();
      console.log('Widget: Polling - Messages fetched', data);

      // If conversation status is closed, clear all messages
      if (data.status === 'closed') {
        console.log('Widget: Conversation status is closed - clearing all messages');
        this.clearConversation();
        return;
      }

      // Update operator presence status from polling response
      if (data.operatorPresent !== undefined) {
        if (this.operatorPresent !== data.operatorPresent) {
          this.operatorPresent = data.operatorPresent;
          this.ui.setOperatorPresent(data.operatorPresent);
        }
      }

      if (data.messages && Array.isArray(data.messages)) {
        // Filter to only new messages (after lastMessageTimestamp)
        const newMessages = data.messages.filter((msg: any) => {
          const msgTimestamp = new Date(msg.timestamp || msg.createdAt);
          if (this.lastMessageTimestamp && msgTimestamp <= this.lastMessageTimestamp) {
            return false; // Already seen this message
          }
          return true;
        });

        if (newMessages.length > 0) {
          console.log(`Widget: Polling - Found ${newMessages.length} new messages`);
          
          // Update lastMessageTimestamp to the latest message
          const latestTimestamp = newMessages.reduce((latest: Date, msg: any) => {
            const msgTimestamp = new Date(msg.timestamp || msg.createdAt);
            return msgTimestamp > latest ? msgTimestamp : latest;
          }, this.lastMessageTimestamp || new Date(0));
          this.lastMessageTimestamp = latestTimestamp;

          // Add new messages to UI (avoiding duplicates)
          newMessages.forEach((msg: any) => {
            // Check if we already have this message
            if (!this.ui.hasMessage(msg.id || `msg_${msg.timestamp}`, msg.msg || msg.content)) {
              this.ui.addMessage({
                id: msg.id || `msg_${Date.now()}_${Math.random()}`,
                senderType: msg.sender || msg.senderType || 'operator',
                content: msg.msg || msg.content,
                encrypted: msg.encrypted || false,
                aiConfidence: msg.aiConfidence,
                createdAt: new Date(msg.timestamp || msg.createdAt || Date.now()),
              });
            }
          });
        }
      }
    } catch (error) {
      console.error('Widget: Polling error', error);
    }
  }

  /**
   * Load saved state from storage
   */
  private loadSavedState() {
    this.visitorId = this.storage.getVisitorId();
    this.conversationId = this.storage.getConversationId();
  }

  /**
   * Public API: Open widget
   */
  public open() {
    this.ui.open();
  }

  /**
   * Public API: Close widget
   */
  public close() {
    this.ui.close();
  }

  /**
   * Public API: Send message programmatically
   */
  public sendMessage(message: string) {
    this.handleSendMessage(message);
  }

  /**
   * Public API: Destroy widget
   */
  public destroy() {
    this.stopMessagePolling();
    this.socket.disconnect();
    this.ui.destroy();
  }
}





