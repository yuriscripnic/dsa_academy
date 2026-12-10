from typing import Literal

from pydantic import BaseModel


class TutorChatRequest(BaseModel):
    problem_slug: str
    message: str
    code: str = ""
    mode: Literal["chat", "debrief"] = "chat"
    attempt_id: int | None = None
