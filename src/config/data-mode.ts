const configuredMode = process.env.DATA_MODE ?? "demo";

if (configuredMode !== "demo" && configuredMode !== "api") {
  throw new Error(`Unsupported DATA_MODE "${configuredMode}". Use "demo" or "api".`);
}

export const DATA_MODE = configuredMode;
