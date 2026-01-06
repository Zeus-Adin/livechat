'use client';

import { useEffect, useState } from 'react';
import { getAuthHeaders } from '@/lib/auth-client';
import Link from 'next/link';

interface Conversation {
  id: string;
  siteId: string;
  visitorId: string;
  assignedOperatorId?: string;
  status: string;
  lastMessageAt: string;
  unreadCount: number;
  createdAt: string;
}

export default function ConversationsPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'open' | 'closed'>('all');

  useEffect(() => {
    fetchConversations();
    
    // Poll for new conversations every 3 seconds
    const interval = setInterval(() => {
      fetchConversations();
    }, 3000);

    return () => clearInterval(interval);
  }, [filter]);

  const fetchConversations = async () => {
    try {
      const url = filter !== 'all' 
        ? `/api/conversations?status=${filter}`
        : '/api/conversations';
      
      const response = await fetch(url, {
        headers: getAuthHeaders(),
      });
      const data = await response.json();
      setConversations(data.conversations || []);
    } catch (error) {
      console.error('Failed to fetch conversations:', error);
    } finally {
      setLoading(false);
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

  return (
    <div>
      <div style={styles.header}>
        <h1 style={styles.title}>Conversations</h1>
        <div style={styles.filters}>
          <button
            onClick={() => setFilter('all')}
            style={{
              ...styles.filterButton,
              ...(filter === 'all' ? styles.filterButtonActive : {}),
            }}
          >
            All
          </button>
          <button
            onClick={() => setFilter('open')}
            style={{
              ...styles.filterButton,
              ...(filter === 'open' ? styles.filterButtonActive : {}),
            }}
          >
            Open
          </button>
          <button
            onClick={() => setFilter('closed')}
            style={{
              ...styles.filterButton,
              ...(filter === 'closed' ? styles.filterButtonActive : {}),
            }}
          >
            Closed
          </button>
        </div>
      </div>

      {conversations.length === 0 ? (
        <div style={styles.emptyState}>
          <p>No conversations yet. Conversations will appear here when visitors start chatting.</p>
        </div>
      ) : (
        <div style={styles.conversationsList}>
          {conversations.map((conv) => (
            <Link
              key={conv.id}
              href={`/dashboard/conversations/${conv.id}`}
              style={styles.conversationCard}
            >
              <div style={styles.conversationHeader}>
                <div style={styles.conversationMeta}>
                  <span style={styles.visitorId}>
                    Visitor {typeof conv.visitorId === 'string' 
                      ? conv.visitorId.substring(0, 8) 
                      : String(conv.visitorId || 'unknown').substring(0, 8)}
                  </span>
                  <span
                    style={{
                      ...styles.statusBadge,
                      background: getStatusColor(conv.status),
                    }}
                  >
                    {conv.status}
                  </span>
                </div>
                {conv.unreadCount > 0 && (
                  <span style={styles.unreadBadge}>{conv.unreadCount}</span>
                )}
              </div>
              <div style={styles.conversationFooter}>
                <span style={styles.timestamp}>
                  {new Date(conv.lastMessageAt).toLocaleString()}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

const styles = {
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '32px',
  },
  title: {
    fontSize: '32px',
    fontWeight: 'bold',
    color: '#1a202c',
  },
  filters: {
    display: 'flex',
    gap: '8px',
  },
  filterButton: {
    padding: '8px 16px',
    background: 'white',
    border: '1px solid #e2e8f0',
    borderRadius: '6px',
    fontSize: '14px',
    cursor: 'pointer',
    color: '#4a5568',
  },
  filterButtonActive: {
    background: '#667eea',
    color: 'white',
    borderColor: '#667eea',
  },
  emptyState: {
    background: 'white',
    padding: '48px',
    borderRadius: '12px',
    textAlign: 'center' as const,
    color: '#718096',
  },
  conversationsList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '12px',
  },
  conversationCard: {
    background: 'white',
    padding: '20px',
    borderRadius: '12px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
    textDecoration: 'none',
    color: 'inherit',
    display: 'block',
    transition: 'transform 0.2s, box-shadow 0.2s',
  },
  conversationHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '12px',
  },
  conversationMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  visitorId: {
    fontSize: '16px',
    fontWeight: '600',
    color: '#1a202c',
  },
  statusBadge: {
    padding: '4px 8px',
    borderRadius: '4px',
    fontSize: '12px',
    fontWeight: '500',
    color: 'white',
  },
  unreadBadge: {
    padding: '4px 8px',
    background: '#667eea',
    color: 'white',
    borderRadius: '12px',
    fontSize: '12px',
    fontWeight: '600',
  },
  conversationFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timestamp: {
    fontSize: '12px',
    color: '#718096',
  },
};





