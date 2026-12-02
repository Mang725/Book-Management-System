from typing import cast
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import CursorResult, select, update, delete
from sqlalchemy.ext.asyncio import AsyncSession
from starlette import status

from app.database import get_db
from app.dependencies.pagination import PaginationParams
from app.models.models import Category, Book
from app.schemas.common import PageResponse
from app.schemas.schemas import BookCreate, BookResponse, BookUpdate, BookBatchUpdateRequest, BookFilter
from app.utils.filter_builder import build_book_conditions
from app.utils.pagination import paginate

router = APIRouter(prefix = "/book", tags = ["图书管理"])

# =============== 创建图书（POST） ===============
@router.post("/", response_model = BookResponse, summary = "创建图书")
async def router_post_book(
	book_data: BookCreate,
	db: AsyncSession = Depends(get_db),
):
	"""创建新图书"""
	# 验证分类是否存在
	if book_data.category_id is not None:
		category_existing = await db.execute(
			select(Category).where(Category.id == book_data.category_id)
		)
		category_result = category_existing.scalar_one_or_none()
		if not category_result:
			raise HTTPException(
				status_code = status.HTTP_400_BAD_REQUEST,
				detail = f"分类 ID：{book_data.category_id} 不存在"
			)
	
	# 检查 ISBN 是否已存在
	isbn_existing = await db.execute(
		select(Book).where(Book.isbn == book_data.isbn)
	)
	isbn_result = isbn_existing.scalar_one_or_none()
	if isbn_result:
		raise HTTPException(
			status_code = status.HTTP_400_BAD_REQUEST,
			detail = "ISBN 已存在"
		)
	
	# 创建新图书对象
	new_book = Book(
		title = book_data.title,
		author = book_data.author,
		isbn = book_data.isbn,
		price = book_data.price,
		stock = book_data.stock,
		category_id = book_data.category_id,
	)
	
	db.add(new_book)
	await db.flush()
	await db.refresh(new_book)
	return new_book

# =============== 查询所有图书（GET） ===============
@router.get("/", response_model = PageResponse[BookResponse], summary = "查询所有图书")
async def router_get_books(
	mode: int | None = Query(None,ge=0,le=2),
	is_desc: bool | None = Query(True),
	filters: BookFilter = Depends(),
	params: PaginationParams = Depends(),
	db: AsyncSession = Depends(get_db),
):
	"""获取所有图书列表"""
	stmt = select(Book)
	conditions = build_book_conditions(filters)
	if conditions:
		stmt = stmt.where(*conditions)
	if mode is not None:
		if mode == 0:
			col = Book.id
		elif mode == 1:
			col = Book.price
		elif mode == 2:
			col = Book.stock
		if is_desc:
			stmt = stmt.order_by(col.desc())
		else:
			stmt = stmt.order_by(col.asc())
	# 分页前必须确保排序，否则可能断页
	else:
		stmt = stmt.order_by(Book.id.desc())
	result = await paginate(db, stmt, params)
	return result

# =============== 批量处理 ===============

# =============== 批量创建图书（POST） ===============
@router.post("/batch-add", response_model=list[BookResponse], summary="批量创建图书", tags=["图书管理(批量)"])
async def router_post_book_batch(
	books_data: list[BookCreate],
	db: AsyncSession = Depends(get_db),
):
	if not books_data:
		raise HTTPException(status_code=400, detail="请求数据不能为空")
	"""批量创建新图书"""
	# 提取参数中的category_id和isbn
	category_ids = {book.category_id for book in books_data if book.category_id is not None}  # 集合推导式，一键去重
	isbns = [book.isbn for book in books_data]  # 列表推导式
	
	# 判断分类是否不存在
	if category_ids:
		stmt_cat = select(Category.id).where(Category.id.in_(category_ids))
		result_cat = await db.execute(stmt_cat)
		existing_cat_ids = set(result_cat.scalars().all())
		
		missing_cats = category_ids - existing_cat_ids
		if missing_cats:
			raise HTTPException(
				status_code=status.HTTP_400_BAD_REQUEST,
				detail=f"分类 ID：{list(missing_cats)} 不存在"
			)
		
	# 判断ISBN是否重复
	# 3.1 先检查请求体内部有没有自己传重复的 ISBN
	if len(isbns) != len(set(isbns)):  # 和去重后的自己做长度比对，不同则重复
		raise HTTPException(
			status_code=status.HTTP_400_BAD_REQUEST,
			detail="请求的数据中存在重复的 ISBN"
		)
	
	# 3.2 再查数据库里有没有相同的 ISBN
	stmt_isbn = select(Book.isbn).where(Book.isbn.in_(isbns))
	result_isbn = await db.execute(stmt_isbn)
	existing_isbns = set(result_isbn.scalars().all())
	
	duplicated_isbns = set(isbns) & existing_isbns
	if duplicated_isbns:
		raise HTTPException(
			status_code=status.HTTP_400_BAD_REQUEST,
			detail=f"以下 ISBN 已存在：{list(duplicated_isbns)}"
		)
	
	db_books = [Book(**book_data.model_dump()) for book_data in books_data]
	
	db.add_all(db_books)
	await db.flush()
	
	# refresh()只支持返回单个ORM对象，这里为了避免循环，选择再做一次查询
	added_ids = [book.id for book in db_books]
	stmt = select(Book).where(Book.id.in_(added_ids))
	result = await db.execute(stmt)
	return result.scalars().all()

