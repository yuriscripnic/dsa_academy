from pydantic import BaseModel


class HealthOut(BaseModel):
    status: str
    version: str


class ConfigOut(BaseModel):
    tutor_enabled: bool
    tutor_provider: str
    tutor_model: str
    app_version: str
