from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import contains_eager, joinedload

from app.database import get_db
from app.dependencies.pagination import PaginationParams
from app.models.models import Book, Category
from app.schemas.common import PageResponse
from app.schemas.schemas import CategoryWithBooksResponse, BookWithCategoryResponse, FlatBookResponse
from app.utils.pagination import paginate

router = APIRouter(prefix="/book_and_category_with_pagination", tags=["书与分类（联查）+ 分页"])

# =============== Category-books-连接查询 ===============
# 1. Category 内连接
@router.get("/CategoryWithBooks/inner", response_model=PageResponse[CategoryWithBooksResponse], summary="Category 内连接")
async def router_get_inner_categories(
	params: PaginationParams = Depends(),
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
	stmt = select(Category).where(Category.books.any()).order_by(Category.id.desc())
	result = await paginate(db, stmt, params)
	return result

# 2. Category 左外连接
@router.get("/CategoryWithBooks/left", response_model=PageResponse[CategoryWithBooksResponse], summary="Category 左外连接")
async def router_get_left_categories(
	params: PaginationParams = Depends(),
	db: AsyncSession = Depends(get_db)
):
	"""左外连接：查询所有分类及其书籍列表（包含没有图书的分类）"""
	# 方案一：模型层lazy=selectin
	# 优点：不会导致行膨胀，大数据量表现更好
	# 缺点：2条SQL
	stmt = select(Category).order_by(Category.id.desc())
	result = await paginate(db, stmt, params)
	return result


	# 方案二：joinedload() + unique()  -- 一对多场景导致行膨胀，必须unique()
	# 优点：1条SQL，自动生成LEFT JOIN
	# 缺点：无法使用where()筛选条件，对大数据量有性能缺陷(笛卡尔积)
	# stmt = (
	# 	select(Category)
	# 	.options(joinedload(Category.books))
	# )
	# result = await paginate(db, stmt, params)
	# return result

	# 方案三：join(...,isouter=True) + contains_eager()  -- 一对多场景导致行膨胀，必须unique()
	# 优点：1条SQL，可以使用where()筛选条件
	# 缺点：对大数据量有性能缺陷(笛卡尔积)
	# stmt = (
	# 	select(Category)
	# 	.join(Category.books,isouter=True)
	# 	.options(contains_eager(Category.books))
	# )
	# result = await paginate(db, stmt, params)
	# return result

# =============== Book-category-连接查询 ===============
# 1. Book 内连接
@router.get("/BookWithCategory/inner", response_model=PageResponse[BookWithCategoryResponse], summary="Book 内连接")
async def router_get_inner_categories(
	params: PaginationParams = Depends(),
	db: AsyncSession = Depends(get_db)
):
	stmt = (
		select(Book)
		.join(Book.category)
		.options(contains_eager(Book.category))
		.order_by(Book.isbn.desc())
	)
	result = await paginate(db, stmt, params)
	return result

# 2. Book 左外连接
@router.get("/BookWithCategory/left", response_model=PageResponse[BookWithCategoryResponse], summary="Book 左外连接")
async def router_get_left_categories(
	params: PaginationParams = Depends(),
	db: AsyncSession = Depends(get_db)
):
	stmt = (
		select(Book)
		.options(joinedload(Book.category))
		.order_by(Book.isbn.desc())
	)
	result = await paginate(db, stmt, params)
	return result

# =============== 自定义多列-连接查询 ===============
@router.get("/columns", response_model=PageResponse[FlatBookResponse], summary="自定义多列(价格降序)")
async def router_get_columns(
	params: PaginationParams = Depends(),
	db: AsyncSession = Depends(get_db)
):
	stmt = (
		select(
			Book.title.label("book_title"),
			Book.price.label("book_price"),
			Category.name.label("category_name")
		)
		.join(Book.category, isouter=True)
		.order_by(Book.price.desc())
	)
	result = await paginate(db, stmt, params, mapping=True)
	return result