# =============== 批量更新图书（PUT/PATCH） ===============
@router.patch("/batch-update", summary="批量更新图书", tags=["图书管理(批量)"])
async def router_patch_book_batch(
	req_data: BookBatchUpdateRequest,
	db: AsyncSession = Depends(get_db),
):
	"""批量更新图书信息"""
	# 提取过滤信息
	filters = req_data.filters
	update_data = req_data.update_data.model_dump(exclude_unset=True)
	
	if not update_data:
		raise HTTPException(
			status_code=status.HTTP_400_BAD_REQUEST,
			detail="没有提供需要更新的字段"
		)
	
	conditions = build_book_conditions(req_data.filters)
	if not conditions:
		raise HTTPException(status_code=400, detail="必须提供至少一个过滤条件，禁止全表更新")
	
	stmt = update(Book).values(**update_data).where(*conditions)
	
	result = await db.execute(stmt)
	affected_rows = cast(CursorResult, result).rowcount  # 类型转换，消除报错
	# 实际运行时：执行 UPDATE 或 DELETE 语句时，db.execute() 返回的确实是 CursorResult 对象，它拥有 rowcount 属性。
	# 类型提示层面：AsyncSession.execute() 方法的类型标注被统一声明为返回 Result，但在 SQLAlchemy 的源码中，rowcount 属性只定义在 CursorResult 这个子类上，Result 基类并未包含。
	
	return {
		"message": "批量更新成功",
		"affected_rows": affected_rows
	}

# =============== 批量删除图书（DELETE） ===============
@router.delete("/batch-delete", summary="批量删除图书", tags=["图书管理(批量)"])
async def router_delete_book_batch(
	filters: BookFilter,
	db: AsyncSession = Depends(get_db)
):
	"""批量删除图书"""
	# 提取过滤信息
	conditions = build_book_conditions(filters)
	if not conditions:
		raise HTTPException(status_code=400, detail="必须提供至少一个过滤条件，禁止全表删除")

	stmt = delete(Book).where(*conditions)
	
	result = await db.execute(stmt)
	affected_rows = cast(CursorResult, result).rowcount    # 类型转换，消除报错
	
	return {
		"message": "批量删除成功",
		"affected_rows": affected_rows
	}

# =============== 查询单本图书（GET） ===============
@router.get("/{book_id}", response_model = BookResponse, summary = "查询单本图书")
async def router_get_book_by_id(
	book_id: int,
	db: AsyncSession = Depends(get_db),
):
	"""根据 ID 查询单本图书"""
	existing = await db.execute(
		select(Book).where(Book.id == book_id)
	)
	book = existing.scalar_one_or_none()
	
	if not book:
		raise HTTPException(status_code = status.HTTP_404_NOT_FOUND, detail = "图书不存在")
	
	return book

# =============== 更新图书（PUT/PATCH） ===============
@router.patch("/{book_id}", response_model = BookResponse, summary = "更新图书")
async def router_patch_book(
	book_id: int,
	book_data: BookUpdate,
	db: AsyncSession = Depends(get_db),
):
	"""更新图书信息"""
	existing = await db.execute(
		select(Book).where(Book.id == book_id)
	)
	book = existing.scalar_one_or_none()
	
	if not book:
		raise HTTPException(status_code = status.HTTP_404_NOT_FOUND, detail = "图书不存在")
	
	for key, value in book_data.model_dump(exclude_unset=True).items():
		setattr(book, key, value)
	
	await db.flush()
	await db.refresh(book)
	return book

# =============== 删除图书（DELETE） ===============
@router.delete("/{book_id}", status_code = status.HTTP_204_NO_CONTENT, summary = "删除图书")
async def router_delete_book(
	book_id: int,
	db: AsyncSession = Depends(get_db),
):
	"""删除图书"""
	existing = await db.execute(
		select(Book).where(Book.id == book_id)
	)
	book = existing.scalar_one_or_none()
	
	if book:
		await db.delete(book)
