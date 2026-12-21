from datetime import date, datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import Field, model_validator

from app.core.money import Amount, BasisPoints, CurrencyCode
from app.core.schemas import Schema

Category = Literal["terrain", "vehicule", "bien_durable", "bien_courant"]
FieldType = Literal["text", "number", "amount", "date", "boolean", "select", "geo", "file"]
Frequency = Literal["daily", "weekly", "biweekly", "monthly"]
CountryCode = Field(pattern="^[A-Z]{2}$")


class ReasonMixin(Schema):
    reason: str | None = Field(None, max_length=500, description="Motif de la modification (historisé)")


class CurrencyIO(Schema):
    code: CurrencyCode
    name: str = Field(max_length=60)
    minor_units: int = Field(0, ge=0, le=3)


class CountryIn(ReasonMixin):
    code: str = CountryCode
    name: str = Field(max_length=80)
    dial_code: str = Field(pattern=r"^\+[0-9]{1,4}$")
    currency_code: CurrencyCode
    timezone: str = Field(max_length=40)
    hosting: str = Field(max_length=120)
    active: bool = True


class CountryPatch(ReasonMixin):
    name: str | None = None
    dial_code: str | None = Field(None, pattern=r"^\+[0-9]{1,4}$")
    currency_code: CurrencyCode | None = None
    timezone: str | None = None
    hosting: str | None = None
    active: bool | None = None


class CountryOut(Schema):
    code: str
    name: str
    dial_code: str
    currency_code: str
    timezone: str
    hosting: str
    active: bool


class CompanyIn(ReasonMixin):
    country_code: str = CountryCode
    name: str = Field(max_length=160)
    legal_id: str | None = None
    address: str | None = None


class CompanyOut(Schema):
    id: UUID
    country_code: str
    name: str
    legal_id: str | None
    address: str | None


class ModuleOut(Schema):
    country_code: str
    module: str
    active: bool
    since: datetime


class ModuleToggle(Schema):
    active: bool
    reason: str = Field(min_length=3, max_length=500)


class FieldIn(Schema):
    key: str = Field(pattern="^[a-z][a-z0-9_]{0,59}$")
    label: str = Field(max_length=120)
    field_type: FieldType
    required: bool = False
    options: list[str] | None = None
    position: int = 0

    @model_validator(mode="after")
    def select_needs_options(self) -> "FieldIn":
        if self.field_type == "select" and not self.options:
            raise ValueError("Un champ « liste » doit avoir des valeurs possibles.")
        return self


class FieldOut(FieldIn):
    id: UUID


class ArticleTypeIn(ReasonMixin):
    code: str = Field(pattern="^[a-z][a-z0-9_]{1,39}$")
    label: str = Field(max_length=120)
    category: Category
    unique_item: bool = False
    transferable: bool = True
    fields: list[FieldIn] = []

    @model_validator(mode="after")
    def distinct_keys(self) -> "ArticleTypeIn":
        keys = [f.key for f in self.fields]
        if len(keys) != len(set(keys)):
            raise ValueError("Deux champs ont la même clé.")
        if self.category == "terrain" and self.transferable:
            self.transferable = False  # règle CAT : un terrain ne se transfère pas
        return self


class ArticleTypePatch(ReasonMixin):
    label: str | None = None
    active: bool | None = None
    fields: list[FieldIn] | None = Field(None, description="Remplace la liste complète (ordre = position)")


class ArticleTypeOut(Schema):
    id: UUID
    code: str
    label: str
    category: str
    unique_item: bool
    transferable: bool
    active: bool
    fields: list[FieldOut]


class PaymentPlanIn(ReasonMixin):
    article_type_id: UUID
    country_code: str = CountryCode
    label: str = Field(max_length=120)
    currency: CurrencyCode = "XOF"
    price_min: Amount
    price_max: Amount
    min_down_payment_bp: BasisPoints
    durations: list[int] = Field(min_length=1)
    frequency: Frequency = "monthly"
    fees_bp: BasisPoints = 0
    late_penalty_bp: BasisPoints = 0

    @model_validator(mode="after")
    def coherent(self) -> "PaymentPlanIn":
        if self.price_max <= self.price_min:
            raise ValueError("Le prix maximum doit dépasser le prix minimum.")
        if any(d <= 0 or d > 600 for d in self.durations):
            raise ValueError("Chaque durée doit être comprise entre 1 et 600 termes.")
        self.durations = sorted(set(self.durations))
        return self


