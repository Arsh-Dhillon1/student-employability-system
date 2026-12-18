from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class QuestionResponse(BaseModel):
    """Public question payload sent to students (never includes correct_index or explanation)."""
    id: int
    topic: str
    prompt: str
    options: list[str]


class QuestionCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    topic: str = Field(min_length=1, max_length=80)
    prompt: str = Field(min_length=1, max_length=2000)
    option_a: str = Field(min_length=1, max_length=255)
    option_b: str = Field(min_length=1, max_length=255)
    option_c: str = Field(min_length=1, max_length=255)
    option_d: str = Field(min_length=1, max_length=255)
    correct_index: int = Field(ge=0, le=3)
    explanation: str = Field(min_length=1, max_length=2000)


class QuestionCheckRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question_id: int = Field(ge=1)
    selected_index: int = Field(ge=0, le=3)


class QuestionCheckResponse(BaseModel):
    question_id: int
    is_correct: bool
    correct_index: int
    explanation: str


class AnswerSubmission(BaseModel):
    model_config = ConfigDict(extra="forbid")

    question_id: int = Field(ge=1)
    selected_index: int = Field(ge=0, le=3)


class AttemptCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    mode: str = Field(min_length=1, max_length=100)
    topic: str = Field(min_length=1, max_length=80)
    answers: list[AnswerSubmission] = Field(min_length=1, max_length=30)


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

    model_config = ConfigDict(from_attributes=True)


class BookmarkToggleResponse(BaseModel):
    company_slug: str
    bookmarked: bool
