"""Base des schémas Pydantic : JSON en camelCase (comme le front React), Python en snake_case."""
from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel


class Schema(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)


class Reason(Schema):
    """Motif obligatoire des actions sensibles."""
    reason: str


class Message(Schema):
    detail: str
