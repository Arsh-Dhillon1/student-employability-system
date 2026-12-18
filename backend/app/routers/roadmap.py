from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.auth import get_current_user
from app.core.database import get_db
from app.models.practice import RoadmapStep
from app.models.user import User
from app.schemas.practice import RoadmapStepResponse

router = APIRouter(prefix="/roadmap", tags=["Roadmap"])

DEFAULT_ROADMAP_STEPS = [
    (0, "Pick a few target companies"),
    (1, "Review the fundamentals"),
    (2, "Practise with feedback"),
    (3, "Reflect and prepare for interviews"),
]


def ensure_default_steps(
    db: Session,
    user_id: int,
    commit: bool = True,
) -> list[RoadmapStep]:
    steps = (
        db.query(RoadmapStep)
        .filter(RoadmapStep.user_id == user_id)
        .order_by(RoadmapStep.step_index.asc())
        .all()
    )
    if not steps:
        for index, title in DEFAULT_ROADMAP_STEPS:
            db.add(RoadmapStep(user_id=user_id, step_index=index, title=title, completed=False))
        if commit:
            db.commit()
        else:
            db.flush()
        steps = (
            db.query(RoadmapStep)
            .filter(RoadmapStep.user_id == user_id)
            .order_by(RoadmapStep.step_index.asc())
            .all()
        )
    return steps


@router.get("/", response_model=list[RoadmapStepResponse])
def get_roadmap(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return ensure_default_steps(db, current_user.id)


@router.put("/{step_index}", response_model=RoadmapStepResponse)
def toggle_roadmap_step(
    step_index: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    ensure_default_steps(db, current_user.id)
    step = (
        db.query(RoadmapStep)
        .filter(RoadmapStep.user_id == current_user.id, RoadmapStep.step_index == step_index)
        .first()
    )
    if not step:
        raise HTTPException(status_code=404, detail="Roadmap step not found")

    step.completed = not step.completed
    db.commit()
    db.refresh(step)
    return step
