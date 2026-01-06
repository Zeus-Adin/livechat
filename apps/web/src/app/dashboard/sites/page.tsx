'use client';

import { useEffect, useState } from 'react';
import { getAuthHeaders } from '@/lib/auth-client';

interface Site {
  id: string;
  name: string;
  widgetKey: string;
  allowedDomains: string[];
  settings: any;
  createdAt: string;
}

export default function SitesPage() {
  const [sites, setSites] = useState<Site[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    allowedDomains: '',
  });

  useEffect(() => {
    fetchSites();
  }, []);

  const fetchSites = async () => {
    try {
      const response = await fetch('/api/sites', {
        headers: getAuthHeaders(),
      });
      const data = await response.json();
      setSites(data.sites || []);
    } catch (error) {
      console.error('Failed to fetch sites:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSite = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const domains = formData.allowedDomains
        .split(',')
        .map((d) => d.trim())
        .filter((d) => d.length > 0);

      const response = await fetch('/api/sites', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          name: formData.name,
          allowedDomains: domains,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Failed to create site');
      }

      setShowCreateForm(false);
      setFormData({ name: '', allowedDomains: '' });
      fetchSites();
    } catch (error: any) {
      alert(error.message);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    alert('Copied to clipboard!');
  };

  if (loading) {
    return <div style={{ padding: '40px', textAlign: 'center' }}>Loading...</div>;
  }

  return (
    <div>
      <div style={styles.header}>
        <h1 style={styles.title}>Sites</h1>
        <button
          onClick={() => setShowCreateForm(!showCreateForm)}
          style={styles.createButton}
        >
          {showCreateForm ? 'Cancel' : '+ Create Site'}
        </button>
      </div>

      {showCreateForm && (
        <form onSubmit={handleCreateSite} style={styles.form}>
          <div style={styles.formField}>
            <label style={styles.label}>Site Name</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              required
              style={styles.input}
              placeholder="My Website"
            />
          </div>
          <div style={styles.formField}>
            <label style={styles.label}>Allowed Domains (comma-separated)</label>
            <input
              type="text"
              value={formData.allowedDomains}
              onChange={(e) => setFormData({ ...formData, allowedDomains: e.target.value })}
              style={styles.input}
              placeholder="example.com, www.example.com"
            />
            <small style={styles.helpText}>
              Leave empty to allow all domains
            </small>
          </div>
          <button type="submit" style={styles.submitButton}>
            Create Site
          </button>
        </form>
      )}

      {sites.length === 0 ? (
        <div style={styles.emptyState}>
          <p>No sites yet. Create your first site to get started!</p>
        </div>
      ) : (
        <div style={styles.sitesGrid}>
          {sites.map((site) => (
            <div key={site.id} style={styles.siteCard}>
              <h3 style={styles.siteName}>{site.name}</h3>
              
              <div style={styles.siteInfo}>
                <div style={styles.infoRow}>
                  <span style={styles.infoLabel}>Widget Key:</span>
                  <div style={styles.keyContainer}>
                    <code style={styles.key}>{site.widgetKey}</code>
                    <button
                      onClick={() => copyToClipboard(site.widgetKey)}
                      style={styles.copyButton}
                    >
                      Copy
                    </button>
                  </div>
                </div>

                {site.allowedDomains.length > 0 && (
                  <div style={styles.infoRow}>
                    <span style={styles.infoLabel}>Allowed Domains:</span>
                    <span style={styles.infoValue}>
                      {site.allowedDomains.join(', ')}
                    </span>
                  </div>
                )}

                <div style={styles.infoRow}>
                  <span style={styles.infoLabel}>Created:</span>
                  <span style={styles.infoValue}>
                    {new Date(site.createdAt).toLocaleDateString()}
                  </span>
                </div>
              </div>

              <div style={styles.widgetCode}>
                <p style={styles.widgetCodeTitle}>Embed Code:</p>
                <code style={styles.codeBlock}>
                  {`<script 
  src="${typeof window !== 'undefined' ? window.location.origin : ''}/widget.js"
  data-widget-key="${site.widgetKey}">
</script>`}
                </code>
                <button
                  onClick={() => {
                    const code = `<script 
  src="${typeof window !== 'undefined' ? window.location.origin : ''}/widget.js"
  data-widget-key="${site.widgetKey}">
</script>`;
                    copyToClipboard(code);
                  }}
                  style={styles.copyCodeButton}
                >
                  Copy Embed Code
                </button>
              </div>

              <div style={styles.apiKeySection}>
                <p style={styles.apiKeyTitle}>API Key:</p>
                <p style={styles.apiKeyNote}>
                  API keys are hashed and cannot be retrieved. Use the API to regenerate if needed.
                </p>
                <button
                  onClick={async () => {
                    if (!confirm('Are you sure you want to regenerate the API key? The old key will stop working.')) {
                      return;
                    }
                    try {
                      const response = await fetch(`/api/sites/${site.id}/regenerate-key`, {
                        method: 'POST',
                        headers: getAuthHeaders(),
                      });
                      const data = await response.json();
                      if (response.ok) {
                        alert(`New API Key: ${data.apiKey}\n\n⚠️ Save this key now! It cannot be retrieved later.`);
                      } else {
                        alert(data.error || 'Failed to regenerate API key');
                      }
                    } catch (error) {
                      alert('Failed to regenerate API key');
                    }
                  }}
                  style={styles.regenerateButton}
                >
                  Regenerate API Key
                </button>
              </div>
            </div>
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
  createButton: {
    padding: '10px 20px',
    background: '#667eea',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  form: {
    background: 'white',
    padding: '24px',
    borderRadius: '12px',
    marginBottom: '32px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
  },
  formField: {
    marginBottom: '20px',
  },
  label: {
    display: 'block',
    fontSize: '14px',
    fontWeight: '600',
    marginBottom: '8px',
    color: '#4a5568',
  },
  input: {
    width: '100%',
    padding: '12px',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    fontSize: '14px',
  },
  helpText: {
    display: 'block',
    fontSize: '12px',
    color: '#718096',
    marginTop: '4px',
  },
  submitButton: {
    padding: '12px 24px',
    background: '#667eea',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '14px',
    fontWeight: '600',
    cursor: 'pointer',
  },
  emptyState: {
    background: 'white',
    padding: '48px',
    borderRadius: '12px',
    textAlign: 'center' as const,
    color: '#718096',
  },
  sitesGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(400px, 1fr))',
    gap: '24px',
  },
  siteCard: {
    background: 'white',
    padding: '24px',
    borderRadius: '12px',
    boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
  },
  siteName: {
    fontSize: '20px',
    fontWeight: 'bold',
    marginBottom: '20px',
    color: '#1a202c',
  },
  siteInfo: {
    marginBottom: '24px',
  },
  infoRow: {
    marginBottom: '12px',
  },
  infoLabel: {
    fontSize: '12px',
    fontWeight: '600',
    color: '#718096',
    textTransform: 'uppercase' as const,
    display: 'block',
    marginBottom: '4px',
  },
  infoValue: {
    fontSize: '14px',
    color: '#4a5568',
  },
  keyContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
  },
  key: {
    flex: 1,
    padding: '8px',
    background: '#f7fafc',
    borderRadius: '6px',
    fontSize: '12px',
    fontFamily: 'monospace',
    color: '#4a5568',
    wordBreak: 'break-all' as const,
  },
  copyButton: {
    padding: '6px 12px',
    background: '#edf2f7',
    border: 'none',
    borderRadius: '6px',
    fontSize: '12px',
    cursor: 'pointer',
    color: '#4a5568',
  },
  widgetCode: {
    marginTop: '24px',
    paddingTop: '24px',
    borderTop: '1px solid #e2e8f0',
  },
  widgetCodeTitle: {
    fontSize: '14px',
    fontWeight: '600',
    marginBottom: '12px',
    color: '#4a5568',
  },
  codeBlock: {
    display: 'block',
    padding: '12px',
    background: '#f7fafc',
    borderRadius: '6px',
    fontSize: '12px',
    fontFamily: 'monospace',
    color: '#4a5568',
    whiteSpace: 'pre-wrap' as const,
    marginBottom: '12px',
  },
  copyCodeButton: {
    width: '100%',
    padding: '8px',
    background: '#667eea',
    color: 'white',
    border: 'none',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: '500',
    cursor: 'pointer',
  },
  apiKeySection: {
    marginTop: '24px',
    paddingTop: '24px',
    borderTop: '1px solid #e2e8f0',
  },
  apiKeyTitle: {
    fontSize: '14px',
    fontWeight: '600',
    marginBottom: '8px',
    color: '#4a5568',
  },
  apiKeyNote: {
    fontSize: '12px',
    color: '#718096',
    marginBottom: '12px',
  },
  regenerateButton: {
    width: '100%',
    padding: '8px',
    background: '#fed7d7',
    color: '#c53030',
    border: 'none',
    borderRadius: '6px',
    fontSize: '12px',
    fontWeight: '500',
    cursor: 'pointer',
  },
};

