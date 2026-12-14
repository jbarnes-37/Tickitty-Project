from pydantic import BaseModel
from datetime import datetime
from typing import Optional

class TicketCreate(BaseModel):
    ticket_name: str
    ticket_pipeline: Optional[str] = None
    ticket_description: Optional[str] = None
    ticket_category: Optional[str] = None
    dso_practice_ticket: Optional[bool] = False

class TicketResponse(BaseModel):
    id: int
    user_id: Optional[int] = None
    ticket_name: str
    ticket_pipeline: Optional[str] = None
    ticket_description: Optional[str] = None
    ticket_category: Optional[str] = None
    dso_practice_ticket: bool
    created_at: datetime

    class Config:
        from_attributes = True

