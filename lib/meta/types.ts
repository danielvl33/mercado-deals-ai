export type MetaPageCredential = {
  id: string;
  name: string;
  accessToken: string;
  instagramBusinessAccount: { id: string; username: string | null } | null;
};

export type MetaCredentials = {
  connectedAt: string;
  expiresAt: string | null;
  userAccessToken: string;
  pages: MetaPageCredential[];
};
