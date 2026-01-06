'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function RegisterPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    siteName: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [siteData, setSiteData] = useState<any>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          password: formData.password,
          createSite: true,
          siteName: formData.siteName || `${formData.name}'s Site`,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Registration failed');
      }

      setSuccess(true);
      setSiteData(data.site);
      
      // Auto-login after registration
      if (data.operator) {
        // Store operator data for auto-login
        localStorage.setItem('operator', JSON.stringify(data.operator));
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  if (success && siteData) {
    return (
      <div style={styles.container}>
        <div style={{ ...styles.card, maxWidth: '600px' }}>
          <h1 style={styles.title}>Account Created!</h1>
          <p style={styles.subtitle}>Save your credentials</p>

          <div style={styles.credentialsBox}>
            <div style={styles.credentialItem}>
              <label style={styles.credentialLabel}>Widget Key:</label>
              <div style={styles.credentialValue}>
                <code style={styles.code}>{siteData.widgetKey}</code>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(siteData.widgetKey);
                    alert('Copied!');
                  }}
                  style={styles.copyBtn}
                >
                  Copy
                </button>
              </div>
            </div>

            {siteData.apiKey && (
              <div style={styles.credentialItem}>
                <label style={styles.credentialLabel}>API Key:</label>
                <div style={styles.credentialValue}>
                  <code style={styles.code}>{siteData.apiKey}</code>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(siteData.apiKey);
                      alert('Copied!');
                    }}
                    style={styles.copyBtn}
                  >
                    Copy
                  </button>
                </div>
                <p style={styles.warning}>
                  ⚠️ Save this API key now! It cannot be retrieved later.
                </p>
              </div>
            )}
          </div>

          <button
            onClick={() => router.push('/login')}
            style={styles.continueButton}
          >
            Continue to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.title}>ChatLive</h1>
        <p style={styles.subtitle}>Create your account</p>

        {error && (
          <div style={styles.error}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.field}>
            <label style={styles.label}>Full Name</label>
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              required
              style={styles.input}
              placeholder="John Doe"
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Email</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              required
              style={styles.input}
              placeholder="you@example.com"
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Site Name</label>
            <input
              type="text"
              name="siteName"
              value={formData.siteName}
              onChange={handleChange}
              style={styles.input}
              placeholder="My Website (optional)"
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Password</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              required
              style={styles.input}
              placeholder="••••••••"
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Confirm Password</label>
            <input
              type="password"
              name="confirmPassword"
              value={formData.confirmPassword}
              onChange={handleChange}
              required
              style={styles.input}
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{ ...styles.button, ...(loading ? styles.buttonDisabled : {}) }}
          >
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p style={styles.footer}>
          Already have an account?{' '}
          <Link href="/login" style={styles.link}>
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}

const styles = {
  container: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    padding: '20px',
  },
  card: {
    background: 'white',
    borderRadius: '12px',
    padding: '40px',
    width: '100%',
    maxWidth: '400px',
    boxShadow: '0 10px 40px rgba(0,0,0,0.1)',
  },
  title: {
    fontSize: '32px',
    fontWeight: 'bold',
    marginBottom: '8px',
    textAlign: 'center' as const,
    color: '#1a202c',
  },
  subtitle: {
    fontSize: '16px',
    color: '#718096',
    textAlign: 'center' as const,
    marginBottom: '32px',
  },
  form: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '20px',
  },
  field: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '8px',
  },
  label: {
    fontSize: '14px',
    fontWeight: '600',
    color: '#4a5568',
  },
  input: {
    padding: '12px',
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    fontSize: '16px',
    transition: 'border-color 0.2s',
  },
  button: {
    padding: '12px',
    background: '#667eea',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '16px',
    fontWeight: '600',
    cursor: 'pointer',
    transition: 'background 0.2s',
  },
  buttonDisabled: {
    background: '#cbd5e0',
    cursor: 'not-allowed',
  },
  error: {
    padding: '12px',
    background: '#fed7d7',
    color: '#c53030',
    borderRadius: '8px',
    fontSize: '14px',
    marginBottom: '20px',
  },
  footer: {
    marginTop: '24px',
    textAlign: 'center' as const,
    color: '#718096',
    fontSize: '14px',
  },
  link: {
    color: '#667eea',
    textDecoration: 'none',
    fontWeight: '600',
  },
  credentialsBox: {
    background: '#f7fafc',
    padding: '24px',
    borderRadius: '8px',
    marginBottom: '24px',
  },
  credentialItem: {
    marginBottom: '20px',
  },
  credentialLabel: {
    display: 'block',
    fontSize: '12px',
    fontWeight: '600',
    color: '#718096',
    textTransform: 'uppercase' as const,
    marginBottom: '8px',
  },
  credentialValue: {
    display: 'flex',
    gap: '8px',
    alignItems: 'center',
  },
  code: {
    flex: 1,
    padding: '12px',
    background: 'white',
    borderRadius: '6px',
    fontSize: '14px',
    fontFamily: 'monospace',
    color: '#4a5568',
    wordBreak: 'break-all' as const,
  },
  copyBtn: {
    padding: '12px 16px',
    background: '#667eea',
    color: 'white',
    border: 'none',
    borderRadius: '6px',
    fontSize: '14px',
    cursor: 'pointer',
    fontWeight: '500',
  },
  warning: {
    marginTop: '8px',
    fontSize: '12px',
    color: '#c53030',
    fontWeight: '500',
  },
  continueButton: {
    width: '100%',
    padding: '12px',
    background: '#667eea',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '16px',
    fontWeight: '600',
    cursor: 'pointer',
  },
};

