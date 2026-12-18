from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.database import get_db
from app.models.practice import Question, PracticeAttempt
from app.models.user import User
from app.schemas.practice import (
    AttemptCreate,
    AttemptResponse,
    DashboardSummaryResponse,
    QuestionResponse,
    TopicMasteryItem,
)

router = APIRouter(prefix="/practice", tags=["Practice"])

DEFAULT_TOPICS = [
    "Data Structures",
    "Algorithms",
    "Operating Systems",
    "DBMS",
    "System Design",
    "Aptitude",
]


def _to_question_response(q: Question) -> QuestionResponse:
    return QuestionResponse(
        id=q.id,
        topic=q.topic,
        prompt=q.prompt,
        options=[q.option_a, q.option_b, q.option_c, q.option_d],
        correct_index=q.correct_index,
        explanation=q.explanation,
    )


def _to_attempt_response(a: PracticeAttempt) -> AttemptResponse:
    accuracy = round((a.correct_answers / a.total_questions) * 100) if a.total_questions > 0 else 0
    return AttemptResponse(
        id=a.id,
        mode=a.mode,
        topic=a.topic,
        total_questions=a.total_questions,
        correct_answers=a.correct_answers,
        accuracy=accuracy,
        created_at=a.created_at,
    )


@router.get("/questions", response_model=list[QuestionResponse])
def list_questions(
    topic: str | None = Query(default=None),
    limit: int = Query(default=5, ge=1, le=30),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(Question)
    if topic and topic.lower() not in ("all", "general", "mixed"):
        query = query.filter(Question.topic.ilike(topic.strip()))

    questions = query.order_by(Question.id.asc()).limit(limit).all()
    if not questions and topic:
        questions = db.query(Question).order_by(Question.id.asc()).limit(limit).all()

    return [_to_question_response(q) for q in questions]


@router.post("/attempts", response_model=AttemptResponse)
def create_attempt(
    data: AttemptCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if data.correct_answers > data.total_questions:
        raise HTTPException(
            status_code=400,
            detail="correct_answers cannot exceed total_questions",
        )

    attempt = PracticeAttempt(
        user_id=current_user.id,
        mode=data.mode.strip(),
        topic=data.topic.strip(),
        total_questions=data.total_questions,
        correct_answers=data.correct_answers,
    )
    db.add(attempt)
    db.commit()
    db.refresh(attempt)
    return _to_attempt_response(attempt)


@router.get("/summary", response_model=DashboardSummaryResponse)
def get_practice_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    attempts = (
        db.query(PracticeAttempt)
        .filter(PracticeAttempt.user_id == current_user.id)
        .order_by(PracticeAttempt.id.desc())
        .all()
    )
    total_available = db.query(Question).count()

    total_answered = sum(a.total_questions for a in attempts)
    total_correct = sum(a.correct_answers for a in attempts)
    overall_accuracy = round((total_correct / total_answered) * 100) if total_answered > 0 else 0
    mock_tests_completed = sum(1 for a in attempts if "mock" in a.mode.lower())

    topic_mastery: list[TopicMasteryItem] = []
    for topic in DEFAULT_TOPICS:
        topic_attempts = [a for a in attempts if a.topic.lower() == topic.lower()]
        t_answered = sum(a.total_questions for a in topic_attempts)
        t_correct = sum(a.correct_answers for a in topic_attempts)
        t_accuracy = round((t_correct / t_answered) * 100) if t_answered > 0 else 0
        topic_mastery.append(
            TopicMasteryItem(
                topic=topic,
                accuracy=t_accuracy,
                attempts=len(topic_attempts),
            )
        )

    return DashboardSummaryResponse(
        overall_accuracy=overall_accuracy,
        questions_solved=total_answered,
        total_available_questions=total_available,
        sessions_completed=len(attempts),
        mock_tests_completed=mock_tests_completed,
        topic_mastery=topic_mastery,
        recent_activity=[_to_attempt_response(a) for a in attempts[:5]],
    )
