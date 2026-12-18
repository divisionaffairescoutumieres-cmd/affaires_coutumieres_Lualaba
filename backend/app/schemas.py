from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"


class Base(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)


class NewsIn(Base):
    title: str = Field(min_length=3, max_length=200)
    summary: str = Field(default="", max_length=400)
    body: str = Field(min_length=3, max_length=10000)


class NewsOut(NewsIn):
    id: int
    published_at: str


class DocumentIn(Base):
    title: str = Field(min_length=3, max_length=200)
    category: str = Field(min_length=2, max_length=80)
    url: str = Field(pattern=r"^(https?://|/)\S+$", max_length=500)


class DocumentOut(DocumentIn):
    id: int
    published_at: str


class MediaUpdate(Base):
    title: str = Field(min_length=3, max_length=160)
    description: str = Field(default="", max_length=2000)


class MediaOut(MediaUpdate):
    id: int
    media_type: str
    url: str
    published_at: str


class ContactIn(Base):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(pattern=EMAIL_PATTERN, max_length=200)
    subject: str = Field(min_length=3, max_length=160)
    message: str = Field(min_length=10, max_length=4000)
    # Champ piège : invisible pour les personnes, rempli par les robots.
    website: str = Field(default="", max_length=200)


class MessageOut(Base):
    id: int
    name: str
    email: str
    subject: str
    message: str
    created_at: str


class AgentIn(Base):
    full_name: str = Field(min_length=3, max_length=160)
    grade: str = Field(min_length=2, max_length=100)
    level: Literal["province", "territoire", "antenne"]
    unit_name: str = Field(min_length=2, max_length=160)
    position: str = Field(default="", max_length=160)
    status: Literal["en_poste", "en_conge", "detache", "sorti"] = "en_poste"
    assigned_at: date | None = None
    is_public: bool = False


class AgentOut(AgentIn):
    id: int
    avatar_url: str | None = None
    created_at: str
    updated_at: str


class PublicAgentOut(Base):
    id: int
    full_name: str
    position: str
    avatar_url: str
    published_at: str


class PushKeys(Base):
    p256dh: str = Field(min_length=80, max_length=200, pattern=r"^[A-Za-z0-9_-]+={0,2}$")
    auth: str = Field(min_length=16, max_length=128, pattern=r"^[A-Za-z0-9_-]+={0,2}$")


class PushSubscriptionIn(Base):
    endpoint: str = Field(min_length=20, max_length=2048)
    keys: PushKeys


class PushUnsubscribeIn(Base):
    endpoint: str = Field(min_length=20, max_length=2048)
