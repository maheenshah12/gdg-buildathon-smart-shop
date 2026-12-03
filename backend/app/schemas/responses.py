"""Wire envelopes and stable dashboard/result schemas for OpenAPI clients."""
from decimal import Decimal
from typing import Any, Generic, Literal, TypeVar
from uuid import UUID
from pydantic import BaseModel,ConfigDict

T=TypeVar('T')

class Envelope(BaseModel,Generic[T]):
    success: bool
    status: Literal['completed','pending_review','confirmed','cancelled','clarification_required','error']
    action: str | None
    message: str
    data: T

class ErrorEnvelope(Envelope[dict[str,Any]]): pass

class ProductRecord(BaseModel):
    model_config=ConfigDict(extra='allow')
    id: UUID
    shop_id: UUID
    name: str
    normalized_name: str
    aliases: list[str]
    category: str | None
    brand: str | None
    base_unit: Literal['kg','L','piece','packet']
    pack_size: Decimal | None
    selling_price: Decimal | None
    created_at: str
    updated_at: str

class StockRecord(BaseModel):
    model_config=ConfigDict(extra='allow')
    id: UUID
    name: str
    base_unit: Literal['kg','L','piece','packet']
    quantity: Decimal
    average_cost: Decimal | None
    low_stock_threshold: Decimal
    selling_price: Decimal | None
    status: Literal['in_stock','low_stock','out_of_stock']

class SalesReport(BaseModel):
    start: str
    end: str
    currency: Literal['PKR']
    records: list[dict[str,Any]]
    page: int
    page_size: int
    total_records: int
    revenue: Decimal
    transaction_count: int
    quantities_by_unit: dict[str,Decimal]
    estimated_gross_profit_known_costs: Decimal | None
    cost_coverage: dict[str,Any]
    top_products: list[dict[str,Any]]
    daily_revenue: list[dict[str,Any]]

class ComparisonReport(BaseModel):
    start: str
    end: str
    historical_only: Literal[True]
    quantity_basis: str
    price_basis: str
    products: list[dict[str,Any]]
    basket_quantities: dict[str,Decimal]
    basket: list[dict[str,Any]]
    common_product_count: int
    observed_product_count: int
    best_historical_supplier: str | None
    potential_basket_savings: Decimal | None
    limitation: str

class ReorderItem(BaseModel):
    product_id: UUID
    name: str
    unit: str
    current_stock: Decimal
    observed_days: int
    average_daily_sales: Decimal
    days_remaining: Decimal | None
    target_stock: Decimal
    reorder_quantity: Decimal
    urgency: Literal['critical','high','medium','low']
    historical_supplier: dict[str,Any] | None
    estimated_cost: Decimal | None
    limitation: str

class ReorderReport(BaseModel):
    lookback_days: int
    coverage_days: int
    safety_stock_days: int
    products: list[ReorderItem]

class BillRecord(BaseModel):
    model_config=ConfigDict(extra='allow')
    id: UUID
    shop_id: UUID
    status: Literal['pending_review','confirmed','cancelled']
    version: int
    document: dict[str,Any]

class AgentResponse(Envelope[dict[str,Any]]):
    transcript: str | None = None
    language: str | None = None
    replayed: bool | None = None

class HealthRecord(BaseModel):
    service: str
    alive: bool

class ShopRecord(BaseModel):
    id: UUID
    owner_id: UUID
    name: str
    location: str | None
    preferred_language: str
    created_at: str
    updated_at: str

class MeRecord(BaseModel):
    user_id: UUID
    shop: ShopRecord

class ActionRecord(BaseModel):
    id: UUID
    shop_id: UUID
    user_id: UUID
    input_source: str
    intent: str | None
    tool_name: str
    status: str
    response_message: str
    result_data: dict[str,Any]
    created_at: str

class BillPage(BaseModel):
    records: list[BillRecord]
    total_records: int
    page: int
    page_size: int

class ReceiptItem(BaseModel):
    product_id: UUID
    received: Decimal
    remaining_stock: Decimal
    average_cost: Decimal | None

class BillConfirmation(BaseModel):
    bill_id: UUID
    status: Literal['confirmed']
    items: list[ReceiptItem]
    flags: list[dict[str,Any]]
    cost_uncertain: bool
