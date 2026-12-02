from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from app.schemas.common import PageResponse
from app.dependencies.pagination import PaginationParams


async def paginate(
	db: AsyncSession,
	stmt,
	params: PaginationParams,
	unique: bool = False,    # 预留扩展，默认关闭，用来解决 joinedload() 对 1对多关系 使用时产生的行倍增
	mapping: bool = False,    # 列查询支持，默认关闭，用来适配列查询时的mappings()自动映射
):
	count_stmt = select(func.count()).select_from(stmt.order_by(None).subquery())    # 统计时取消排序，防止低版本报错和降低效率
	total = (await db.execute(count_stmt)).scalar_one()
	
	stmt = stmt.offset(params.offset).limit(params.page_size)
	result = await db.execute(stmt)
	
	if mapping:
		items = result.mappings().all()  # 多列扁平化，返回字典列表
	elif unique:
		items = result.unique().scalars().all() # ORM 实体去重
	else:
		items = result.scalars().all() # 普通 ORM 实体
	
	return PageResponse(
		total=total,
		page=params.page,
		page_size=params.page_size,
		items=items    # type: ignore
	)