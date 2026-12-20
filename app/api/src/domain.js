import { randomUUID } from 'node:crypto';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const allowed = new Set(['image/jpeg', 'image/png', 'application/pdf']);

export function taskTitle(value) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 120) {
    throw new TypeError('title must contain 1–120 characters');
  }
  return value.trim();
}

export function validId(id) {
  return typeof id === 'string' && /^[a-fA-F0-9]{24}$/.test(id);
}

export function ownerFilter(id, ownerId) {
  if (!ownerId || !id) throw new TypeError('Missing owner or task ID');
  return { _id: id, ownerId };
}

export function uploadSpec(body, ownerId) {
  if (!ownerId || !allowed.has(body?.contentType) ||
      !Number.isInteger(body?.size) || body.size < 1 || body.size > MAX_UPLOAD_BYTES) {
    throw new TypeError('Only JPEG, PNG and PDF files of 1–5242880 bytes are supported');
  }
  return { key: 'uploads/' + encodeURIComponent(ownerId) + '/' + randomUUID(),
    contentType: body.contentType };
}

export function parseJob(raw) {
  const job = JSON.parse(raw);
  if (job?.version !== 1 || !validId(job.taskId) ||
      typeof job.ownerId !== 'string' || !job.ownerId || job.ownerId.length > 256) {
    throw new TypeError('Invalid task job');
  }
  return job;
}
