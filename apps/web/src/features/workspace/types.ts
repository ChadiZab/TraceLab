export type User = {
  id: string;
  email: string;
  name: string | null;
  createdAt: string;
};

export type AuthSession = {
  accessToken: string;
  user: User;
};

export type Workspace = {
  id: string;
  name: string;
  slug: string;
  role: 'OWNER' | 'MEMBER';
  createdAt: string;
};

export type ApiRequest = {
  id: string;
  name: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  headers: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  folderId: string;
};

export type ApiFolder = {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  workspaceId: string;
  requests: ApiRequest[];
};
