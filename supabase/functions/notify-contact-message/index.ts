import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

interface ContactRecord {
  id?: unknown;
  name?: unknown;
  email?: unknown;
  message?: unknown;
  created_at?: unknown;
}

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function isReservedTestEmail(email: string): boolean {
  const lower = email.toLowerCase();
  return (
    lower.endsWith("@example.com") ||
    lower.endsWith("@example.org") ||
    lower.endsWith("@example.net")
  );
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const webhookSecret = req.headers.get("x-webhook-secret")?.trim() ?? "";
  if (!webhookSecret) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")?.trim() ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim() ?? "";
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "Server configuration missing" }, 500);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: validSecret, error: secretError } = await supabaseAdmin.rpc(
    "verify_contact_webhook_secret",
    { p_secret: webhookSecret },
  );
  if (secretError || validSecret !== true) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  let record: ContactRecord;
  try {
    const body = (await req.json()) as { record?: ContactRecord };
    if (!body?.record || typeof body.record !== "object") {
      return jsonResponse({ error: "Missing record payload" }, 400);
    }
    record = body.record;
  } catch {
    return jsonResponse({ error: "Invalid JSON payload" }, 400);
  }

  const id = typeof record.id === "string" ? record.id.trim() : "";
  const name = typeof record.name === "string" ? record.name.trim() : "";
  const email = typeof record.email === "string" ? record.email.trim() : "";
  const message = typeof record.message === "string" ? record.message.trim() : "";
  const createdAt =
    typeof record.created_at === "string" ? record.created_at : new Date().toISOString();

  if (!id || !name || !email || !message) {
    return jsonResponse({ error: "Invalid contact message record" }, 400);
  }

  if (isReservedTestEmail(email)) {
    return jsonResponse({ ok: true, skipped: true, reason: "reserved_test_domain" }, 200);
  }

  const resendApiKey = Deno.env.get("RESEND_API_KEY")?.trim() ?? "";
  if (!resendApiKey) {
    return jsonResponse({ ok: false, skipped: true, reason: "RESEND_API_KEY not configured" }, 202);
  }

  const notifyTo = Deno.env.get("CONTACT_NOTIFY_TO")?.trim() || "dewaputuputra1@gmail.com";
  const notifyFrom =
    Deno.env.get("CONTACT_NOTIFY_FROM")?.trim() || "Portfolio Contact <onboarding@resend.dev>";

  const cleanSubjectName = name.replace(/[\r\n]+/g, " ").slice(0, 80);
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeMessage = escapeHtml(message).replaceAll("\n", "<br />");
  const safeId = escapeHtml(id);
  const safeCreatedAt = escapeHtml(createdAt);

  const html = `
    <div style="font-family:Inter,system-ui,sans-serif;line-height:1.6;color:#0f172a;max-width:600px">
      <h2 style="margin:0 0 12px">Pesan baru dari portofolio</h2>
      <p style="margin:0 0 6px"><strong>Nama:</strong> ${safeName}</p>
      <p style="margin:0 0 6px"><strong>Email:</strong> ${safeEmail}</p>
      <p style="margin:0 0 16px"><strong>Waktu:</strong> ${safeCreatedAt}</p>
      <div style="padding:14px 16px;border:1px solid #cbd5e1;border-radius:10px;background:#f8fafc">
        ${safeMessage}
      </div>
      <p style="margin:16px 0 0;font-size:12px;color:#64748b">ID: ${safeId}</p>
    </div>
  `.trim();

  const text = [
    "Pesan baru dari portofolio",
    `Nama: ${name}`,
    `Email: ${email}`,
    `Waktu: ${createdAt}`,
    "",
    message,
    "",
    `ID: ${id}`,
  ].join("\n");

  const providerRes = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${resendApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: notifyFrom,
      to: [notifyTo],
      reply_to: email,
      subject: `[Portofolio] Pesan baru dari ${cleanSubjectName}`,
      html,
      text,
    }),
  });

  if (!providerRes.ok) {
    return jsonResponse(
      { ok: false, error: "Resend API request failed", status: providerRes.status },
      502,
    );
  }

  const providerBody = (await providerRes.json()) as { id?: string };
  return jsonResponse({ ok: true, provider: "resend", id: providerBody.id ?? null }, 200);
});
