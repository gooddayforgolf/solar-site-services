import {
  findUserByEmail, hashPassword, createSession, checkAdminPin,
} from "../../lib/db.mjs";

export default async (request) => {
  if (request.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405 });

  // Admin PIN login
  if (checkAdminPin(request)) {
    return Response.json({ token: "__admin__", user: { id: "admin", name: "Admin", email: "", role: "admin" } });
  }

  let body;
  try { body = await request.json(); } catch {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  const { email, password } = body;
  if (!email || !password) {
    return Response.json({ error: "Email and password are required" }, { status: 400 });
  }

  const user = await findUserByEmail(email);
  if (!user) return Response.json({ error: "Invalid email or password" }, { status: 401 });

  const hash = await hashPassword(password, user.salt);
  if (hash !== user.passwordHash) return Response.json({ error: "Invalid email or password" }, { status: 401 });

  const token = await createSession(user.id);
  return Response.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
};

export const config = { path: "/api/login" };
