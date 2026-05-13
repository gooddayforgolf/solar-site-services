import {
  readUsers, writeUsers, findUserByEmail,
  hashPassword, generateSalt, generateUUID, createSession,
} from "../../lib/db.mjs";

export default async (request) => {
  if (request.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });

  let body;
  try { body = await request.json(); } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  const { name, email, password } = body;
  if (!name || !email || !password) {
    return Response.json({ error: "Name, email and password are required" }, { status: 400 });
  }
  if (password.length < 6) {
    return Response.json({ error: "Password must be at least 6 characters" }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return Response.json({ error: "Invalid email address" }, { status: 400 });
  }

  // Check if email already exists
  const existing = await findUserByEmail(email);
  if (existing) {
    return Response.json({ error: "An account with that email already exists" }, { status: 409 });
  }

  // Create user
  const salt = generateSalt();
  const passwordHash = await hashPassword(password, salt);
  const user = {
    id: generateUUID(),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    passwordHash,
    salt,
    role: "user",
    createdAt: new Date().toISOString(),
  };

  const users = await readUsers();
  users.push(user);
  await writeUsers(users);

  // Create session
  const token = await createSession(user.id);

  return Response.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
};

export const config = { path: "/api/register" };
