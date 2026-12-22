import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const AVATAR_PATH_RE =
  /^avatars\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|jpeg|png|webp)$/i;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json",
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  let objectPath = "";
  try {
    const payload = (await req.json()) as { objectPath?: unknown };
    if (typeof payload.objectPath !== "string" || !AVATAR_PATH_RE.test(payload.objectPath)) {
      return jsonResponse({ deleted: false, error: "Invalid objectPath" }, 400);
    }
    objectPath = payload.objectPath;
  } catch {
    return jsonResponse({ deleted: false, error: "Invalid JSON payload" }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")?.trim() ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim() ?? "";
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ deleted: false, error: "Server configuration missing" }, 500);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: isOrphan, error: rpcError } = await supabaseAdmin.rpc(
    "is_recent_orphan_avatar",
    { p_object_path: objectPath },
  );

  if (rpcError) {
    return jsonResponse({ deleted: false, error: "Failed to verify avatar state" }, 500);
  }

  if (isOrphan !== true) {
    return jsonResponse(
      { deleted: false, reason: "Avatar is referenced, missing, or outside cleanup window" },
      409,
    );
  }

  const { error: removeError } = await supabaseAdmin.storage
    .from("guestbook-avatars")
    .remove([objectPath]);

  if (removeError) {
    return jsonResponse({ deleted: false, error: "Failed to delete orphan avatar" }, 500);
  }

  return jsonResponse({ deleted: true, objectPath }, 200);
});
