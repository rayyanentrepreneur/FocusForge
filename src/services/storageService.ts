import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from 'firebase/storage';
import { storage } from '../lib/firebase';
import { StudyMaterialType } from '../types';

const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_MATERIAL_BYTES = 25 * 1024 * 1024; // 25 MB
const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const ALLOWED_MATERIAL_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
]);

export interface FileUploadResult {
  success: boolean;
  url?: string;
  storagePath?: string;
  mimeType?: string;
  materialType?: StudyMaterialType;
  error?: string;
}

export function validateAvatarFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Unsupported file format. Please select a JPG, PNG, WebP, or GIF image.';
  }
  if (file.size > MAX_AVATAR_BYTES) {
    return 'Image exceeds the 5 MB size limit. Please choose a smaller file.';
  }
  return null;
}

export function inferMaterialContentAndType(file: File): {
  mimeType: string;
  materialType: StudyMaterialType;
  valid: boolean;
} {
  const lowerName = (file.name || '').toLowerCase();
  let mime = file.type;

  if (!mime) {
    if (lowerName.endsWith('.pdf')) mime = 'application/pdf';
    else if (lowerName.endsWith('.md')) mime = 'text/markdown';
    else if (lowerName.endsWith('.txt')) mime = 'text/plain';
    else if (lowerName.endsWith('.csv')) mime = 'text/csv';
    else if (lowerName.endsWith('.docx'))
      mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    else if (lowerName.endsWith('.doc')) mime = 'application/msword';
    else if (lowerName.endsWith('.pptx'))
      mime = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    else if (lowerName.endsWith('.xlsx'))
      mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  }

  if (!ALLOWED_MATERIAL_MIME_TYPES.has(mime)) {
    return { mimeType: mime, materialType: 'document', valid: false };
  }

  let materialType: StudyMaterialType = 'document';
  if (mime === 'application/pdf') materialType = 'pdf';
  else if (mime.startsWith('image/')) materialType = 'image';

  return { mimeType: mime, materialType, valid: true };
}

export function validateStudyMaterialFile(file: File): string | null {
  const inferred = inferMaterialContentAndType(file);
  if (!inferred.valid) {
    return 'Unsupported file type. Allowed: PDF, JPG, PNG, WebP, GIF, TXT, MD, CSV, DOC/DOCX, PPT/PPTX, XLS/XLSX.';
  }
  if (file.size > MAX_MATERIAL_BYTES) {
    return 'File exceeds the 25 MB limit. Please upload a smaller file or attach an external link.';
  }
  return null;
}

function sanitizeStorageFileName(fileName: string): string {
  const cleaned = (fileName || 'file')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/\.{2,}/g, '_')
    .slice(0, 120);
  return cleaned || `file_${Date.now()}`;
}

function mapStorageError(error: unknown, defaultMsg: string): string {
  const code = (error as { code?: string }).code || '';
  if (code === 'storage/unauthorized') {
    return 'Storage permission denied. Deploy storage.rules in Firebase Console -> Storage -> Rules.';
  }
  if (code === 'storage/bucket-not-found' || code === 'storage/project-not-found') {
    return 'Firebase Cloud Storage is not initialized for this project. Enable Storage in Firebase Console.';
  }
  if (code === 'storage/canceled') {
    return 'Upload was canceled.';
  }
  return error instanceof Error ? error.message : defaultMsg;
}

function runResumableUpload(
  storagePath: string,
  file: File,
  contentType: string,
  onProgress?: (percent: number) => void
): Promise<FileUploadResult> {
  const targetRef = ref(storage, storagePath);

  return new Promise((resolve) => {
    const task = uploadBytesResumable(targetRef, file, {
      contentType,
      cacheControl: 'public,max-age=3600',
    });

    task.on(
      'state_changed',
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
          onProgress?.(pct);
        }
      },
      (error) => {
        resolve({
          success: false,
          error: mapStorageError(error, 'Failed to upload file.'),
        });
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve({ success: true, url, storagePath, mimeType: contentType });
        } catch (err) {
          resolve({
            success: false,
            error: err instanceof Error ? err.message : 'Failed to retrieve file URL.',
          });
        }
      }
    );
  });
}

export async function uploadProfileAvatar(
  userId: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<FileUploadResult> {
  const validationError = validateAvatarFile(file);
  if (validationError) {
    return { success: false, error: validationError };
  }
  return runResumableUpload(`users/${userId}/profile/avatar`, file, file.type, onProgress);
}

export async function deleteProfileAvatar(userId: string): Promise<{ success: boolean; error?: string }> {
  return deleteStorageObjectByPath(`users/${userId}/profile/avatar`);
}

export async function uploadStudyMaterialFile(
  userId: string,
  materialId: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<FileUploadResult> {
  const validationError = validateStudyMaterialFile(file);
  if (validationError) {
    return { success: false, error: validationError };
  }
  const { mimeType, materialType } = inferMaterialContentAndType(file);
  const safeName = sanitizeStorageFileName(file.name);
  const storagePath = `users/${userId}/study-materials/${materialId}/${safeName}`;
  const res = await runResumableUpload(storagePath, file, mimeType, onProgress);
  return { ...res, materialType };
}

export async function uploadFlashcardImage(
  userId: string,
  deckId: string,
  cardId: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<FileUploadResult> {
  const validationError = validateAvatarFile(file);
  if (validationError) {
    return { success: false, error: validationError };
  }
  const safeName = sanitizeStorageFileName(file.name);
  const storagePath = `users/${userId}/flashcards/${deckId}/${cardId}/${safeName}`;
  return runResumableUpload(storagePath, file, file.type, onProgress);
}

export async function deleteStorageObjectByPath(
  storagePath: string
): Promise<{ success: boolean; error?: string }> {
  if (!storagePath) return { success: true };
  try {
    await deleteObject(ref(storage, storagePath));
    return { success: true };
  } catch (err) {
    const code = (err as { code?: string }).code || '';
    if (code === 'storage/object-not-found') {
      return { success: true };
    }
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Failed to remove file from storage.',
    };
  }
}
