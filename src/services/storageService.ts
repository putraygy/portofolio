/* ==========================================================================
   Persistence Service (Dual-Mode: Supabase PostgreSQL/Storage + localStorage)
   ==========================================================================
   Aktif otomatis ke Supabase saat VITE_SUPABASE_URL & VITE_SUPABASE_PUBLISHABLE_KEY
   tersedia. Jika kosong, fallback aman ke localStorage browser lokal.
   ========================================================================== */

import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient';

export { isSupabaseConfigured };

export interface ContactPayload {
  name: string;
  email: string;
  message: string;
  website?: string;
}

export interface ContactMessage extends ContactPayload {
  id: string;
  createdAt: string;
}

export interface GuestbookComment {
  id: string;
  author: string;
  message: string;
  avatarUrl?: string;
  isAdmin?: boolean;
  isPinned?: boolean;
  likes: number;
  likedByMe?: boolean;
  createdAt: string;
}

export interface NewCommentPayload {
  author: string;
  message: string;
  avatarFile?: File | null;
  website?: string;
}

interface GuestbookRow {
  id: string;
  author: string;
  message: string;
  avatar_url: string | null;
  is_admin: boolean;
  is_pinned: boolean;
  likes_count: number;
  created_at: string;
}

const CONTACT_KEY = 'portfolio_contact_messages';
const COMMENTS_KEY = 'portfolio_guestbook_comments_v2';
const LIKES_KEY = 'portfolio_liked_comments_v2';
const VISITOR_TOKEN_KEY = 'portfolio_visitor_token';
const LEGACY_COMMENTS_KEY = 'portfolio_guestbook_comments';
const LEGACY_LIKES_KEY = 'portfolio_liked_comments';
const AVATAR_BUCKET = 'guestbook-avatars';
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const GUESTBOOK_SELECT = 'id, author, message, avatar_url, is_admin, is_pinned, likes_count, created_at';

let memoryVisitorToken: string | null = null;

function createUuid(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const rand = Math.floor(Math.random() * 16);
    const val = char === 'x' ? rand : (rand & 0x3) | 0x8;
    return val.toString(16);
  });
}

function getOrCreateVisitorToken(): string {
  try {
    const existing = window.localStorage.getItem(VISITOR_TOKEN_KEY);
    if (existing && /^[0-9a-f-]{36}$/i.test(existing)) {
      return existing;
    }
    const next = createUuid();
    window.localStorage.setItem(VISITOR_TOKEN_KEY, next);
    return next;
  } catch {
    if (!memoryVisitorToken) {
      memoryVisitorToken = createUuid();
    }
    return memoryVisitorToken;
  }
}

function clearLegacyGuestbook(): void {
  try {
    window.localStorage.removeItem(LEGACY_COMMENTS_KEY);
    window.localStorage.removeItem(LEGACY_LIKES_KEY);
  } catch {
    // Ignore storage access errors gracefully in local mode.
  }
}

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully in local mode.
  }
}

function readLikedIds(): Set<string> {
  const arr = safeRead<string[]>(LIKES_KEY, []);
  return new Set(arr);
}

function attachLikedFlag(comments: GuestbookComment[], likedIds?: Set<string>): GuestbookComment[] {
  const liked = likedIds ?? readLikedIds();
  return comments.map((item) => ({
    ...item,
    likedByMe: liked.has(item.id),
  }));
}

function mapGuestbookRow(row: GuestbookRow, likedIds: Set<string>): GuestbookComment {
  return {
    id: row.id,
    author: row.author,
    message: row.message,
    avatarUrl: row.avatar_url ?? undefined,
    isAdmin: row.is_admin || undefined,
    isPinned: row.is_pinned || undefined,
    likes: row.likes_count,
    likedByMe: likedIds.has(row.id),
    createdAt: row.created_at,
  };
}

function validateAvatarFile(file: File): void {
  if (!file.type.startsWith('image/')) {
    throw new Error('File foto profil harus berupa gambar (PNG, JPG, atau WebP).');
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error('Ukuran foto profil maksimal 5 MB.');
  }
}

/**
 * Center-crop and resize uploaded avatar to 128x128 canvas.
 */
