from datetime import date
from decimal import Decimal
from typing import Annotated, Literal
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, model_validator

Amount = Annotated[Decimal, Field(ge=0, max_digits=16, decimal_places=4, allow_inf_nan=False)]
Positive = Annotated[Decimal, Field(gt=0, max_digits=16, decimal_places=4, allow_inf_nan=False)]
Key = Annotated[str, Field(min_length=8, max_length=128, pattern=r'^[A-Za-z0-9_.:-]+$')]
Unit = Literal['piece', 'packet', 'kg', 'L']

class Model(BaseModel):
    model_config = ConfigDict(extra='forbid', str_strip_whitespace=True)

class Chat(Model):
    message: str = Field(min_length=1, max_length=4000)
    language: Literal['auto','en','ur','roman_ur'] = 'auto'
    idempotency_key: Key

class Product(Model):
    name: str = Field(min_length=1, max_length=160)
    aliases: list[Annotated[str, Field(min_length=1, max_length=160)]] = Field(default_factory=list, max_length=30)
    category: str | None = Field(None, max_length=80)
    brand: str | None = Field(None, max_length=80)
    base_unit: Unit
    pack_size: Positive | None = None
    selling_price: Amount | None = None
    low_stock_threshold: Amount = Decimal('5')

class ProductEdit(Model):
    name: str | None = Field(None, min_length=1, max_length=160)
    aliases: list[Annotated[str, Field(min_length=1, max_length=160)]] | None = Field(None, max_length=30)
    category: str | None = Field(None, max_length=80)
    brand: str | None = Field(None, max_length=80)
    selling_price: Amount | None = None
    low_stock_threshold: Amount | None = None

class SaleItem(Model):
    product_id: UUID | None = None
    name: str | None = Field(None, min_length=1, max_length=160)
    quantity: Positive
    unit: str = Field(min_length=1, max_length=30)
    unit_price: Amount | None = None

class Sale(Model):
    items: list[SaleItem] = Field(min_length=1, max_length=50)

class Adjustment(Model):
    product_id: UUID | None = None
    name: str | None = Field(None, min_length=1, max_length=160)
    mode: Literal['add','remove','set','price']
    quantity: Amount | None = None
    unit: str | None = Field(None, max_length=30)
    selling_price: Amount | None = None
    reason: str = Field(min_length=3, max_length=300)
    @model_validator(mode='after')
    def valid(self):
        if self.mode == 'price' and self.selling_price is None: raise ValueError('selling_price required')
        if self.mode != 'price' and (self.quantity is None or not self.unit): raise ValueError('quantity and unit required')
        return self

class BillItem(Model):
    raw_product_name: str | None = Field(None, max_length=160)
    product_id: UUID | None = None
    new_product: Product | None = None
    quantity: Positive | None = None
    received_quantity: Amount | None = None
    unit: str | None = Field(None, max_length=30)
    pack_size: Positive | None = None
    unit_rate: Amount | None = None
    line_total: Amount | None = None
    line_discount: Amount | None = None
    @model_validator(mode='after')
    def exclusive(self):
        if self.product_id and self.new_product: raise ValueError('Choose existing or new product')
        return self

class BillDraft(Model):
    supplier_name: str | None = Field(None, max_length=160)
    supplier_contact: str | None = Field(None, max_length=160)
    supplier_location: str | None = Field(None, max_length=160)
    invoice_number: str | None = Field(None, max_length=120)
    invoice_date: date | None = None
    declared_total: Amount | None = None
    subtotal: Amount | None = None
    discount: Amount | None = None
    tax: Amount | None = None
    other_charges: Amount | None = None
    extraction_warnings: list[Annotated[str, Field(max_length=500)]] = Field(default_factory=list, max_length=50)
    items: list[BillItem] = Field(default_factory=list, max_length=100)

class BillReview(BillDraft):
    version: int = Field(ge=1)

class Confirm(Model):
    version: int = Field(ge=1)
    all_items_received: bool = False
    acknowledge_financial_warnings: bool = False
    idempotency_key: Key

class ExtractionItem(Model):
    raw_product_name: str | None = None
    quantity: Positive | None = None
    unit: str | None = None
    pack_size: Positive | None = None
    unit_rate: Amount | None = None
    line_total: Amount | None = None
    line_discount: Amount | None = None

class Extraction(Model):
    supplier_name: str | None = None
    invoice_number: str | None = None
    invoice_date: date | None = None
    declared_total: Amount | None = None
    subtotal: Amount | None = None
    discount: Amount | None = None
    tax: Amount | None = None
    other_charges: Amount | None = None
    extraction_warnings: list[str] = Field(default_factory=list)
    items: list[ExtractionItem] = Field(default_factory=list, max_length=100)

class Transcript(Model):
    transcript: str = Field(max_length=4000)
    language: str | None = None
