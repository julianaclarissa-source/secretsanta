import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: false,
  functions: {
    api: {
      name: "Amigo Secreto API",
      source: "functions/api/src/index.ts",
      env: {
        JWT_SECRET: { value: process.env.JWT_SECRET, required: true },
        JOB_SECRET: { value: process.env.JOB_SECRET, required: true },
        CORS_ORIGIN: { value: process.env.CORS_ORIGIN, required: true },
        APP_ENV: { value: process.env.APP_ENV ?? "development", required: true },
        FRONTEND_URL: {
          value: process.env.FRONTEND_URL ?? "http://localhost:5188",
          required: true,
        },
        API_PUBLIC_URL: {
          value:
            process.env.API_PUBLIC_URL ??
            "https://br-wild-sun-bgf4lter-api.compute.c-9.eu-central-1.aws.neon.tech",
          required: true,
        },
        EMAIL_FROM: {
          value: process.env.EMAIL_FROM ?? "Amigo Secreto <noreply@luaws.pl>",
          required: true,
        },
        RESEND_API_KEY: { value: process.env.RESEND_API_KEY, required: false },
        ENABLE_TEST_SEED: {
          value: process.env.ENABLE_TEST_SEED ?? "false",
          required: false,
        },
        ALLOW_TEST_AUTH: {
          value: process.env.ALLOW_TEST_AUTH ?? "false",
          required: false,
        },
        DEMO_PASSWORD: {
          value: process.env.DEMO_PASSWORD ?? "demo-password-123",
          required: false,
        },
      },
    },
  },
  triggers: {
    "complete-groups": {
      type: "schedule",
      function: "api",
      cron: "0 * * * *",
      functionPath: "/api/jobs/complete-groups",
    },
    "daily-digest": {
      type: "schedule",
      function: "api",
      cron: "0 12 * * *",
      functionPath: "/api/notifications/run-daily-digest",
    },
  },
  branch: (branch) => {
    if (branch.isDefault) {
      return {};
    }
    if (!branch.exists) {
      return { ttl: "7d" };
    }
    return {};
  },
});