async function renderResizedAvatarCanvas(file: File): Promise<HTMLCanvasElement> {
  validateAvatarFile(file);

  return new Promise<HTMLCanvasElement>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak didukung.'));
      img.onload = () => {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Gagal memproses gambar di browser ini.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

async function processAvatarFile(file: File): Promise<string> {
  const canvas = await renderResizedAvatarCanvas(file);
  return canvas.toDataURL('image/jpeg', 0.82);
}

async function processAvatarBlob(file: File): Promise<Blob> {
  const canvas = await renderResizedAvatarCanvas(file);
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Gagal mengompresi foto profil.'));
          return;
        }
        resolve(blob);
      },
      'image/jpeg',
      0.82
    );
  });
}

function validateContactInput(payload: ContactPayload): {
  name: string;
  email: string;
  message: string;
} {
  const name = payload.name.trim();
  const email = payload.email.trim();
  const message = payload.message.trim();

  if (!name || !email || !message) {
    throw new Error('Mohon lengkapi nama, email, dan pesan terlebih dahulu.');
  }
  if (name.length > 120) {
    throw new Error('Nama maksimal 120 karakter.');
  }
  if (email.length > 254 || !EMAIL_RE.test(email)) {
    throw new Error('Format email tidak valid.');
  }
  if (message.length > 2000) {
    throw new Error('Pesan maksimal 2000 karakter.');
  }
  return { name, email, message };
}

function validateCommentInput(payload: NewCommentPayload): {
  author: string;
  message: string;
} {
  const author = payload.author.trim();
  const message = payload.message.trim();

  if (!author || !message) {
    throw new Error('Nama dan komentar tidak boleh kosong.');
  }
  if (author.length > 80) {
    throw new Error('Nama maksimal 80 karakter.');
  }
  if (message.length > 1000) {
    throw new Error('Komentar maksimal 1000 karakter.');
  }
  return { author, message };
}

export async function submitContactMessage(payload: ContactPayload): Promise<ContactMessage> {
  const { name, email, message } = validateContactInput(payload);
  const entry: ContactMessage = {
    id: `msg-${Date.now()}`,
    name,
    email,
    message,
    createdAt: new Date().toISOString(),
  };

  // Honeypot trap: silently succeed without persisting bot submissions
  if (payload.website?.trim()) {
    return entry;
  }

  const supabase = getSupabaseClient();
  if (supabase) {
    // Do NOT chain .select(): anon intentionally has no SELECT policy on contact_messages
    const { error } = await supabase.from('contact_messages').insert({
      name,
      email,
      message,
    });
    if (error) {
      throw new Error('Gagal mengirim pesan. Coba lagi beberapa saat.');
    }
    return { ...entry, id: createUuid() };
  }

  const existing = safeRead<ContactMessage[]>(CONTACT_KEY, []);
  safeWrite(CONTACT_KEY, [entry, ...existing]);
  return entry;
}

export async function getComments(): Promise<GuestbookComment[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('guestbook_comments')
      .select(GUESTBOOK_SELECT)
      .eq('is_hidden', false)
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error('Gagal memuat komentar.');
    }

    const visitorToken = getOrCreateVisitorToken();
    let likedIds = readLikedIds();
    const { data: likedData, error: likedError } = await supabase.rpc(
      'get_visitor_liked_comment_ids',
      { p_visitor_token: visitorToken }
    );
    if (!likedError && Array.isArray(likedData)) {
      likedIds = new Set(likedData as string[]);
      safeWrite(LIKES_KEY, Array.from(likedIds));
    }

    return ((data ?? []) as GuestbookRow[]).map((row) => mapGuestbookRow(row, likedIds));
  }

  clearLegacyGuestbook();
  const stored = safeRead<GuestbookComment[]>(COMMENTS_KEY, []);
  return attachLikedFlag(stored);
}

async function cleanupOrphanAvatar(
  supabase: NonNullable<ReturnType<typeof getSupabaseClient>>,
  objectPath: string
): Promise<void> {
  try {
    await supabase.functions.invoke('cleanup-orphan-avatar', {
      body: { objectPath },
    });
  } catch {
    // Best-effort cleanup; never mask the original comment insert error.
  }
}

