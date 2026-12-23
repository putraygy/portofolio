import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  Check,
  Copy,
  Github,
  Heart,
  ImagePlus,
  Instagram,
  Mail,
  Music2,
  X,
} from 'lucide-react';
import { profile } from '../data/profile';
import { useLanguage } from '../hooks/useLanguage';
import { triggerHaptic } from '../utils/haptics';
import { formatRelativeTime } from '../utils/i18n';
import {
  addComment,
  getComments,
  isSupabaseConfigured,
  submitContactMessage,
  toggleCommentLike,
  type GuestbookComment,
} from '../services/storageService';
import { useSoundFx } from '../hooks/useSoundFx';

const INITIAL_VISIBLE_COMMENTS = 4;

export function ContactSection() {
  const { lang, copy } = useLanguage();
  const { playClick, playSuccess, playHover } = useSoundFx();

  // Contact Form state
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMsg, setContactMsg] = useState('');
  const [contactWebsite, setContactWebsite] = useState('');
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactFeedback, setContactFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Guestbook state
  const [comments, setComments] = useState<GuestbookComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(true);
  const [commentsError, setCommentsError] = useState<string | null>(null);
  const [likingIds, setLikingIds] = useState<Set<string>>(() => new Set());
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COMMENTS);
  const [commentAuthor, setCommentAuthor] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentWebsite, setCommentWebsite] = useState('');
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [commentFeedback, setCommentFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [emailCopied, setEmailCopied] = useState(false);
  const copyTimerRef = useRef<number>(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadComments = async () => {
    setCommentsLoading(true);
    setCommentsError(null);
    try {
      const data = await getComments();
      setComments(data);
    } catch (err) {
      setCommentsError(err instanceof Error ? err.message : copy.contact.loadCommentsError);
    } finally {
      setCommentsLoading(false);
    }
  };

  useEffect(() => {
    ScrollTrigger.refresh();
    void loadComments();
  }, []);

  useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    };
  }, [avatarPreview]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyEmail = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(profile.email);
      } else {
        const ta = document.createElement('textarea');
        ta.value = profile.email;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setEmailCopied(true);
      playSuccess();
      triggerHaptic(10);
      if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setEmailCopied(false), 2200);
    } catch {
      // Clipboard blocked; mailto link remains available beside button
    }
  };

  const handleContactSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setContactFeedback(null);
    setContactSubmitting(true);
    try {
      await submitContactMessage({
        name: contactName,
        email: contactEmail,
        message: contactMsg,
        website: contactWebsite,
      });
      playSuccess();
      setContactName('');
      setContactEmail('');
      setContactMsg('');
      setContactWebsite('');
      setContactFeedback({
        type: 'success',
        text: isSupabaseConfigured()
          ? copy.contact.sentSupabase
          : copy.contact.sentLocal,
      });
    } catch (err) {
      setContactFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : copy.contact.sendError,
      });
    } finally {
      setContactSubmitting(false);
    }
  };

  const handleAvatarChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setCommentFeedback({ type: 'error', text: copy.contact.avatarTooLarge });
      return;
    }
    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
    setCommentFeedback(null);
  };

  const clearAvatar = () => {
    if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    setAvatarFile(null);
    setAvatarPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleCommentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setCommentFeedback(null);
    setCommentSubmitting(true);
    try {
      await addComment({
        author: commentAuthor,
        message: commentText,
        avatarFile,
        website: commentWebsite,
      });
      const updated = await getComments();
      setComments(updated);
      setCommentsError(null);
      setCommentAuthor('');
      setCommentText('');
      setCommentWebsite('');
      clearAvatar();
      playSuccess();
      setCommentFeedback({
        type: 'success',
        text: copy.contact.commentAdded,
      });
    } catch (err) {
      setCommentFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : copy.contact.commentError,
      });
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleLike = async (id: string) => {
    if (likingIds.has(id)) return;
    playClick();
    setCommentFeedback(null);
    setLikingIds((prev) => new Set(prev).add(id));
    try {
      const updated = await toggleCommentLike(id);
      setComments(updated);
    } catch (err) {
      setCommentFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : copy.contact.likeError,
      });
    } finally {
      setLikingIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const visibleComments = comments.slice(0, visibleCount);
  const hasMore = visibleCount < comments.length;

  const renderSocialIcon = (id: 'github' | 'instagram' | 'tiktok') => {
    if (id === 'instagram') return <Instagram size={18} />;
    if (id === 'tiktok') return <Music2 size={18} />;
    return <Github size={18} />;
  };

  return (
    <section id="Contact" className="contact-root-section">
      <div className="section-inner">
        <div className="contact-section-header">
          <h2 className="section-display-title">{copy.contact.heading}</h2>
        </div>

        <div className="contact-main-grid">
          {/* Left Panel: Contact Form + Social Cards */}
          <div className="contact-panel">
            <div className="contact-panel-header">
              <h3 className="contact-panel-title">{copy.contact.formTitle}</h3>
            </div>

            <form className="form-stack" onSubmit={handleContactSubmit}>
              <input
                type="text"
                name="website"
                className="form-honeypot"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                value={contactWebsite}
                onChange={(e) => setContactWebsite(e.target.value)}
              />
              <div className="form-field">
                <label htmlFor="contact-name" className="form-label">
                  {copy.contact.nameLabel}
                </label>
                <input
                  id="contact-name"
                  type="text"
                  className="form-input"
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="contact-email" className="form-label">
                  {copy.contact.emailLabel}
                </label>
                <input
                  id="contact-email"
                  type="email"
                  className="form-input"
                  placeholder={copy.contact.emailPlaceholder}
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="contact-message" className="form-label">
                  {copy.contact.messageLabel}
                </label>
                <textarea
                  id="contact-message"
                  className="form-textarea"
                  value={contactMsg}
                  onChange={(e) => setContactMsg(e.target.value)}
                  required
                />
              </div>

              {contactFeedback && (
                <div
                  className={`form-feedback form-feedback--${contactFeedback.type}`}
                  role={contactFeedback.type === 'error' ? 'alert' : 'status'}
                >
                  <span>{contactFeedback.text}</span>
                </div>
              )}

              <button
                type="submit"
                className="btn-primary"
                disabled={contactSubmitting}
                onMouseEnter={playHover}
              >
                {contactSubmitting ? copy.contact.sendingBtn : copy.contact.sendBtn}
              </button>
            </form>

            <div className="contact-socials-divider">
              <div className="contact-email-row">
                <a href={`mailto:${profile.email}`} className="contact-email-link" onMouseEnter={playHover}>
                  <Mail size={18} />
                  <span>{profile.email}</span>
                </a>
                <button
                  type="button"
                  className={`contact-copy-btn${emailCopied ? ' is-copied' : ''}`}
                  aria-label={copy.contact.copyEmailAria}
                  onMouseEnter={playHover}
                  onClick={() => void handleCopyEmail()}
                >
                  {emailCopied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
                  <span>{emailCopied ? copy.contact.copiedLabel : copy.contact.copyLabel}</span>
                </button>
              </div>
              <div className="contact-social-cards">
                {profile.socials.map((s) => {
                  const isPlaceholder = s.url === '#';
                  return (
                    <a
                      key={s.id}
                      href={s.url}
                      target={isPlaceholder ? undefined : '_blank'}
                      rel={isPlaceholder ? undefined : 'noreferrer'}
                      aria-disabled={isPlaceholder ? true : undefined}
                      className={`contact-social-card${isPlaceholder ? ' is-placeholder' : ''}`}
                      onMouseEnter={playHover}
                      onClick={isPlaceholder ? (e) => e.preventDefault() : undefined}
                    >
                      <span className="contact-social-name">
                        {renderSocialIcon(s.id)}
                        {s.name}
                      </span>
                      <span className="contact-social-handle">{s.handle}</span>
                    </a>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Panel: Guestbook / Comments */}
          <div className="contact-panel">
            <div className="contact-panel-header">
              <h3 className="contact-panel-title">{copy.contact.guestbookTitle}</h3>
              <span className="contact-count-pill">{comments.length}</span>
            </div>

            <form className="form-stack" onSubmit={handleCommentSubmit}>
              <input
                type="text"
                name="website"
                className="form-honeypot"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                value={commentWebsite}
                onChange={(e) => setCommentWebsite(e.target.value)}
              />
              <div className="form-field">
                <label htmlFor="comment-author" className="form-label">
                  {copy.contact.nameLabel}
                </label>
                <input
                  id="comment-author"
                  type="text"
                  className="form-input"
                  value={commentAuthor}
                  onChange={(e) => setCommentAuthor(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="comment-text" className="form-label">
                  {copy.contact.commentLabel}
                </label>
                <textarea
                  id="comment-text"
                  className="form-textarea form-textarea--compact"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  required
                />
              </div>

              <div className="avatar-upload-row">
                <label className="avatar-upload-btn">
                  <ImagePlus size={17} />
                  <span>{copy.contact.avatarLabel}</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    hidden
                  />
                </label>

                {avatarPreview && (
                  <span className="avatar-preview-chip">
                    <img src={avatarPreview} alt="Avatar" />
                    <span>{copy.contact.avatarReady}</span>
                    <button
                      type="button"
                      onClick={clearAvatar}
                      aria-label={copy.contact.removeAvatarAria}
                    >
                      <X size={14} />
                    </button>
                  </span>
                )}
              </div>

              {commentFeedback && (
                <div
                  className={`form-feedback form-feedback--${commentFeedback.type}`}
                  role={commentFeedback.type === 'error' ? 'alert' : 'status'}
                >
                  <span>{commentFeedback.text}</span>
                </div>
              )}

              <button
                type="submit"
                className="btn-primary"
                disabled={commentSubmitting}
                onMouseEnter={playHover}
              >
                {commentSubmitting ? copy.contact.sendingBtn : copy.contact.sendCommentBtn}
              </button>
            </form>

            {commentsLoading ? (
              <p className="comments-empty">{copy.contact.loadingComments}</p>
            ) : commentsError ? (
              <div className="form-feedback form-feedback--error" role="alert">
                <span>{commentsError}</span>
                <button
                  type="button"
                  className="comments-retry-btn"
                  onClick={() => void loadComments()}
                >
                  {copy.contact.retryBtn}
                </button>
              </div>
            ) : comments.length === 0 ? (
              <p className="comments-empty">{copy.contact.emptyComments}</p>
            ) : (
              <div className="comments-list" data-lenis-prevent>
                {visibleComments.map((cmt) => {
                  const initials = cmt.author
                    .split(' ')
                    .slice(0, 2)
                    .map((p) => p[0]?.toUpperCase() ?? '')
                    .join('');

                  return (
                    <article
                      key={cmt.id}
                      className={`comment-item ${cmt.isAdmin ? 'is-admin' : ''}`}
                    >
                      <div className="comment-avatar">
                        {cmt.avatarUrl ? (
                          <img src={cmt.avatarUrl} alt={cmt.author} />
                        ) : (
                          initials || 'U'
                        )}
                      </div>
                      <div className="comment-content">
                        <div className="comment-head">
                          <span className="comment-author-wrap">
                            <span className="comment-author">{cmt.author}</span>
                            {cmt.isAdmin && <span className="comment-admin-badge">Admin</span>}
                          </span>
                          <span className="comment-time">
                            {formatRelativeTime(cmt.createdAt, lang)}
                          </span>
                        </div>
                        <p className="comment-text">{cmt.message}</p>
                        <button
                          type="button"
                          className={`comment-like-btn ${cmt.likedByMe ? 'is-liked' : ''}`}
                          onClick={() => void handleLike(cmt.id)}
                          disabled={likingIds.has(cmt.id)}
                          aria-label={copy.contact.likeAria(cmt.author)}
                        >
                          <Heart
                            size={15}
                            fill={cmt.likedByMe ? 'currentColor' : 'none'}
                          />
                          <span>{cmt.likes}</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {hasMore && (
              <button
                type="button"
                className="comments-more-btn"
                onClick={() => {
                  playClick();
                  setVisibleCount((prev) => prev + 4);
                }}
              >
                {copy.contact.moreComments(comments.length - visibleCount)}
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
