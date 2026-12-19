import "server-only";

import { z } from "zod";
import { saveMetaCredentials } from "./credential-store";
import type { MetaCredentials, MetaPageCredential } from "./types";

const graphVersion = process.env.META_GRAPH_API_VERSION || "v24.0";
const graphBase = `https://graph.facebook.com/${graphVersion}`;
const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.number().positive().optional(),
});
const pagesResponseSchema = z.object({
  data: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string().min(1),
      access_token: z.string().min(1),
      instagram_business_account: z
        .object({
          id: z.string().min(1),
          username: z.string().nullable().optional(),
        })
        .nullable()
        .optional(),
    }),
  ),
});

function getMetaConfig() {
  const { META_APP_ID, META_APP_SECRET, META_REDIRECT_URI } = process.env;
  if (!META_APP_ID || !META_APP_SECRET || !META_REDIRECT_URI) {
    throw new Error("Configure META_APP_ID, META_APP_SECRET e META_REDIRECT_URI.");
  }
  const redirectUri = new URL(META_REDIRECT_URI);
  if (redirectUri.protocol !== "https:" && redirectUri.hostname !== "localhost") {
    throw new Error("META_REDIRECT_URI deve usar HTTPS, exceto no localhost de desenvolvimento.");
  }
  if (!/^v\d+\.\d+$/.test(graphVersion)) {
    throw new Error("META_GRAPH_API_VERSION deve usar o formato vNN.N.");
  }
  return { appId: META_APP_ID, appSecret: META_APP_SECRET, redirectUri: redirectUri.toString() };
}

async function readJson<T>(response: Response, schema: z.ZodType<T>, operation: string): Promise<T> {
  if (!response.ok) {
    throw new Error(`Meta ${operation} request failed with HTTP ${response.status}.`);
  }
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error(`Meta ${operation} response was not valid JSON.`);
  }
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new Error(`Meta ${operation} response did not contain the expected fields.`);
  }
  return parsed.data;
}

async function exchangeToken(parameters: URLSearchParams, operation: string) {
  const response = await fetch(`${graphBase}/oauth/access_token?${parameters.toString()}`, {
    method: "GET",
    cache: "no-store",
  });
  return readJson(response, tokenResponseSchema, operation);
}

export async function exchangeMetaCode(code: string): Promise<MetaCredentials> {
  const config = getMetaConfig();
  const shortLivedToken = await exchangeToken(
    new URLSearchParams({
      client_id: config.appId,
      client_secret: config.appSecret,
      redirect_uri: config.redirectUri,
      code,
    }),
    "authorization-code exchange",
  );
  const longLivedToken = await exchangeToken(
    new URLSearchParams({
      grant_type: "fb_exchange_token",
      client_id: config.appId,
      client_secret: config.appSecret,
      fb_exchange_token: shortLivedToken.access_token,
    }),
    "long-lived token exchange",
  );

  const pagesResponse = await fetch(
    `${graphBase}/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}`,
    {
      headers: { Authorization: `Bearer ${longLivedToken.access_token}` },
      cache: "no-store",
    },
  );
  const pageData = await readJson(pagesResponse, pagesResponseSchema, "Page discovery");
  const pages: MetaPageCredential[] = pageData.data.map((page) => ({
    id: page.id,
    name: page.name,
    accessToken: page.access_token,
    instagramBusinessAccount: page.instagram_business_account
      ? {
          id: page.instagram_business_account.id,
          username: page.instagram_business_account.username ?? null,
        }
      : null,
  }));
  const expiresAt = longLivedToken.expires_in
    ? new Date(Date.now() + longLivedToken.expires_in * 1000).toISOString()
    : null;

  return {
    connectedAt: new Date().toISOString(),
    expiresAt,
    userAccessToken: longLivedToken.access_token,
    pages,
  };
}

export async function completeMetaConnection(code: string): Promise<"connected" | "missing_channels"> {
  const credentials = await exchangeMetaCode(code);
  await saveMetaCredentials(credentials);
  return credentials.pages.some((page) => page.instagramBusinessAccount)
    ? "connected"
    : "missing_channels";
}

export function getMetaAuthorizationUrl(state: string): string {
  const config = getMetaConfig();
  const url = new URL(`https://www.facebook.com/${graphVersion}/dialog/oauth`);
  url.search = new URLSearchParams({
    client_id: config.appId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    state,
    scope: [
      "pages_show_list",
      "pages_read_engagement",
      "pages_manage_posts",
      "instagram_basic",
      "instagram_content_publish",
    ].join(","),
  }).toString();
  return url.toString();
}
