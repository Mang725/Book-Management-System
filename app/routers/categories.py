from typing import cast

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, update, CursorResult, delete
from sqlalchemy.ext.asyncio import AsyncSession
from starlette import status

from app.database import get_db
from app.dependencies.pagination import PaginationParams
from app.models.models import Category
from app.schemas.common import PageResponse
from app.schemas.schemas import CategoryCreate, CategoryResponse, CategoryUpdate, CategoryBatchUpdateRequest, \
	CategoryFilter
from app.utils.filter_builder import build_category_conditions
from app.utils.pagination import paginate

router = APIRouter(prefix = "/category", tags = ["分类管理"])

# =============== 创建分类（POST） ===============
@router.post("/", response_model = CategoryResponse, status_code = status.HTTP_201_CREATED, summary = "创建分类")
async def router_create_category(
	category_data: CategoryCreate,
	db: AsyncSession = Depends(get_db),
):
	"""创建新分类"""
	# 检查是否存在同名分类
	existing = await db.execute(
		select(Category).where(Category.name == category_data.name)
	)
	if existing.scalar_one_or_none():
		raise HTTPException(
			status_code = status.HTTP_400_BAD_REQUEST,
			detail = f"分类 '{category_data.name}' 已存在"
		)
	
	# 创建新分类对象
	new_category = Category(
		name=category_data.name,
		description=category_data.description
	)
	
	db.add(new_category)
	await db.flush()
	await db.refresh(new_category)
	return new_category

# =============== 查询所有分类（GET） ===============
@router.get("/", response_model = PageResponse[CategoryResponse], summary = "查询所有分类")
async def router_get_categories(
	mode: int | None = Query(None,ge=0,le=2),
	is_desc: bool | None = Query(True),
	filters: CategoryFilter = Depends(),
	params: PaginationParams = Depends(),
	db: AsyncSession = Depends(get_db),
):
	"""获取所有分类列表"""
	stmt = select(Category)
	conditions = build_category_conditions(filters)
	if conditions:
		stmt = stmt.where(*conditions)
	if mode is not None:
		if mode == 0:
			col = Category.id
		elif mode == 1:
			col = Category.created_at
		elif mode == 2:
			col = Category.updated_at
		if is_desc:
			stmt = stmt.order_by(col.desc())
		else:
			stmt = stmt.order_by(col.asc())
	# 分页前必须确保排序，否则可能断页
	else:
		stmt = stmt.order_by(Category.id.desc())
	result = await paginate(db, stmt, params)
	return result

# =============== 批量处理 ===============
# =============== 批量创建分类（POST） ===============
@router.post("/batch-add", response_model=list[CategoryResponse], summary="批量创建分类", tags=["分类管理(批量)"])
async def router_post_category_batch(
	categories_data: list[CategoryCreate],
	db: AsyncSession = Depends(get_db),
):
	if not categories_data:
		raise HTTPException(status_code=400, detail="请求数据不能为空")
	"""批量创建新分类"""
	# 提取参数中的name
	names = [category_data.name for category_data in categories_data]  # 列表推导式
	
	# 判断name是否重复
	# 3.1 先检查请求体内部有没有自己传重复的 name
	if len(names) != len(set(names)):  # 和去重后的自己做长度比对，不同则重复
		raise HTTPException(
			status_code=status.HTTP_400_BAD_REQUEST,
			detail="请求的数据中存在重复的 name"
		)
	
	# 3.2 再查数据库里有没有相同的 name
	stmt_name = select(Category.name).where(Category.name.in_(names))
	result_name = await db.execute(stmt_name)
	existing_names = set(result_name.scalars().all())
	
	duplicated_names = set(names) & existing_names
	if duplicated_names:
		raise HTTPException(
			status_code=status.HTTP_400_BAD_REQUEST,
			detail=f"以下 name 已存在：{list(duplicated_names)}"
		)
	
	db_categories = [Category(**category_data.model_dump()) for category_data in categories_data]
	
	db.add_all(db_categories)
	await db.flush()
	
	# refresh()只支持返回单个ORM对象，这里为了避免循环，选择再做一次查询
	added_ids = [category.id for category in db_categories]
	stmt = select(Category).where(Category.id.in_(added_ids))
	result = await db.execute(stmt)
	return result.scalars().all()

