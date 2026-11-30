/**
 * Edge Function: send-email
 *
 * Deploy (from repo root, linked to the Tigerlabz Supabase project):
 *   npx supabase functions deploy send-email --no-verify-jwt
 *
 * Secrets:
 *   npx supabase secrets set RESEND_API_KEY=re_xxx
 *   npx supabase secrets set RESEND_FROM_EMAIL=noreply@tigerlabz.com
 *   npx supabase secrets set RESEND_FROM_NAME=Tigerlabz
 *
 * Domain must be verified in Resend (SPF/DKIM).
 * verify_jwt is off so guest checkout can send order confirmations.
 */
const corsHeaders: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

/** Build a Resend-valid From: `Name <email@domain.com>` or bare email. */
function formatFromAddress(rawEmail: string, nameFallback = "Nexum Labs"): string {
  const raw = String(rawEmail || "").trim();
  if (!raw) return "";

  // Accept "Name <email@x.com>" and normalize.
  const angled = raw.match(/^(.*)<\s*([^<>@\s]+@[^<>@\s]+)\s*>$/);
  let email = "";
  let nameFromRaw = "";
  if (angled) {
    nameFromRaw = angled[1].trim().replace(/^["']|["']$/g, "");
    email = angled[2].trim().toLowerCase();
  } else if (/^[^<>@\s]+@[^<>@\s]+$/.test(raw)) {
    email = raw.toLowerCase();
  } else {
    // Recover email if staff pasted "Name email@x.com" without brackets.
    const loose = raw.match(/([^<>@\s]+@[^<>@\s]+)/);
    if (!loose) return "";
    email = loose[1].toLowerCase();
  }

  const name =
    (Deno.env.get("RESEND_FROM_NAME")?.trim() || nameFromRaw || nameFallback).replace(
      /[<>]/g,
      "",
    );
  if (!name) return email;
  return `${name} <${email}>`;
}

function resolveFromAddress(): { from: string | null; reason: string | null } {
  const raw =
    Deno.env.get("RESEND_FROM_EMAIL")?.trim() ||
    Deno.env.get("RESEND_FROM")?.trim() ||
    "";
  if (!raw) {
    return {
      from: null,
      reason:
        "Missing RESEND_FROM_EMAIL. In Dashboard → Edge Functions → Secrets set RESEND_FROM_EMAIL to exactly: contact@nexum-labs.eu (email only, no name).",
    };
  }
  const from = formatFromAddress(raw);
  if (!from) {
    return {
      from: null,
      reason: `Invalid RESEND_FROM_EMAIL value "${raw.slice(0, 80)}". Use email only: contact@nexum-labs.eu`,
    };
  }
  return { from, reason: null };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const key = Deno.env.get("RESEND_API_KEY");
    if (!key) {
      return new Response(
        JSON.stringify({
          error:
            "Missing RESEND_API_KEY on the function. Add it under Edge Function secrets.",
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const { from, reason } = resolveFromAddress();
    if (!from) {
      return new Response(JSON.stringify({ error: reason }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = (await req.json()) as {
      to?: string;
      subject?: string;
      html?: string;
      text?: string;
    };

    if (!body.to || !body.subject || !body.html) {
      return new Response(
        JSON.stringify({ error: "to, subject, and html are required" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    if (body.html.length > 500_000) {
      return new Response(JSON.stringify({ error: "html too large" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: body.to,
        subject: body.subject,
        html: body.html,
        ...(body.text ? { text: body.text } : {}),
      }),
    });

    const resText = await res.text();
    if (!res.ok) {
      return new Response(
        JSON.stringify({
          error: resText || res.statusText || String(res.status),
        }),
        {
          status: res.status >= 400 && res.status < 600 ? res.status : 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    return new Response(resText || JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return new Response(JSON.stringify({ error: msg }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
