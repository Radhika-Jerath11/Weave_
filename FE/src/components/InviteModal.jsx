import { useState } from 'react';

// Content of the invite modal
function InviteModalContent({ onClose, onInvite, onCopyLink }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

   // Handle invitation form submission
  async function handleSubmit(e) {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail) return;

    setSubmitting(true);
    setError('');
    try {
      const res = await onInvite(cleanEmail);
      setResult({
        email: cleanEmail,
        link: res.link || res.devLink || '',
        emailSent: !!res.emailSent,
      });
    } catch (err) {
      setError(err.message || 'Failed to send invitation');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopy() {
    if (!result?.link) return;
    await onCopyLink(result.link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="modal">
      <div className="modal-header">
        <h2 className="modal-title">
          {result ? 'Invitation Details' : 'Invite Team Member'}
        </h2>
        <button
          type="button"
          className="modal-close"
          onClick={onClose}
          aria-label="Close invite modal"
        >
          &times;
        </button>
      </div>

      {!result ? (
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <p
              style={{
                fontSize: '0.875rem',
                color: 'var(--t-ink-soft)',
                marginBottom: 16,
              }}
            >
              Invite a user to collaborate on this board. They can accept via
              email or by using the direct invite link.
            </p>
            {error && (
              <div
                className="form-error"
                style={{ color: '#a04030', fontSize: 13, marginBottom: 10 }}
              >
                {error}
              </div>
            )}
            <div className="form-group">
              <label htmlFor="inviteEmail" className="form-label">
                User Email Address
              </label>
              <input
                type="email"
                id="inviteEmail"
                className="form-control"
                placeholder="colleague@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? 'Sending invite...' : 'Invite Member'}
            </button>
          </div>
        </form>
      ) : (
        <div style={{ padding: 20 }}>
          <div
            style={{
              background: '#EBF1DF',
              border: '1px solid #C4D3AC',
              borderRadius: 10,
              padding: '12px 14px',
              marginBottom: 16,
            }}
          >
            <div
              style={{
                fontWeight: 600,
                color: '#33402A',
                fontSize: 14,
                marginBottom: 4,
              }}
            >
              {result.emailSent
                ? 'Invitation Sent & Link Ready!'
                : 'Invitation Link Created!'}
            </div>
            <p
              style={{
                margin: 0,
                fontSize: 12.5,
                color: '#5B5847',
                lineHeight: 1.4,
              }}
            >
              {result.emailSent ? (
                <>
                  We sent an invitation email to <b>{result.email}</b>.
                  <br />
                  <small style={{ color: '#7A6E55' }}>
                    (Note: Automated emails can land in Gmail's Spam or
                    Promotions folder).
                  </small>
                  <br />
                  You can also copy the link below and send it directly:
                </>
              ) : (
                <>
                  Email could not be delivered, but your direct invite link is
                  ready! Share the link below with <b>{result.email}</b>:
                </>
              )}
            </p>
          </div>

          <div style={{ marginBottom: 18 }}>
            <label
              className="form-label"
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: 'var(--t-ink-soft)',
                display: 'block',
                marginBottom: 6,
              }}
            >
              Direct Invitation Link:
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                className="form-control"
                readOnly
                value={result.link}
                style={{
                  fontSize: 12,
                  background: '#FAF7EE',
                  border: '1px solid var(--t-line)',
                  flex: 1,
                  padding: '8px 10px',
                  borderRadius: 8,
                }}
              />
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleCopy}
                style={{
                  whiteSpace: 'nowrap',
                  padding: '8px 16px',
                  fontSize: 13,
                }}
              >
                {copied ? 'Copied!' : 'Copy Link'}
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function InviteModal({ isOpen, onClose, onInvite, onCopyLink }) {
  return (
    <div
      className={`modal-backdrop${isOpen ? ' active' : ''}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {isOpen && (
        <InviteModalContent
          onClose={onClose}
          onInvite={onInvite}
          onCopyLink={onCopyLink}
        />
      )}
    </div>
  );
}