# =============== 批量更新分类（PUT/PATCH） ===============
@router.patch("/batch-update", summary="批量更新分类", tags=["分类管理(批量)"])
async def router_patch_category_batch(
	req_data: CategoryBatchUpdateRequest,
	db: AsyncSession = Depends(get_db),
):
	"""批量更新分类信息"""
	# 提取过滤信息
	filters = req_data.filters
	update_data = req_data.update_data.model_dump(exclude_unset=True)
	
	if not update_data:
		raise HTTPException(
			status_code=status.HTTP_400_BAD_REQUEST,
			detail="没有提供需要更新的字段"
		)
	
	conditions = build_category_conditions(filters)
	if not conditions:
		raise HTTPException(status_code=400, detail="必须提供至少一个过滤条件，禁止全表更新")
	
	stmt = update(Category).values(**update_data).where(*conditions)
	
	result = await db.execute(stmt)
	affected_rows = cast(CursorResult, result).rowcount  # 类型转换，消除报错
	# 实际运行时：执行 UPDATE 或 DELETE 语句时，db.execute() 返回的确实是 CursorResult 对象，它拥有 rowcount 属性。
	# 类型提示层面：AsyncSession.execute() 方法的类型标注被统一声明为返回 Result，但在 SQLAlchemy 的源码中，rowcount 属性只定义在 CursorResult 这个子类上，Result 基类并未包含。
	
	return {
		"message": "批量更新成功",
		"affected_rows": affected_rows
	}

# =============== 批量删除分类（DELETE） ===============
@router.delete("/batch-delete", summary="批量删除分类", tags=["分类管理(批量)"])
async def router_delete_category_batch(
	filters: CategoryFilter,
	db: AsyncSession = Depends(get_db)
):
	"""批量删除分类"""
	# 提取过滤信息
	conditions = build_category_conditions(filters)
	if not conditions:
		raise HTTPException(status_code=400, detail="必须提供至少一个过滤条件，禁止全表删除")
	
	stmt = delete(Category).where(*conditions)
	
	result = await db.execute(stmt)
	affected_rows = cast(CursorResult, result).rowcount  # 类型转换，消除报错
	
	return {
		"message": "批量删除成功",
		"affected_rows": affected_rows
	}

# =============== 查询单个分类（GET） ===============
@router.get("/{category_id}", response_model = CategoryResponse, summary = "查询单个分类(ID)")
async def router_get_category_by_id(
	category_id: int,
	db: AsyncSession = Depends(get_db),
):
	"""根据 ID 查询单个分类"""
	result = await db.execute(
		select(Category).where(Category.id == category_id)
	)
	category = result.scalar_one_or_none()
	
	if not category:
		raise HTTPException(
			status_code = status.HTTP_404_NOT_FOUND,
			detail = "分类不存在"
		)
	return category

# =============== 更新分类（PUT/PATCH） ===============
@router.patch("/{category_id}", response_model = CategoryResponse, status_code = status.HTTP_200_OK, summary = "更新分类")
async def router_update_category(
	category_id: int,
	category_data: CategoryUpdate,
	db: AsyncSession = Depends(get_db),
):
	"""更新分类信息"""
	existing = await db.execute(
		select(Category).where(Category.id == category_id)
	)
	category = existing.scalar_one_or_none()
	if not category:
		raise HTTPException(status_code = status.HTTP_404_NOT_FOUND, detail = "分类不存在")
	
	# 更新字段（只更新非 None 的字段）
	for key, value in category_data.model_dump(exclude_unset=True).items():
		setattr(category, key, value)
	
	await db.flush()
	await db.refresh(category)
	return category

# =============== 删除分类（DELETE） ===============
@router.delete("/{category_id}", status_code = status.HTTP_204_NO_CONTENT, summary = "删除分类")
async def router_delete_category(
	category_id: int,
	db: AsyncSession = Depends(get_db),
):
	"""删除分类"""
	existing = await db.execute(
		select(Category).where(Category.id == category_id)
	)
	category = existing.scalar_one_or_none()
	
	if category:
		await db.delete(category)
