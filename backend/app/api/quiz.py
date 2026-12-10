"""Pattern multiple-choice quiz."""

from fastapi import APIRouter, Depends

from app.api.deps import get_content
from app.content.registry import ContentRegistry
from app.schemas.quiz import QuizOptionOut, QuizQuestionOut

router = APIRouter(prefix="/api", tags=["quiz"])


@router.get("/quiz", response_model=list[QuizQuestionOut])
async def list_quiz(
    content: ContentRegistry = Depends(get_content),
) -> list[QuizQuestionOut]:
    return [
        QuizQuestionOut(
            id=question.id,
            pattern=question.pattern,
            prompt=question.prompt,
            options=[
                QuizOptionOut(text=option.text, kind=option.kind)
                for option in question.options
            ],
            explanation=question.explanation,
        )
        for question in content.quizzes()
    ]
