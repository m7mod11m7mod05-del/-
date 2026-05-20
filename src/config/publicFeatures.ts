export const publicFeatureFlags = {
  publicProjectPages: String(import.meta.env.VITE_ENABLE_PUBLIC_PROJECT_PAGES ?? "true").toLowerCase() !== "false",
  viralSharing: String(import.meta.env.VITE_ENABLE_VIRAL_SHARING ?? "true").toLowerCase() !== "false",
};

export const isPublicProjectPagesEnabled = () => publicFeatureFlags.publicProjectPages;
export const isViralSharingEnabled = () => publicFeatureFlags.viralSharing;
