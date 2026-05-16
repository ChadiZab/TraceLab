export const WORKSPACE_ROLE = {
  owner: 'owner',
  member: 'member',
} as const;

export type WorkspaceRole = (typeof WORKSPACE_ROLE)[keyof typeof WORKSPACE_ROLE];

export type WorkspaceSummary = {
  id: string;
  name: string;
  slug: string;
  createdAt: string;
  role: WorkspaceRole;
};
