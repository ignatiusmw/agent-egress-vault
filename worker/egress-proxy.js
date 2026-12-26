/**
 * Agent Egress Vault — Cloudflare Worker Placeholder-Swap Egress Proxy
 *
 * Sandboxes hold only AEV_PLACEHOLDER_* tokens. Real credentials live in
 * Worker secrets and are swapped on the wire strictly for matching trustedDomains.
 */

export const trustedDomains = new Set([
  "api.openai.com",
  "api.anthropic.com",
  "api.github.com",
]);

export const CREDENTIAL_POLICY = {
  AEV_PLACEHOLDER_OPENAI: {
    envKey: "REAL_OPENAI_KEY",
    allowedHost: "api.openai.com",
  },
  AEV_PLACEHOLDER_ANTHROPIC: {
    envKey: "REAL_ANTHROPIC_KEY",
    allowedHost: "api.anthropic.com",
  },
  AEV_PLACEHOLDER_GITHUB: {
    envKey: "REAL_GITHUB_TOKEN",
    allowedHost: "api.github.com",
  },
};

const REDACTED_MARKER = "[REDACTED_BY_EGRESS_VAULT]";

function jsonResponse(payload, status) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function emitAuditLog(entry) {
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      ...entry,
    })
  );
}

function scrubSecrets(text, secretValues) {
  if (!text || secretValues.length === 0) return text;
  let scrubbed = text;
  for (const secret of secretValues) {
    if (secret) {
      scrubbed = scrubbed.split(secret).join(REDACTED_MARKER);
    }
  }
  return scrubbed;
}

function getConfiguredSecrets(env) {
  const values = [];
  for (const { envKey } of Object.values(CREDENTIAL_POLICY)) {
    const val = env?.[envKey];
    if (typeof val === "string" && val.length > 0) {
      values.push(val);
    }
  }
  return values;
}

function findPlaceholdersInText(text) {
  if (!text) return [];
  const matches = text.match(/\bAEV_PLACEHOLDER_[A-Z0-9_]+\b/g);
  return matches ? [...new Set(matches)] : [];
}

/**
 * Core request handler, exported for offline Node testing with a custom fetchImpl.
 *
 * @param {Request} request
 * @param {Record<string, string | undefined>} env
 * @param {typeof fetch} [fetchImpl]
 * @returns {Promise<Response>}
 */
export async function handleRequest(request, env = {}, fetchImpl = fetch) {
  // 1. Kill-switch first
  if (env?.KILL_SWITCH === "true") {
    emitAuditLog({
      event: "AGENT_HALTED",
      method: request.method,
      targetHost: null,
      status: 503,
    });
    return jsonResponse({ error: "AGENT_HALTED" }, 503);
  }

  // 2. Parse and validate X-Target-URL
  const rawTarget = request.headers.get("X-Target-URL");
  if (!rawTarget) {
    emitAuditLog({
      event: "INVALID_TARGET_URL",
      method: request.method,
      targetHost: null,
      status: 400,
    });
    return jsonResponse({ error: "MISSING_TARGET_URL" }, 400);
  }

  let targetUrl;
  try {
    targetUrl = new URL(rawTarget);
  } catch {
    emitAuditLog({
      event: "INVALID_TARGET_URL",
      method: request.method,
      targetHost: null,
      status: 400,
    });
    return jsonResponse({ error: "INVALID_TARGET_URL" }, 400);
  }

  if (targetUrl.protocol !== "https:") {
    emitAuditLog({
      event: "INVALID_TARGET_URL",
      method: request.method,
      targetHost: targetUrl.hostname || null,
      status: 400,
    });
    return jsonResponse({ error: "HTTPS_REQUIRED" }, 400);
  }

  const targetHost = targetUrl.hostname.toLowerCase();

  // 3. Fail-closed domain allowlist check
  if (!trustedDomains.has(targetHost)) {
    emitAuditLog({
      event: "EGRESS_BLOCKED",
      method: request.method,
      targetHost,
      status: 403,
    });
    return jsonResponse({ error: "EGRESS_BLOCKED", host: targetHost }, 403);
  }

  // 4. Read request body (if applicable) and inspect placeholders across headers + body
  const hasBody = !["GET", "HEAD"].includes(request.method.toUpperCase());
  const rawBody = hasBody ? await request.text() : "";

  const usedPlaceholders = new Set(findPlaceholdersInText(rawBody));
  for (const [key, value] of request.headers.entries()) {
    if (key.toLowerCase() === "x-target-url") continue;
    for (const ph of findPlaceholdersInText(value)) {
      usedPlaceholders.add(ph);
    }
  }

  // Enforce strict placeholder -> domain binding
  for (const ph of usedPlaceholders) {
    const policy = CREDENTIAL_POLICY[ph];
    if (!policy || policy.allowedHost !== targetHost) {
      emitAuditLog({
        event: "CREDENTIAL_DOMAIN_MISMATCH",
        method: request.method,
        targetHost,
        status: 403,
      });
      return jsonResponse(
        { error: "CREDENTIAL_DOMAIN_MISMATCH", host: targetHost },
        403
      );
    }
  }

  // 5. Swap matched placeholders in forwarded headers and body
  const forwardedHeaders = new Headers();
  for (const [key, value] of request.headers.entries()) {
    const lower = key.toLowerCase();
    if (lower === "x-target-url" || lower === "host" || lower === "content-length") {
      continue;
    }
    let nextValue = value;
    for (const ph of usedPlaceholders) {
      const policy = CREDENTIAL_POLICY[ph];
      const realSecret = env?.[policy.envKey];
      if (!realSecret) {
        emitAuditLog({
          event: "VAULT_SECRET_UNCONFIGURED",
          method: request.method,
          targetHost,
          status: 500,
        });
        return jsonResponse({ error: "VAULT_SECRET_UNCONFIGURED" }, 500);
      }
      nextValue = nextValue.split(ph).join(realSecret);
    }
    forwardedHeaders.set(key, nextValue);
  }

  let forwardedBody = rawBody;
  for (const ph of usedPlaceholders) {
    const policy = CREDENTIAL_POLICY[ph];
    const realSecret = env?.[policy.envKey];
    if (!realSecret) {
      emitAuditLog({
        event: "VAULT_SECRET_UNCONFIGURED",
        method: request.method,
        targetHost,
        status: 500,
      });
      return jsonResponse({ error: "VAULT_SECRET_UNCONFIGURED" }, 500);
    }
    forwardedBody = forwardedBody.split(ph).join(realSecret);
  }

  // 6. Forward upstream and scrub any real secrets from response
  const upstreamResponse = await fetchImpl(targetUrl.toString(), {
    method: request.method,
    headers: forwardedHeaders,
    body: hasBody ? forwardedBody : undefined,
  });

  const secretValues = getConfiguredSecrets(env);
  const rawResponseText = await upstreamResponse.text();
  const scrubbedText = scrubSecrets(rawResponseText, secretValues);

  const responseHeaders = new Headers();
  for (const [key, value] of upstreamResponse.headers.entries()) {
    const lower = key.toLowerCase();
    if (lower === "content-length" || lower === "content-encoding") {
      continue;
    }
    responseHeaders.set(key, scrubSecrets(value, secretValues));
  }

  emitAuditLog({
    event: "EGRESS_ALLOWED",
    method: request.method,
    targetHost,
    status: upstreamResponse.status,
  });

  return new Response(scrubbedText, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  });
}

export default {
  async fetch(request, env) {
    return handleRequest(request, env);
  },
};
