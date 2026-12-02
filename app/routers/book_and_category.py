from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import contains_eager, joinedload, selectinload

from app.database import get_db
from app.models.models import Book, Category
from app.schemas.schemas import CategoryWithBooksResponse, BookWithCategoryResponse, FlatBookResponse

router = APIRouter(prefix = "/book_and_category", tags = ["书与分类（联查）"])

# =============== Category-books-连接查询 ===============
# 1. Category 内连接
@router.get("/CategoryWithBooks/inner", response_model=list[CategoryWithBooksResponse], summary="Category 内连接")
async def router_get_inner_categories(
	db: AsyncSession = Depends(get_db)
):
	"""内连接：只查询有图书的分类及其书籍列表（把没有图书的分类过滤掉）"""
	# 方案一：使用 join() + contain_eager() + unique()  -- 1条SQL，纯手动档，用来优化性能(SQL请求过多时)
	# stmt = (
	# 	select(Category)
	# 	.join(Category.books)
	# 	.options(contains_eager(Category.books))
	# )
	# result = await db.execute(stmt)
	# categories = result.scalars().unique().all()
	# return categories
	
	# 方案二：模型层lazy=selectin + 使用ORM专属any()方法过滤  -- 2条SQL，最优雅，官方推荐
	stmt = select(Category).where(Category.books.any())
	result = await db.execute(stmt)
	categories = result.scalars().all()
	return categories

# 2. Category 左外连接
@router.get("/CategoryWithBooks/left", response_model=list[CategoryWithBooksResponse], summary="Category 左外连接")
async def router_get_left_categories(
	db: AsyncSession = Depends(get_db)
):
	"""左外连接：查询所有分类及其书籍列表（包含没有图书的分类）"""
	# 方案一：模型层lazy=selectin
	# 优点：不会导致行膨胀，大数据量表现更好
	# 缺点：2条SQL
	stmt = select(Category)
	result = await db.execute(stmt)
	categories = result.scalars().all()
	return categories
	
	# 方案二：joinedload() + unique()  -- 一对多场景导致行膨胀，必须unique()
	# 优点：1条SQL，自动生成LEFT JOIN
	# 缺点：无法使用where()筛选条件，对大数据量有性能缺陷(笛卡尔积)
	# stmt = (
	# 	select(Category)
	# 	.options(joinedload(Category.books))
	# )
	# result = await db.execute(stmt)
	# categories = result.scalars().unique().all()
	# return categories
	
	# 方案三：join(...,isouter=True) + contains_eager()  -- 一对多场景导致行膨胀，必须unique()
	# 优点：1条SQL，可以使用where()筛选条件
	# 缺点：对大数据量有性能缺陷(笛卡尔积)
	# stmt = (
	# 	select(Category)
	# 	.join(Category.books,isouter=True)
	# 	.options(contains_eager(Category.books))
	# )
	# result = await db.execute(stmt)
	# categories = result.scalars().unique().all()
	# return categories

# =============== Book-category-连接查询 ===============
# 1. Book 内连接
@router.get("/BookWithCategory/inner", response_model=list[BookWithCategoryResponse], summary="Book 内连接")
async def router_get_inner_categories(
	db: AsyncSession = Depends(get_db)
):
	stmt = (
		select(Book)
		.join(Book.category)
		.options(contains_eager(Book.category))
	)
	result = await db.execute(stmt)
	books = result.scalars().all()
	return books

# 2. Book 左外连接
@router.get("/BookWithCategory/left", response_model=list[BookWithCategoryResponse], summary="Book 左外连接")
async def router_get_left_categories(
	db: AsyncSession = Depends(get_db)
):
	stmt = (
		select(Book)
		.options(joinedload(Book.category))
	)
	result = await db.execute(stmt)
	books = result.scalars().all()
	return books

# =============== 自定义多列-连接查询 ===============
@router.get("/columns", response_model=list[FlatBookResponse], summary="自定义多列")
async def router_get_columns(
	db: AsyncSession = Depends(get_db)
):
	stmt = (
		select(
			Book.title.label("book_title"),
			Book.price.label("book_price"),
			Category.name.label("category_name"))
		.join(Book.category,isouter=True)
	)
	result = await db.execute(stmt)
	response = result.mappings().all()
	return response