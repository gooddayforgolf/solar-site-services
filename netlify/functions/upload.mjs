import {
  checkPin, unauthorized, readPacks, writePacks, storeFile,
  generateUUID, sanitizeFilename, isAllowedType, MAX_FILE_SIZE,
  getViewUrl, getQrUrl,
} from "../../lib/db.mjs";

export default async (request) => {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  if (!checkPin(request)) return unauthorized();

  let formData;
  try {
    formData = await request.formData();
  } catch {
    return Response.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = formData.get("file");
  if (!file || typeof file === "string") {
    return Response.json({ error: "No file provided" }, { status: 400 });
  }

  if (file.size > MAX_FILE_SIZE) {
    return Response.json({ error: `File too large. Max ${Math.round(MAX_FILE_SIZE / 1024 / 1024)}MB` }, { status: 400 });
  }

  if (!isAllowedType(file.type)) {
    return Response.json({ error: `File type ${file.type} is not allowed` }, { status: 400 });
  }

  const token = generateUUID();
  const safeName = sanitizeFilename(file.name);

  // Store file in Netlify Blobs
  const buffer = await file.arrayBuffer();
  await storeFile(token, buffer);

  // Build pack record
  const viewUrl = getViewUrl(token);
  const pack = {
    token,
    filename: safeName,
    originalName: file.name,
    size: file.size,
    mimetype: file.type,
    uploadedAt: new Date().toISOString(),
    viewUrl,
  };

  // Save to DB
  const packs = await readPacks();
  packs.push(pack);
  await writePacks(packs);

  return Response.json({ ...pack, qrUrl: getQrUrl(viewUrl) });
};

export const config = { path: "/api/upload" };