export async function addComment(payload: NewCommentPayload): Promise<GuestbookComment> {
  const { author, message } = validateCommentInput(payload);

  // Honeypot trap: silently succeed without persisting bot comments
  if (payload.website?.trim()) {
    return {
      id: `cmt-${Date.now()}`,
      author,
      message,
      likes: 0,
      likedByMe: false,
      createdAt: new Date().toISOString(),
    };
  }

  const supabase = getSupabaseClient();
  if (supabase) {
    let avatarUrl: string | undefined;
    let uploadedAvatarPath: string | undefined;
    if (payload.avatarFile) {
      const blob = await processAvatarBlob(payload.avatarFile);
      const objectPath = `avatars/${createUuid()}.jpg`;
      const { error: uploadError } = await supabase.storage
        .from(AVATAR_BUCKET)
        .upload(objectPath, blob, {
          contentType: 'image/jpeg',
          upsert: false,
        });
      if (uploadError) {
        throw new Error('Gagal mengunggah foto profil. Pastikan file berupa gambar valid.');
      }
      uploadedAvatarPath = objectPath;
      const { data: pub } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(objectPath);
      avatarUrl = pub.publicUrl;
    }

    const { data, error } = await supabase
      .from('guestbook_comments')
      .insert({
        author,
        message,
        avatar_url: avatarUrl ?? null,
      })
      .select(GUESTBOOK_SELECT)
      .single();

    if (error || !data) {
      if (uploadedAvatarPath) {
        await cleanupOrphanAvatar(supabase, uploadedAvatarPath);
      }
      throw new Error('Gagal menyimpan komentar. Coba lagi beberapa saat.');
    }

    return mapGuestbookRow(data as GuestbookRow, new Set());
  }

  let avatarUrl: string | undefined;
  if (payload.avatarFile) {
    avatarUrl = await processAvatarFile(payload.avatarFile);
  }

  const current = await getComments();
  const newComment: GuestbookComment = {
    id: `cmt-${Date.now()}`,
    author,
    message,
    avatarUrl,
    likes: 0,
    createdAt: new Date().toISOString(),
  };

  // Keep pinned admin message at top when saving
  const adminComments = current.filter((c) => c.isAdmin);
  const visitorComments = current.filter((c) => !c.isAdmin);
  const next = [...adminComments, newComment, ...visitorComments].map(({ likedByMe: _, ...rest }) => rest);
  safeWrite(COMMENTS_KEY, next);
  return { ...newComment, likedByMe: false };
}

export async function toggleCommentLike(id: string): Promise<GuestbookComment[]> {
  const supabase = getSupabaseClient();
  if (supabase) {
    const visitorToken = getOrCreateVisitorToken();
    const { data, error } = await supabase.rpc('toggle_comment_like', {
      p_comment_id: id,
      p_visitor_token: visitorToken,
    });
    if (error) {
      throw new Error('Gagal memperbarui suka komentar.');
    }

    const row = Array.isArray(data)
      ? (data[0] as { likes_count: number; liked_by_me: boolean } | undefined)
      : undefined;
    if (row) {
      const liked = readLikedIds();
      if (row.liked_by_me) {
        liked.add(id);
      } else {
        liked.delete(id);
      }
      safeWrite(LIKES_KEY, Array.from(liked));
    }

    return getComments();
  }

  const current = safeRead<GuestbookComment[]>(COMMENTS_KEY, []);
  const liked = readLikedIds();
  const alreadyLiked = liked.has(id);

  if (alreadyLiked) {
    liked.delete(id);
  } else {
    liked.add(id);
  }

  const updated = current.map((comment) => {
    if (comment.id !== id) return comment;
    return {
      ...comment,
      likes: Math.max(0, comment.likes + (alreadyLiked ? -1 : 1)),
    };
  });

  safeWrite(LIKES_KEY, Array.from(liked));
  safeWrite(COMMENTS_KEY, updated);
  return attachLikedFlag(updated);
}

export function formatRelativeTimeId(isoString: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoString).getTime()) / 1000));
  if (diffSec < 60) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} menit lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay} hari lalu`;
  const diffMonth = Math.floor(diffDay / 30);
  return `${diffMonth} bulan lalu`;
}
