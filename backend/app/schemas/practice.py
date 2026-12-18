from datetime import datetime
from pydantic import BaseModel, Field


class QuestionResponse(BaseModel):
    id: int
    topic: str
    prompt: str
    options: list[str]
    correct_index: int
    explanation: str


class AttemptCreate(BaseModel):
    mode: str
    topic: str
    total_questions: int = Field(ge=1)
    correct_answers: int = Field(ge=0)


class AttemptResponse(BaseModel):
    id: int
    mode: str
    topic: str
    total_questions: int
    correct_answers: int
    accuracy: int
    created_at: datetime


class TopicMasteryItem(BaseModel):
    topic: str
    accuracy: int
    attempts: int


class DashboardSummaryResponse(BaseModel):
    overall_accuracy: int
    questions_solved: int
    total_available_questions: int
    sessions_completed: int
    mock_tests_completed: int
    topic_mastery: list[TopicMasteryItem]
    recent_activity: list[AttemptResponse]


class RoadmapStepResponse(BaseModel):
    step_index: int
    title: str
    completed: bool

    model_config = {"from_attributes": True}


class BookmarkToggleResponse(BaseModel):
    company_slug: str
    bookmarked: bool
