'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getAuthHeaders } from '@/lib/auth-client';
import Link from 'next/link';
import { io, Socket } from 'socket.io-client';

interface Message {
  id: string;
  sender: 'operator' | 'user';
  msg: string;
  timestamp: string;
}

interface Conversation {
  id: string;
  siteId: string;
  visitorId: string;
  assignedOperatorId?: string;
  status: string;
  lastMessageAt: string;
  unreadCount: number;
  operatorPresent: boolean;
  createdAt: string;
}

export default function ConversationDetailPage() {
  const params = useParams();
  const router = useRouter();
  const conversationId = params.id as string;
  
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [socket, setSocket] = useState<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const lastMessageTimestampRef = useRef<Date | null>(null);

  useEffect(() => {
    fetchConversation();
    fetchMessages();
  }, [conversationId]);

  useEffect(() => {
    connectSocket();

    return () => {
      if (socket) {
        socket.disconnect();
      }
      // Clean up polling interval
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
        pollingIntervalRef.current = null;
      }
    };
  }, []);

  // Start/stop polling based on conversation state
  useEffect(() => {
    // Only poll if conversation is active and operator is present
    if (conversation && conversation.operatorPresent && conversation.status === 'open') {
      startMessagePolling();
    } else {
      stopMessagePolling();
    }

    return () => {
      stopMessagePolling();
    };
  }, [conversation?.operatorPresent, conversation?.status, conversationId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const fetchConversation = async () => {
    try {
      const response = await fetch(`/api/conversations/${conversationId}`, {
        headers: getAuthHeaders(),
      });
      const data = await response.json();
      setConversation(data.conversation);
    } catch (error) {
      console.error('Failed to fetch conversation:', error);
    }
  };

  const fetchMessages = async (onlyNew: boolean = false) => {
    try {
      const response = await fetch(`/api/conversations/${conversationId}/messages`, {
        headers: getAuthHeaders(),
      });
      const data = await response.json();
      const fetchedMessages = data.messages || [];
      
      if (onlyNew && lastMessageTimestampRef.current) {
        // Filter to only new messages (after lastMessageTimestamp)
        const newMessages = fetchedMessages.filter((msg: Message) => {
          const msgTimestamp = new Date(msg.timestamp);
          return msgTimestamp > lastMessageTimestampRef.current!;
        });

        if (newMessages.length > 0) {
          console.log(`Dashboard: Polling - Found ${newMessages.length} new messages`);
          
          // Update lastMessageTimestamp to the latest message
          const latestTimestamp = newMessages.reduce((latest: Date, msg: Message) => {
            const msgTimestamp = new Date(msg.timestamp);
            return msgTimestamp > latest ? msgTimestamp : latest;
          }, lastMessageTimestampRef.current);
          lastMessageTimestampRef.current = latestTimestamp;

          // Add new messages (avoid duplicates)
          setMessages((prev) => {
            const existingIds = new Set(prev.map(m => m.id));
            const uniqueNewMessages = newMessages.filter(msg => !existingIds.has(msg.id));
            return [...prev, ...uniqueNewMessages];
          });
        }
      } else {
        // Initial load - set all messages
        setMessages(fetchedMessages);
        
        // Update lastMessageTimestamp to the latest message
        if (fetchedMessages.length > 0) {
          const latestTimestamp = fetchedMessages.reduce((latest: Date, msg: Message) => {
            const msgTimestamp = new Date(msg.timestamp);
            return msgTimestamp > latest ? msgTimestamp : latest;
          }, new Date(0));
          lastMessageTimestampRef.current = latestTimestamp;
        }
      }
    } catch (error) {
      console.error('Failed to fetch messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const startMessagePolling = () => {
    // Clear any existing interval
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
    }

    // Poll immediately, then every 5 seconds
    fetchMessages(true); // Fetch new messages only
    pollingIntervalRef.current = setInterval(() => {
      fetchMessages(true); // Fetch new messages only
    }, 5000);
    
    console.log('Dashboard: Started message polling every 5 seconds');
  };

  const stopMessagePolling = () => {
    if (pollingIntervalRef.current) {
      clearInterval(pollingIntervalRef.current);
      pollingIntervalRef.current = null;
      console.log('Dashboard: Stopped message polling');
    }
  };

  const connectSocket = () => {
    const token = localStorage.getItem('chatlive_token') || localStorage.getItem('auth-token');
    if (!token) {
      console.warn('No auth token found');
      return;
    }

    const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || window.location.origin;

    const newSocket = io(socketUrl, {
      path: '/api/socket',
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    newSocket.on('connect', () => {
      console.log('Socket connected');
      // Connect as operator
      newSocket.emit('operator:connect', { token });
      
      // Listen for operator presence updates
      newSocket.on('operator:present', (data: { operatorId: string; present: boolean }) => {
        console.log('Operator presence update:', data);
        setConversation(prev => {
          if (prev && prev.visitorId) {
            return { ...prev, operatorPresent: data.present };
          }
          return prev;
        });
      });
    });

    newSocket.on('message:receive', (data: { message: Message }) => {
      console.log('Dashboard: Message received via Socket.IO', data);
      // Use a closure to capture the current conversation
      setConversation((currentConv) => {
        if (currentConv && data.message.visitorId === currentConv.visitorId) {
          setMessages((prev) => {
            // Avoid duplicates
            if (prev.some(m => m.id === data.message.id)) {
              return prev;
            }
            const newMessage = data.message;
            // Update lastMessageTimestamp if this message is newer
            const msgTimestamp = new Date(newMessage.timestamp);
            if (!lastMessageTimestampRef.current || msgTimestamp > lastMessageTimestampRef.current) {
              lastMessageTimestampRef.current = msgTimestamp;
            }
            return [...prev, newMessage];
          });
        }
        return currentConv;
      });
    });

    newSocket.on('error', (error: any) => {
      console.error('Socket error:', error);
    });

    newSocket.on('disconnect', () => {
      console.log('Socket disconnected');
    });

    setSocket(newSocket);
  };

  const sendMessage = async () => {
    if (!message.trim() || sending || !conversation) return;

    setSending(true);
    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          visitorId: conversation.visitorId,
          message: message.trim(),
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const newOperatorMessage = {
          id: data.message.messageId,
          sender: 'operator' as const,
          msg: data.message.msg,
          timestamp: data.message.timestamp,
        };
        setMessages((prev) => [...prev, newOperatorMessage]);
        
        // Update lastMessageTimestamp
        const msgTimestamp = new Date(newOperatorMessage.timestamp);
        if (!lastMessageTimestampRef.current || msgTimestamp > lastMessageTimestampRef.current) {
          lastMessageTimestampRef.current = msgTimestamp;
        }
        
        setMessage('');
        // Refresh conversation to update lastMessageAt
        fetchConversation();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to send message');
      }
    } catch (error) {
      console.error('Failed to send message:', error);
      alert('Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const startChat = async () => {
    if (!conversation) {
      alert('Conversation not loaded');
      return;
    }

    if (!socket) {
      alert('Socket not connected. Please refresh the page.');
      return;
    }

    try {
      console.log('Starting chat for visitorId:', conversation.visitorId);
      
      // Update local state immediately for better UX
      setConversation(prev => prev ? { ...prev, operatorPresent: true } : null);
      
      // Emit socket event
      socket.emit('operator:start-chat', {
        visitorId: conversation.visitorId,
      });
      
      // Also update via API to ensure persistence
      const response = await fetch(`/api/conversations/${conversationId}`, {
        method: 'PUT',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          operatorPresent: true,
          status: 'open',
        }),
      });

      if (response.ok) {
        // Fetch updated conversation to get latest state
        await fetchConversation();
      } else {
        const error = await response.json();
        console.error('Failed to update conversation:', error);
      }
    } catch (error) {
      console.error('Failed to start chat:', error);
      alert('Failed to start chat. Please try again.');
    }
  };

  const pauseChat = async () => {
    if (!conversation || !socket) return;

    try {
      // Update conversation to set operatorPresent to false (but keep status as 'open')
      const response = await fetch(`/api/conversations/${conversationId}`, {
        method: 'PUT',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          operatorPresent: false,
        }),
      });

      if (response.ok) {
        // Update local state
        setConversation(prev => prev ? { ...prev, operatorPresent: false } : null);
        
        // Notify visitor via socket (pause event, not end-chat which closes conversation)
        socket.emit('operator:pause-chat', {
          visitorId: conversation.visitorId,
        });
        
        // Fetch updated conversation
        fetchConversation();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to pause chat');
      }
    } catch (error) {
      console.error('Failed to pause chat:', error);
      alert('Failed to pause chat');
    }
  };

  const endChat = async () => {
    if (!conversation || !socket) return;
    
    if (!confirm('Are you sure you want to end this chat? All messages will be cleared.')) {
      return;
    }

    try {
      socket.emit('operator:end-chat', {
        visitorId: conversation.visitorId,
      });
      
      // Clear messages locally
      setMessages([]);
      
      // Update conversation status
      const response = await fetch(`/api/conversations/${conversationId}`, {
        method: 'PUT',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          status: 'closed',
        }),
      });

      if (response.ok) {
        fetchConversation();
        alert('Chat ended successfully');
      }
    } catch (error) {
      console.error('Failed to end chat:', error);
      alert('Failed to end chat');
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open':
        return '#48bb78';
      case 'closed':
        return '#a0aec0';
      default:
        return '#ed8936';
    }
  };

  if (loading) {
    return <div style={{ padding: '40px', textAlign: 'center' }}>Loading...</div>;
  }

  if (!conversation) {
    return (
      <div style={{ padding: '40px', textAlign: 'center' }}>
        <p>Conversation not found</p>
        <Link href="/dashboard/conversations" style={styles.backLink}>
          ← Back to Conversations
        </Link>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div style={styles.headerLeft}>
          <Link href="/dashboard/conversations" style={styles.backLink}>
            ← Back
          </Link>
          <div style={styles.conversationInfo}>
            <h1 style={styles.title}>
              Conversation {conversation.id.substring(0, 8)}
            </h1>
            <div style={styles.meta}>
              <span style={styles.visitorId}>
                Visitor: {typeof conversation.visitorId === 'string'
                  ? conversation.visitorId.substring(0, 8)
                  : String(conversation.visitorId || 'unknown').substring(0, 8)}
              </span>
              <span
                style={{
                  ...styles.statusBadge,
                  background: getStatusColor(conversation.status),
                }}
              >
                {conversation.status}
              </span>
              {conversation.operatorPresent && (
                <span style={styles.presentBadge}>Operator Present</span>
              )}
            </div>
          </div>
        </div>
        <div style={styles.headerActions}>
          {!conversation.operatorPresent && conversation.status === 'open' && (
            <button onClick={startChat} style={styles.startButton}>
              Start Chat
            </button>
          )}
          {conversation.operatorPresent && (
            <>
              <button onClick={pauseChat} style={styles.pauseButton}>
                Pause
              </button>
              <button onClick={endChat} style={styles.endButton}>
                End Chat
              </button>
            </>
          )}
        </div>
      </div>

      <div style={styles.messagesContainer}>
        {messages.length === 0 ? (
          <div style={styles.emptyState}>
            <p>No messages yet. {conversation.operatorPresent ? 'Start the conversation!' : 'Click "Start Chat" to begin.'}</p>
          </div>
        ) : (
          <div style={styles.messagesList}>
            {messages.map((msg) => {
              // For operator: operator messages on right, user messages on left
              const isOperator = msg.sender === 'operator';
              return (
                <div
                  key={msg.id}
                  style={{
                    ...styles.message,
                    ...(isOperator ? styles.operatorMessage : styles.userMessage),
                  }}
                >
                  <div style={styles.messageHeader}>
                    <span style={styles.messageSender}>
                      {isOperator ? 'You' : 'Visitor'}
                    </span>
                    <span style={styles.messageTime}>
                      {new Date(msg.timestamp).toLocaleTimeString()}
                    </span>
                  </div>
                  <div style={styles.messageContent}>
                    {msg.msg}
                  </div>
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {conversation.operatorPresent && (
        <div style={styles.inputContainer}>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Type your message..."
            style={styles.input}
            rows={3}
            disabled={sending || !conversation.operatorPresent}
          />
          <button
            onClick={sendMessage}
            disabled={!message.trim() || sending || !conversation.operatorPresent}
            style={{
              ...styles.sendButton,
              ...((!message.trim() || sending || !conversation.operatorPresent) ? styles.sendButtonDisabled : {}),
            }}
          >
            {sending ? 'Sending...' : 'Send'}
          </button>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column' as const,
    height: 'calc(100vh - 80px)',
    background: '#f7fafc',
  },
  header: {
    background: 'white',
    padding: '20px 24px',
    borderBottom: '1px solid #e2e8f0',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: '16px',
  },
  headerActions: {
    display: 'flex',
    gap: '12px',
  },
  backLink: {
    color: '#667eea',
    textDecoration: 'none',
    fontSize: '14px',
    fontWeight: '500',
  },
  conversationInfo: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '8px',
  },
  title: {
    fontSize: '24px',
    fontWeight: 'bold',
    color: '#1a202c',
    margin: 0,
  },
  meta: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  visitorId: {
    fontSize: '14px',
    color: '#718096',
  },
  statusBadge: {
    padding: '4px 8px',
    borderRadius: '4px',
    fontSize: '12px',
    fontWeight: '500',
    color: 'white',
  },
  presentBadge: {
    padding: '4px 8px',
    borderRadius: '4px',
    fontSize: '12px',
    fontWeight: '500',
    background: '#48bb78',
    color: 'white',
  },
  startButton: {
    padding: '10px 20px',
    background: '#48bb78',
    color: 'white',
    border: 'none',
    borderRadius: '6px',
    fontSize: '14px',
    fontWeight: '500',
    cursor: 'pointer',
  },
  pauseButton: {
    padding: '10px 20px',
    background: '#ed8936',
    color: 'white',
    border: 'none',
    borderRadius: '6px',
    fontSize: '14px',
    fontWeight: '500',
    cursor: 'pointer',
  },
  endButton: {
    padding: '10px 20px',
    background: '#e53e3e',
    color: 'white',
    border: 'none',
    borderRadius: '6px',
    fontSize: '14px',
    fontWeight: '500',
    cursor: 'pointer',
  },
  messagesContainer: {
    flex: 1,
    overflowY: 'auto' as const,
    padding: '24px',
    background: 'white',
  },
  emptyState: {
    textAlign: 'center' as const,
    padding: '48px',
    color: '#718096',
  },
  messagesList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '16px',
  },
  message: {
    padding: '12px 16px',
    borderRadius: '12px',
    maxWidth: '70%',
    wordWrap: 'break-word' as const,
  },
  operatorMessage: {
    alignSelf: 'flex-end',
    background: '#667eea',
    color: 'white',
  },
  userMessage: {
    alignSelf: 'flex-start',
    background: '#f0f0f0',
    color: '#1a202c',
  },
  messageHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '4px',
    fontSize: '12px',
    opacity: 0.8,
  },
  messageSender: {
    fontWeight: '600',
  },
  messageTime: {
    marginLeft: '8px',
  },
  messageContent: {
    fontSize: '14px',
    lineHeight: '1.5',
  },
  inputContainer: {
    background: 'white',
    padding: '16px 24px',
    borderTop: '1px solid #e2e8f0',
    display: 'flex',
    gap: '12px',
    alignItems: 'flex-end',
  },
  input: {
    flex: 1,
    padding: '12px',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    fontSize: '14px',
    fontFamily: 'inherit',
    resize: 'none' as const,
    outline: 'none',
  },
  sendButton: {
    padding: '12px 24px',
    background: '#667eea',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '500',
    cursor: 'pointer',
  },
  sendButtonDisabled: {
    background: '#cbd5e0',
    cursor: 'not-allowed',
  },
};
