import { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import Loader from '../components/Loader';
import {
  FiUser,
  FiPhone,
  FiMail,
  FiLock,
  FiShield,
  FiCopy,
  FiEye,
  FiEyeOff,
  FiUpload,
  FiAward,
  FiCalendar,
  FiClock,
  FiCheckCircle,
  FiKey,
} from 'react-icons/fi';
import './MyProfile.css';

const AVATAR_PRESETS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?w=150&auto=format&fit=crop&q=80',
];

const MyProfile = () => {
  const { user, updateUserState } = useAuth();
  const [searchParams] = useSearchParams();
  const activeTabFromUrl = searchParams.get('tab') || 'info';

  const [activeTab, setActiveTab] = useState(activeTabFromUrl);
  const [loading, setLoading] = useState(true);
  const [profileData, setProfileData] = useState(null);

  // Profile Form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [avatar, setAvatar] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password Form
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  // 2FA Form
  const [twoFactorSetup, setTwoFactorSetup] = useState(null);
  const [totpCode, setTotpCode] = useState('');
  const [disabling2FA, setDisabling2FA] = useState(false);
  const [disablePassword, setDisablePassword] = useState('');
  const [backupCodes, setBackupCodes] = useState([]);

  const fileInputRef = useRef(null);

  const loadProfile = async () => {
    try {
      const { data } = await api.get('/auth/profile');
      setProfileData(data);
      setName(data.name || '');
      setEmail(data.email || '');
      setPhone(data.phone || '');
      setAvatar(data.avatar || '');
      updateUserState(data);
    } catch (err) {
      console.error('Failed to load profile:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        return toast.warning('Image size should be less than 5MB');
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setAvatar(reader.result);
        toast.info('Photo loaded! Click "Save Profile Details" to apply.');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return toast.warning('Name is required');
    setSavingProfile(true);
    try {
      const { data } = await api.put('/auth/profile', { name, phone, avatar });
      updateUserState(data);
      setProfileData((prev) => ({ ...prev, ...data }));
      toast.success('Profile updated successfully!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) return toast.warning('Please enter current and new password');
    if (newPassword.length < 6) return toast.warning('New password must be at least 6 characters');
    if (newPassword !== confirmPassword) return toast.error('New passwords do not match');

    setSavingPassword(true);
    try {
      await api.put('/auth/change-password', { currentPassword, newPassword });
      toast.success('Password changed successfully');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleStart2FASetup = async () => {
    try {
      const { data } = await api.post('/auth/2fa/enable');
      setTwoFactorSetup(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to initialize 2FA setup');
    }
  };

  const handleVerify2FA = async (e) => {
    e.preventDefault();
    if (!totpCode.trim()) return toast.warning('Enter the 6-digit code');
    try {
      const { data } = await api.post('/auth/2fa/verify', { code: totpCode.trim(), token: totpCode.trim() });
      toast.success(data.message || 'Two-Factor Authentication enabled!');
      if (data.backupCodes && data.backupCodes.length) {
        setBackupCodes(data.backupCodes);
      }
      setTwoFactorSetup(null);
      setTotpCode('');
      await loadProfile();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid code');
    }
  };

  const handleCopyBackupCodes = () => {
    if (!backupCodes.length) return;
    navigator.clipboard.writeText(backupCodes.join('\n'));
    toast.success('Backup codes copied to clipboard! Save them in a safe place.');
  };

  const handleDisable2FA = async (e) => {
    e.preventDefault();
    if (!disablePassword) return toast.warning('Password is required');
    try {
      await api.post('/auth/2fa/disable', { password: disablePassword });
      toast.success('Two-Factor Authentication disabled');
      setDisabling2FA(false);
      setDisablePassword('');
      await loadProfile();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to disable 2FA');
    }
  };

  if (loading) return <Loader />;

  const userInitials = profileData?.name ? profileData.name.charAt(0).toUpperCase() : 'U';
  const role = profileData?.role || 'employee';

  return (
    <div className="profile-page">
      {/* ── Top Hero Card ── */}
      <div className="card profile-hero-card">
        <div className="profile-hero-content">
          <div className="profile-hero-avatar">
            {profileData?.avatar ? (
              <img src={profileData.avatar} alt={profileData.name} />
            ) : (
              <div className="profile-hero-fallback">{userInitials}</div>
            )}
            <span className="profile-role-badge-overlay">{role}</span>
          </div>

          <div className="profile-hero-info">
            <div className="profile-name-row">
              <h2>{profileData?.name}</h2>
              <span className={`role-badge ${role}`}>{role.toUpperCase()}</span>
            </div>
            <p className="profile-hero-dept">
              {profileData?.department?.name ? `${profileData.department.name} Department` : 'General Support'} · {profileData?.email}
            </p>

            <div className="profile-stat-chips-row">
              <div className="profile-chip">
                <FiAward size={14} color="#eab308" />
                <span><strong>{profileData?.performanceScore ?? 0}</strong> Points</span>
              </div>
              <div className="profile-chip">
                <FiCheckCircle size={14} color="#10b981" />
                <span><strong>{profileData?.totalResolved ?? 0}</strong> Resolved</span>
              </div>
              <div className="profile-chip">
                <FiCalendar size={14} color="#3b82f6" />
                <span>Member since {new Date(profileData?.createdAt || Date.now()).toLocaleDateString([], { month: 'short', year: 'numeric' })}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Navigation Tabs ── */}
      <div className="profile-tabs">
        <button
          className={`profile-tab-btn ${activeTab === 'info' ? 'active' : ''}`}
          onClick={() => setActiveTab('info')}
        >
          <FiUser size={16} /> Personal Info
        </button>
        <button
          className={`profile-tab-btn ${activeTab === 'password' ? 'active' : ''}`}
          onClick={() => setActiveTab('password')}
        >
          <FiLock size={16} /> Security & Password
        </button>
        <button
          className={`profile-tab-btn ${activeTab === '2fa' ? 'active' : ''}`}
          onClick={() => setActiveTab('2fa')}
        >
          <FiShield size={16} /> Two-Factor (2FA) & Sessions
        </button>
      </div>

      {/* ── Tab 1: Personal Info ── */}
      {activeTab === 'info' && (
        <div className="card profile-card">
          <form onSubmit={handleProfileSubmit}>
            <div className="profile-avatar-section">
              <div className="profile-avatar-preview">
                {avatar ? (
                  <img src={avatar} alt={name} />
                ) : (
                  <div className="profile-avatar-fallback">{userInitials}</div>
                )}
              </div>
              <div className="profile-avatar-controls">
                <h4>Profile Avatar</h4>
                <p style={{ fontSize: 13, color: 'var(--color-text-muted)', marginBottom: 10 }}>
                  Upload a photo from your computer or select an avatar preset below
                </p>

                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />

                <div className="avatar-actions-row">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => fileInputRef.current?.click()}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <FiUpload size={14} /> Upload Custom Photo
                  </button>
                  <button
                    type="button"
                    className="avatar-reset-btn"
                    onClick={() => setAvatar('')}
                    title="Use Initials Avatar"
                  >
                    Reset to Initials
                  </button>
                </div>

                <div className="avatar-presets" style={{ marginTop: 14 }}>
                  {AVATAR_PRESETS.map((preset, index) => (
                    <img
                      key={index}
                      src={preset}
                      alt={`Avatar ${index + 1}`}
                      className={`avatar-preset-chip ${avatar === preset ? 'selected' : ''}`}
                      onClick={() => setAvatar(preset)}
                      title={`Select Avatar ${index + 1}`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="profile-form-grid">
              <div className="field">
                <label><FiUser size={14} /> Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="John Doe"
                  required
                />
              </div>

              <div className="field">
                <label><FiMail size={14} /> Email Address <span style={{ fontSize: 11, color: 'var(--color-text-muted)', fontWeight: 400 }}>(Locked)</span></label>
                <input
                  type="email"
                  value={email}
                  disabled
                  style={{ opacity: 0.7, cursor: 'not-allowed' }}
                  title="Email address cannot be changed. Contact administrator for email updates."
                />
              </div>

              <div className="field">
                <label><FiPhone size={14} /> Mobile Phone Number</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                />
              </div>

              <div className="field">
                <label><FiShield size={14} /> Role & Assigned Department</label>
                <input
                  type="text"
                  value={`${role.toUpperCase()} • ${profileData?.department?.name || 'General Support'}`}
                  disabled
                  style={{ opacity: 0.7 }}
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={savingProfile} style={{ marginTop: 20 }}>
              {savingProfile ? 'Saving Changes...' : 'Save Profile Details'}
            </button>
          </form>
        </div>
      )}

      {/* ── Tab 2: Password ── */}
      {activeTab === 'password' && (
        <div className="card profile-card" style={{ maxWidth: 540 }}>
          <form onSubmit={handlePasswordSubmit}>
            <h3>Change Password</h3>
            <p style={{ color: 'var(--color-text-muted)', fontSize: 13, marginBottom: 20 }}>
              Ensure your account is protected with a secure, 6+ character password.
            </p>

            <div className="field">
              <label>Current Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showCurrent ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                  required
                  style={{ paddingRight: 40, width: '100%' }}
                />
                <button
                  type="button"
                  onClick={() => setShowCurrent(!showCurrent)}
                  style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer' }}
                >
                  {showCurrent ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                </button>
              </div>
            </div>

            <div className="field">
              <label>New Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showNew ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  required
                  style={{ paddingRight: 40, width: '100%' }}
                />
                <button
                  type="button"
                  onClick={() => setShowNew(!showNew)}
                  style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--color-text-muted)', cursor: 'pointer' }}
                >
                  {showNew ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                </button>
              </div>
            </div>

            <div className="field">
              <label>Confirm New Password</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" disabled={savingPassword} style={{ marginTop: 14 }}>
              {savingPassword ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        </div>
      )}

      {/* ── Tab 3: 2FA & Session Security ── */}
      {activeTab === '2fa' && (
        <div className="card profile-card">
          <div className="security-section">
            <div className="security-header-row">
              <div className="security-icon-box">
                <FiShield size={22} color="#8b5cf6" />
              </div>
              <div>
                <h3>Two-Factor Authentication (2FA)</h3>
                <p style={{ color: 'var(--color-text-muted)', fontSize: 13, margin: '2px 0 0' }}>
                  Protect your SupportX account with time-based one-time authentication codes.
                </p>
              </div>
              <span className={`status-pill ${profileData?.twoFactorEnabled ? 'enabled' : 'disabled'}`}>
                {profileData?.twoFactorEnabled ? '2FA Active' : '2FA Inactive'}
              </span>
            </div>

            <div className="security-status-content" style={{ marginTop: 20 }}>
              {profileData?.twoFactorEnabled ? (
                <div className="twofa-active-box">
                  <div className="twofa-active-msg">
                    <FiCheckCircle size={18} color="#10b981" />
                    <span>Two-Factor Authentication is currently enabled on your account.</span>
                  </div>

                  {!disabling2FA ? (
                    <button className="btn btn-danger btn-sm" onClick={() => setDisabling2FA(true)}>
                      Disable 2FA
                    </button>
                  ) : (
                    <form onSubmit={handleDisable2FA} className="disable-2fa-form">
                      <div className="field" style={{ marginBottom: 8 }}>
                        <label>Confirm Password to Disable</label>
                        <input
                          type="password"
                          value={disablePassword}
                          onChange={(e) => setDisablePassword(e.target.value)}
                          placeholder="Your account password"
                          required
                        />
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button type="submit" className="btn btn-danger btn-sm">Confirm Disable</button>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDisabling2FA(false)}>Cancel</button>
                      </div>
                    </form>
                  )}

                  {backupCodes.length > 0 && (
                    <div className="backup-codes-box" style={{ background: 'var(--color-bg)', border: '1px solid var(--color-primary)', borderRadius: '8px', padding: '16px', marginTop: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <h4 style={{ margin: 0, color: 'var(--color-primary)' }}>Emergency Backup Codes</h4>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyBackupCodes} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <FiCopy size={13} /> Copy All
                        </button>
                      </div>
                      <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginBottom: '10px' }}>
                        Save these one-time recovery codes in a secure location. You can use them to sign in if you lose access to your authenticator device.
                      </p>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '12px' }}>
                        {backupCodes.map((code, idx) => (
                          <code key={idx} style={{ background: 'var(--color-surface)', padding: '6px 8px', borderRadius: '4px', textAlign: 'center', fontSize: '13px', fontWeight: 'bold' }}>
                            {code}
                          </code>
                        ))}
                      </div>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => setBackupCodes([])}>
                        I have saved my backup codes
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="twofa-setup-box">
                  {backupCodes.length > 0 && (
                    <div className="backup-codes-box" style={{ background: 'var(--color-bg)', border: '1px solid var(--color-primary)', borderRadius: '8px', padding: '16px', marginBottom: '16px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <h4 style={{ margin: 0, color: 'var(--color-primary)' }}>Emergency Backup Codes</h4>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopyBackupCodes} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <FiCopy size={13} /> Copy All
                        </button>
                      </div>
                      <p style={{ fontSize: '12px', color: 'var(--color-text-muted)', marginBottom: '10px' }}>
                        Save these one-time recovery codes in a secure location. You can use them to sign in if you lose access to your authenticator device.
                      </p>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '12px' }}>
                        {backupCodes.map((code, idx) => (
                          <code key={idx} style={{ background: 'var(--color-surface)', padding: '6px 8px', borderRadius: '4px', textAlign: 'center', fontSize: '13px', fontWeight: 'bold' }}>
                            {code}
                          </code>
                        ))}
                      </div>
                      <button type="button" className="btn btn-primary btn-sm" onClick={() => setBackupCodes([])}>
                        I have saved my backup codes
                      </button>
                    </div>
                  )}
                  {!twoFactorSetup ? (
                    <div>
                      <p style={{ fontSize: 13, color: 'var(--color-text-muted)', marginBottom: 14 }}>
                        Use Google Authenticator, Authy, or Microsoft Authenticator to generate 6-digit verification codes.
                      </p>
                      <button className="btn btn-primary" onClick={handleStart2FASetup}>
                        <FiKey size={15} /> Setup Two-Factor Authentication
                      </button>
                    </div>
                  ) : (
                    <div className="twofa-qr-flow">
                      <h4>Scan QR Code in Authenticator App</h4>
                      {twoFactorSetup.qrCode && (
                        <div className="qr-container">
                          <img src={twoFactorSetup.qrCode} alt="2FA QR Code" />
                        </div>
                      )}
                      <p className="secret-text">Secret Key: <code>{twoFactorSetup.secret}</code></p>

                      <form onSubmit={handleVerify2FA} className="verify-2fa-form">
                        <div className="field">
                          <label>Enter 6-digit Code from Authenticator</label>
                          <input
                            type="text"
                            maxLength={6}
                            value={totpCode}
                            onChange={(e) => setTotpCode(e.target.value)}
                            placeholder="123456"
                            autoFocus
                            required
                          />
                        </div>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button type="submit" className="btn btn-primary">Verify & Activate</button>
                          <button type="button" className="btn btn-secondary" onClick={() => setTwoFactorSetup(null)}>Cancel</button>
                        </div>
                      </form>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Session Info */}
            <div className="session-info-section" style={{ marginTop: 30, paddingTop: 20, borderTop: '1px solid var(--color-border)' }}>
              <h4><FiClock size={16} /> Active Session & Telemetry</h4>
              <div className="session-grid">
                <div className="session-item">
                  <span className="session-label">Last Login</span>
                  <span className="session-value">
                    {profileData?.lastLogin ? new Date(profileData.lastLogin).toLocaleString() : 'Current Session'}
                  </span>
                </div>
                <div className="session-item">
                  <span className="session-label">IP Address</span>
                  <span className="session-value">{profileData?.lastLoginIP || '127.0.0.1 (Local)'}</span>
                </div>
                <div className="session-item">
                  <span className="session-label">Security Protocol</span>
                  <span className="session-value">JWT HMAC-SHA256</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyProfile;
