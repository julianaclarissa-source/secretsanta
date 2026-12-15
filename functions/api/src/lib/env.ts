function truthy(v: string | undefined): boolean {
  return ["1", "true", "yes", "on"].includes((v ?? "").toLowerCase());
}

export type AppEnv = {
  jwtSecret: string;
  jobSecret: string;
  corsOrigins: string[];
  appEnv: string;
  frontendUrl: string;
  apiPublicUrl: string;
  emailFrom: string;
  resendApiKey: string;
  enableTestSeed: boolean;
  allowTestAuth: boolean;
  demoPassword: string;
  seedEnabled: boolean;
  isProduction: boolean;
};

export function getAppEnv(): AppEnv {
  const appEnv = process.env.APP_ENV ?? "development";
  const enableTestSeed = truthy(process.env.ENABLE_TEST_SEED);
  const isProduction = appEnv === "production";
  return {
    jwtSecret: process.env.JWT_SECRET || process.env.SUPABASE_JWT_SECRET || "",
    jobSecret: process.env.JOB_SECRET || "",
    corsOrigins: (process.env.CORS_ORIGIN || process.env.CORS_ORIGINS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    appEnv,
    frontendUrl: process.env.FRONTEND_URL || "http://localhost:5188",
    apiPublicUrl: (
      process.env.API_PUBLIC_URL ||
      process.env.FRONTEND_URL ||
      "http://localhost:8787"
    ).replace(/\/$/, ""),
    emailFrom:
      process.env.EMAIL_FROM || "Amigo Secreto <noreply@luaws.pl>",
    resendApiKey: process.env.RESEND_API_KEY || "",
    enableTestSeed,
    allowTestAuth: truthy(process.env.ALLOW_TEST_AUTH),
    demoPassword: process.env.DEMO_PASSWORD || "demo-password-123",
    seedEnabled: enableTestSeed && !isProduction,
    isProduction,
  };
}
