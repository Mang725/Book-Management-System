from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker

from app.config import settings

# 创建异步引擎（使用 aiomysql 驱动）
async_engine = create_async_engine(
	settings.DATABASE_URL,
	echo = True,                                           # SQL 日志（开发环境开启）
	pool_size = 10,                                        # 连接池大小
	max_overflow=20,                                  # 最大溢出连接数
	pool_recycle=3600,                                # 连接回收时间（秒）
	pool_pre_ping=True,                               # 连接前检测有效性
)

# 创建异步会话工厂
AsyncSessionLocal = async_sessionmaker(
	bind = async_engine,
	class_ = AsyncSession,
	expire_on_commit = False,                      # 提交后不自动过期对象
	autoflush = False,
	autocommit = False,
)

async def init_db():
	"""初始化数据库表（首次运行）"""
	from app.models.models import Base
	async with async_engine.begin() as conn:
		await conn.run_sync(Base.metadata.create_all)  # type: ignore[arg-type]
	print("数据库表初始化完成")

async def get_db():
	"""依赖注入：获取异步数据库会话"""
	async with AsyncSessionLocal() as session:
		try:
			yield session
			await session.commit()
		except:
			await session.rollback()
			raise
		finally:
			await session.close()