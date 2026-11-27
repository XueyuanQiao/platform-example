export interface PortalConfig {
  theme: "light" | "dark";
  enableBackdrop: boolean;
  enableSpotlight: boolean;
  maxUploadBytes: number;
}

export const defaultPortalConfig: PortalConfig = {
  theme: "dark",
  enableBackdrop: true,
  enableSpotlight: true,
  maxUploadBytes: 20 * 1024 * 1024,
};
