/**
 * Solar Site Services — Shared helpers (with user accounts)
 */

import { getStore } from "@netlify/blobs";

const ADMIN_PIN = process.env.ADMIN_PIN || "changeme123";

// ---------------------------------------------------------------------------
// Blob stores
// ---------------------------------------------------------------------------
function getDB()    { return getStore("solar-db"); }
function getFiles() { return getStore("solar-files"); }

// ---------------------------------------------------------------------------
// Users
// ---------------------------------------------------------------------------
export async function readUsers() {
  const store = getDB();
  try {
    const data = await store.get("users", { type: "json" });
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}

export async function writeUsers(users) {
  const store = getDB();
  await store.setJSON("users", users);
}

export async function findUserByEmail(email) {
  const users = await readUsers();
  return users.find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
}

export async function findUserById(id) {
  const users = await readUsers();
  return users.find(u => u.id === id) || null;
}

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------
export async function readSessions() {
  const store = getDB();
  try {
    const data = await store.get("sessions", { type: "json" });
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}

export async function writeSessions(sessions) {
  const store = getDB();
  await store.setJSON("sessions", sessions);
}

export async function createSession(userId) {
  const sessions = await readSessions();
  // Clean expired sessions
  const now = Date.now();
  const active = sessions.filter(s => new Date(s.expiresAt).getTime() > now);
  const token = crypto.randomUUID();
  active.push({
    token,
    userId,
    expiresAt: new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString(), // 7 days
  });
  await writeSessions(active);
  return token;
}

export async function validateSession(request) {
  const token = request.headers.get("x-auth-token");
  if (!token) return null;
  const sessions = await readSessions();
  const session = sessions.find(s => s.token === token && new Date(s.expiresAt).getTime() > Date.now());
  if (!session) return null;
  return await findUserById(session.userId);
}

export async function deleteSession(token) {
  const sessions = await readSessions();
  const filtered = sessions.filter(s => s.token !== token);
  await writeSessions(filtered);
}

// ---------------------------------------------------------------------------
// Password hashing (Web Crypto)
// ---------------------------------------------------------------------------
export async function hashPassword(password, salt) {
  const encoder = new TextEncoder();
  const data = encoder.encode(salt + password);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, "0")).join("");
}

export function generateSalt() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)))
    .map(b => b.toString(16).padStart(2, "0")).join("");
}

// ---------------------------------------------------------------------------
// Admin check
// ---------------------------------------------------------------------------
export function checkAdminPin(request) {
  const pin = request.headers.get("x-admin-pin");
  return pin === ADMIN_PIN;
}

export function unauthorized() {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

// ---------------------------------------------------------------------------
// Packs
// ---------------------------------------------------------------------------
export async function readPacks() {
  const store = getDB();
  try {
    const data = await store.get("packs", { type: "json" });
    return Array.isArray(data) ? data : [];
  } catch { return []; }
}

export async function writePacks(packs) {
  const store = getDB();
  await store.setJSON("packs", packs);
}

export async function findPack(token) {
  const packs = await readPacks();
  return packs.find(p => p.token === token) || null;
}

export async function getUserPacks(userId) {
  const packs = await readPacks();
  return packs.filter(p => p.userId === userId);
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
  } catch { return null; }
}

export async function deleteFile(token) {
  const store = getFiles();
  try { await store.delete(token); } catch {}
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
export function generateUUID() { return crypto.randomUUID(); }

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
  "image/jpeg", "image/png", "image/gif", "image/webp",
]);

export function isAllowedType(mime) { return ALLOWED_TYPES.has(mime); }

// Netlify function payload max is ~6MB; set usable file limit to 5MB
export const MAX_FILE_SIZE = (parseInt(process.env.MAX_FILE_SIZE_MB, 10) || 5) * 1024 * 1024;
