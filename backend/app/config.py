from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(".env", "../.env.local"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"  # development | staging | production | test
    app_name: str = "Amigo Secreto"
    api_prefix: str = "/api"
    cors_origins: str = "http://localhost:5188,http://127.0.0.1:5188"

    database_url: str = "sqlite:///./amigo_secreto.db"
    # Neon unpooled URL preferred for long-lived SQLAlchemy connections when set
    database_url_unpooled: str | None = None

    supabase_url: str = ""
    supabase_anon_key: str = ""
    supabase_service_role_key: str = ""
    supabase_jwt_secret: str = "dev-jwt-secret-change-me"

    resend_api_key: str = ""
    email_from: str = "Amigo Secreto <noreply@amigosecreto.local>"
    frontend_url: str = "http://localhost:5188"

    enable_test_seed: bool = False
    demo_password: str = "demo-password-123"

    # Protects cron/job endpoints (complete-groups, daily digest)
    job_secret: str = "dev-job-secret-change-me"

    # Simple in-memory rate limit (requests per minute per client key)
    rate_limit_per_minute: int = 120

    # When true (tests/dev without Supabase), accept Bearer test:<user_id>
    allow_test_auth: bool = False

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    @property
    def seed_enabled(self) -> bool:
        return self.enable_test_seed and not self.is_production


@lru_cache
def get_settings() -> Settings:
    return Settings()
