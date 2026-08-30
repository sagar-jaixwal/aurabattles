export type SnapLensOption = {
  id: string;
  groupId: string;
  name: string;
  iconUrl?: string;
};

export function getSnapApiToken(): string | null {
  return process.env.NEXT_PUBLIC_SNAP_API_TOKEN?.trim() || null;
}

export function getSnapLensGroupId(): string | null {
  return process.env.NEXT_PUBLIC_SNAP_LENS_GROUP_ID?.trim() || null;
}

/** True when Camera Kit credentials are present in the client env. */
export function isSnapFiltersConfigured(): boolean {
  return Boolean(getSnapApiToken() && getSnapLensGroupId());
}
