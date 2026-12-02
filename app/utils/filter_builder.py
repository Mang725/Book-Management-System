from sqlalchemy import or_, null
from sqlalchemy.sql import ColumnElement

from app.models.models import Book, Category
from app.schemas.schemas import BookFilter, CategoryFilter


def build_book_conditions(filters: BookFilter) -> list[ColumnElement]:
	conditions = []
	
	# 1. 关键字搜索（针对书名、作者、ISBN 做 OR 模糊查询）
	if filters.keyword:
		search_pattern = f"%{filters.keyword}%"
		conditions.append(
			or_(
				Book.title.like(search_pattern),
				Book.author.like(search_pattern),
				Book.isbn.like(search_pattern)
			)
		)
	
	# 2. 精确匹配
	if filters.category_id is not None:
		conditions.append(Book.category_id == filters.category_id)
	
	# 3. 范围匹配
	if filters.price_min is not None:
		conditions.append(Book.price >= filters.price_min)
	if filters.price_max is not None:
		conditions.append(Book.price <= filters.price_max)
	if filters.stock_less_than is not None:
		conditions.append(Book.stock < filters.stock_less_than)
	
	return conditions

def build_category_conditions(filters: CategoryFilter) -> list[ColumnElement]:
	conditions = []
	
	# 1. 关键字搜索（针对 名称和描述 做 OR 模糊查询）
	if filters.keyword:
		search_pattern = f"%{filters.keyword}%"
		conditions.append(
			or_(
				Category.name.like(search_pattern),
				Category.description.like(search_pattern),
			)
		)
	
	# 2. 精确匹配
	if filters.name is not None:
		conditions.append(Category.name == filters.name)
	if filters.description is not None:
		if filters.description.lower() in ["null", "none"]:
			conditions.append(Category.description.is_(None))
		else:
			conditions.append(Category.description == filters.description)
	
	return conditions
