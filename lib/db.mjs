/**
 * Solar Site Services — Shared helpers for Netlify Functions
 */

import { getStore } from "@netlify/blobs";

const ADMIN_PIN = process.env.ADMIN_PIN || "changeme123";

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

export function checkPin(request) {
  const pin = request.headers.get("x-admin-pin") || new URL(request.url).searchParams.get("pin");
  return pin === ADMIN_PIN;
}

export function unauthorized() {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

// ---------------------------------------------------------------------------
// Blob store
// ---------------------------------------------------------------------------

function getDB() {
  return getStore("solar-db");
}

function getFiles() {
  return getStore("solar-files");
}

// ---------------------------------------------------------------------------
// Database operations (stored as a single JSON blob)
// ---------------------------------------------------------------------------

export async function readPacks() {
  const store = getDB();
  try {
    const data = await store.get("packs", { type: "json" });
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function writePacks(packs) {
  const store = getDB();
  await store.setJSON("packs", packs);
}

export async function findPack(token) {
  const packs = await readPacks();
  return packs.find((p) => p.token === token) || null;
}

// ---------------------------------------------------------------------------
// File operations
// ---------------------------------------------------------------------------

export async function storeFile(token, buffer) {
  const store = getFiles();
  await store.set(token, buffer);
}

export async function getFile(token) {
  const store = getFiles();
  try {
    return await store.get(token, { type: "arrayBuffer" });
  } catch {
    return null;
  }
}

export async function deleteFile(token) {
  const store = getFiles();
  try {
    await store.delete(token);
  } catch {
    // May not exist
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

export function generateUUID() {
  return crypto.randomUUID();
}

export function isValidUUID(str) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);
}

export function sanitizeFilename(name) {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export function getBaseUrl() {
  return (process.env.BASE_URL || process.env.URL || "").replace(/\/+$/, "");
}

export function getViewUrl(token) {
  return `${getBaseUrl()}/view/${token}`;
}

export function getQrUrl(viewUrl) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=400x400&color=08-50-41&data=${encodeURIComponent(viewUrl)}`;
}

const ALLOWED_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

export function isAllowedType(mime) {
  return ALLOWED_TYPES.has(mime);
}

export const MAX_FILE_SIZE = (parseInt(process.env.MAX_FILE_SIZE_MB, 10) || 4) * 1024 * 1024;
