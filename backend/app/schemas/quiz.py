"""Response models for the pattern quiz."""

from pydantic import BaseModel


class QuizOptionOut(BaseModel):
    text: str
    kind: str


class QuizQuestionOut(BaseModel):
    id: str
    pattern: str
    prompt: str
    options: list[QuizOptionOut]
    explanation: str
