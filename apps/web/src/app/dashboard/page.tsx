'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getAuthHeaders } from '@/lib/auth-client';

export default function DashboardPage() {
  const [stats, setStats] = useState({
    sites: 0,
    conversations: 0,
    messages: 0,
    operators: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const [sitesRes, conversationsRes] = await Promise.all([
        fetch('/api/sites', { headers: getAuthHeaders() }),
        fetch('/api/conversations', { headers: getAuthHeaders() }),
      ]);

      const sitesData = await sitesRes.json();
      const conversationsData = await conversationsRes.json();

      setStats({
        sites: sitesData.sites?.length || 0,
        conversations: conversationsData.conversations?.length || 0,
        messages: 0, // Would need separate endpoint
        operators: 0, // Would need separate endpoint
      });
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div style={{ padding: '40px', textAlign: 'center' }}>Loading...</div>;
  }

  return (
    <div>
      <h1 style={styles.title}>Dashboard</h1>
      
      <div style={styles.statsGrid}>
        <div style={styles.statCard}>
          <div style={styles.statValue}>{stats.sites}</div>
          <div style={styles.statLabel}>Sites</div>
          <Link href="/dashboard/sites" style={styles.statLink}>
            Manage sites →
          </Link>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statValue}>{stats.conversations}</div>
          <div style={styles.statLabel}>Conversations</div>
          <Link href="/dashboard/conversations" style={styles.statLink}>
            View conversations →
          </Link>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statValue}>{stats.messages}</div>
          <div style={styles.statLabel}>Total Messages</div>
        </div>

        <div style={styles.statCard}>
          <div style={styles.statValue}>{stats.operators}</div>
          <div style={styles.statLabel}>Operators</div>
        </div>
      </div>

      <div style={styles.quickStart}>
        <h2 style={styles.sectionTitle}>Quick Start</h2>
        <div style={styles.quickStartContent}>
          <div style={styles.quickStartCard}>
            <h3 style={styles.quickStartTitle}>1. Create a Site</h3>
            <p style={styles.quickStartText}>
              Create a new site to get your widget key and API key for embedding the chat widget.
            </p>
            <Link href="/dashboard/sites" style={styles.quickStartButton}>
              Create Site
            </Link>
          </div>

          <div style={styles.quickStartCard}>
            <h3 style={styles.quickStartTitle}>2. Embed Widget</h3>
            <p style={styles.quickStartText}>
              Add the widget script to your website using the widget key from your site settings.
            </p>
            <code style={styles.code}>
              {`<script src="..." data-widget-key="YOUR_KEY"></script>`}
            </code>
          </div>

          <div style={styles.quickStartCard}>
            <h3 style={styles.quickStartTitle}>3. Start Chatting</h3>
            <p style={styles.quickStartText}>
              View and respond to conversations from your visitors in real-time.
            </p>
            <Link href="/dashboard/conversations" style={styles.quickStartButton}>
              View Conversations
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  title: {
    fontSize: '32px',
    fontWeight: 'bold',
    marginBottom: '32px',
    color: '#1a202c',
  },
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
    gap: '24px',
    marginBottom: '48px',
  },
  statCard: {
    background: 'white',
    padding: '24px',
    borderRadius: '12px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
  },
  statValue: {
    fontSize: '36px',
    fontWeight: 'bold',
    color: '#667eea',
    marginBottom: '8px',
  },
  statLabel: {
    fontSize: '14px',
    color: '#718096',
    marginBottom: '12px',
  },
  statLink: {
    fontSize: '14px',
    color: '#667eea',
    textDecoration: 'none',
    fontWeight: '500',
  },
  quickStart: {
    marginTop: '48px',
  },
  sectionTitle: {
    fontSize: '24px',
    fontWeight: 'bold',
    marginBottom: '24px',
    color: '#1a202c',
  },
  quickStartContent: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: '24px',
  },
  quickStartCard: {
    background: 'white',
    padding: '24px',
    borderRadius: '12px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
  },
  quickStartTitle: {
    fontSize: '18px',
    fontWeight: 'bold',
    marginBottom: '12px',
    color: '#1a202c',
  },
  quickStartText: {
    fontSize: '14px',
    color: '#718096',
    marginBottom: '16px',
    lineHeight: '1.6',
  },
  quickStartButton: {
    display: 'inline-block',
    padding: '8px 16px',
    background: '#667eea',
    color: 'white',
    textDecoration: 'none',
    borderRadius: '6px',
    fontSize: '14px',
    fontWeight: '500',
  },
  code: {
    display: 'block',
    padding: '12px',
    background: '#f7fafc',
    borderRadius: '6px',
    fontSize: '12px',
    fontFamily: 'monospace',
    color: '#4a5568',
    overflow: 'auto',
  },
};