class PaymentPlanPatch(ReasonMixin):
    label: str | None = None
    price_min: Amount | None = None
    price_max: Amount | None = None
    min_down_payment_bp: BasisPoints | None = None
    durations: list[int] | None = None
    frequency: Frequency | None = None
    fees_bp: BasisPoints | None = None
    late_penalty_bp: BasisPoints | None = None


class PaymentPlanOut(Schema):
    id: UUID
    plan_key: UUID
    version: int
    article_type_id: UUID
    country_code: str
    label: str
    currency: str
    price_min: int
    price_max: int
    min_down_payment_bp: int
    durations: list[int]
    frequency: str
    fees_bp: int
    late_penalty_bp: int
    valid_from: datetime
    valid_to: datetime | None


class PlanSaved(Schema):
    plan: PaymentPlanOut
    gaps: list[tuple[int, int]] = Field(description="Tranches de prix non couvertes [min, max[ (avertissement)")


class Coverage(Schema):
    segments: list[tuple[int, int]]
    gaps: list[tuple[int, int]]


class SimulationIn(Schema):
    article_type_id: UUID
    country_code: str = CountryCode
    price: Amount


class ThresholdIn(ReasonMixin):
    key: str = Field(pattern="^[a-z][a-z0-9_.]{1,59}$")
    country_code: str = CountryCode
    article_type_id: UUID | None = None
    value: int = Field(ge=0)
    unit: Literal["amount", "bp", "count", "days"]
    label: str = Field(max_length=160)


class ThresholdPatch(ReasonMixin):
    value: int | None = Field(None, ge=0)
    label: str | None = None


class ThresholdOut(Schema):
    id: UUID
    key: str
    country_code: str
    article_type_id: UUID | None
    value: int
    unit: str
    label: str


class DocumentTemplateIn(ReasonMixin):
    code: str = Field(pattern="^[a-z][a-z0-9_.]{1,59}$")
    country_code: str | None = Field(None, pattern="^[A-Z]{2}$")
    kind: Literal["document", "receipt", "notification"]
    channel: Literal["pdf", "sms", "whatsapp", "email", "app"]
    subject: str | None = None
    body: str = Field(min_length=1)


class DocumentTemplatePatch(ReasonMixin):
    subject: str | None = None
    body: str | None = None


class DocumentTemplateOut(Schema):
    id: UUID
    code: str
    country_code: str | None
    kind: str
    channel: str
    subject: str | None
    body: str
    version: int


class PreviewIn(Schema):
    variables: dict[str, Any] = {}


class Step(Schema):
    role: str = Field(pattern="^[a-z][a-z0-9_]{1,39}$")
    label: str = Field(max_length=80)


class CircuitIn(ReasonMixin):
    steps: list[Step] = Field(min_length=1)
    distinct_actors: bool = True


class CircuitOut(Schema):
    id: UUID
    country_code: str
    object_type: str
    steps: list[Step]
    distinct_actors: bool


class ConfigVersionOut(Schema):
    id: int
    entity: str
    entity_id: str
    country_code: str | None
    before: dict[str, Any] | None
    after: dict[str, Any] | None
    changed_by_label: str | None
    reason: str | None
    changed_at: datetime


class SnapshotOut(Schema):
    country: str
    version: str
    signature: str
    generated_at: datetime
    data: dict[str, Any]
    from_cache: bool = False


class KpiIn(Schema):
    country_code: str = CountryCode
    kpi: str = Field(pattern="^[a-z][a-z0-9_]{1,59}$")
    period: date
    value: int
    unit: Literal["amount", "count", "bp"] = "amount"


class KpiRow(Schema):
    kpi: str
    period: date
    unit: str
    by_country: dict[str, int]
    total: int


class IntegrationSecretIn(ReasonMixin):
    country_code: str = CountryCode
    provider: str = Field(max_length=40, description="mobile_money, sms, whatsapp, email, webhook")
    secret_key: str = Field(max_length=100, description="Clé identifiant le secret")
    secret_value: str = Field(min_length=1, description="Valeur du secret")
    active: bool = True
    notes: str | None = None


class IntegrationSecretOut(Schema):
    id: UUID
    country_code: str
    provider: str
    secret_key: str
    secret_value: str
    active: bool
    notes: str | None
    created_at: datetime
    updated_at: datetime
