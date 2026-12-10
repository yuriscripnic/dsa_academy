from pydantic import BaseModel


class TutorChatRequest(BaseModel):
    problem_slug: str
    message: str
    code: str = ""
