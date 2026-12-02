from datetime import datetime

from pydantic import BaseModel, Field, ConfigDict
# =============== 通用条件过滤 Schemas ===============
# 匹配过滤条件（全部选填，组合使用）
class BookFilter(BaseModel):
	keyword: str | None = Field(None, description="通用模糊查询关键字")
	category_id: int | None = Field(None, description="按分类 ID 匹配")
	price_min: float | None = Field(None, ge=0, description="最低价格（包含）")
	price_max: float | None = Field(None, ge=0, description="最高价格（包含）")
	stock_less_than: int | None = Field(None, ge=0, description="库存低于该值")

class CategoryFilter(BaseModel):
	keyword: str | None = Field(None, description="通用模糊查询关键字")
	name: str | None = Field(None, description="按分类名称匹配")
	description: str | None = Field(None, description="按描述内容匹配")

# =============== 分类 Schema ===============
class CategoryCreate(BaseModel):
	name: str = Field(..., min_length=1, max_length=100)
	description: str | None = None

class CategoryUpdate(BaseModel):
	name: str | None = Field(None, min_length=1, max_length=100)
	description: str | None = None

class CategoryResponse(BaseModel):
	id: int
	name: str
	description: str | None = None
	created_at: datetime
	updated_at: datetime
	
	model_config = ConfigDict(from_attributes=True)

# =============== 图书 Schema ===============
class BookCreate(BaseModel):
	title: str = Field(..., min_length=1, max_length=200)
	author: str = Field(..., min_length=1, max_length=100)
	isbn: str = Field(..., min_length=1, max_length=20)
	price: float = Field(..., gt=0)
	stock: int = Field(default=0, ge=0)
	category_id: int | None = Field(None, gt=0)

class BookUpdate(BaseModel):
	title: str | None = Field(None, min_length=1, max_length=200)
	author: str | None = Field(None, min_length=1, max_length=100)
	isbn: str | None = Field(None, min_length=1, max_length=20)
	price: float | None = Field(None, gt=0)
	stock: int | None = Field(None, ge=0)
	category_id: int | None = Field(None, gt=0)

class BookResponse(BaseModel):
	id: int
	title: str
	author: str
	isbn: str
	price: float
	stock: int
	category_id: int | None = None
	created_at: datetime
	updated_at: datetime

	model_config = ConfigDict(from_attributes=True)

# =============== 连接查询 Schema ===============
class CategoryBase(BaseModel):
	id: int
	name: str
	description: str | None = None
	model_config = ConfigDict(from_attributes=True)


class BookBase(BaseModel):
	title: str
	author: str
	isbn: str
	model_config = ConfigDict(from_attributes=True)


class CategoryWithBooksResponse(CategoryBase):
	books: list[BookBase] = Field(default_factory=list)
	
class BookWithCategoryResponse(BookBase):
	category: CategoryBase | None = None

class FlatBookResponse(BaseModel):
	book_title: str
	book_price: float
	category_name: str | None = None

# =============== 批量操作 Schemas ===============
# 批量更新请求体
class BookBatchUpdateRequest(BaseModel):
	filters: BookFilter
	update_data: BookUpdate

class CategoryBatchUpdateRequest(BaseModel):
	filters: CategoryFilter
	update_data: CategoryUpdate

