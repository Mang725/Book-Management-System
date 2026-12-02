from datetime import datetime

from sqlalchemy import func, DateTime, Integer, String, Float, ForeignKey
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


# =============== 基础模型基类 ===============
class Base(DeclarativeBase):
	pass

class TimestampMixin:
	"""时间戳混入"""
	created_at: Mapped[datetime] = mapped_column(
		DateTime, server_default=func.now()
	)
	updated_at: Mapped[datetime] = mapped_column(
		DateTime, server_default=func.now(), onupdate=func.now()
	)

# =============== 分类模型 ===============
class Category(Base, TimestampMixin):
	__tablename__ = "categories"
	
	id: Mapped[int] = mapped_column(
		Integer, primary_key=True, autoincrement=True)
	name: Mapped[str] = mapped_column(
		String(100), unique=True, nullable=False)
	description: Mapped[str | None] = mapped_column(
		String(255))
	
	# 一对多关系：一个分类下有多个图书
	books: Mapped[list["Book"]] = relationship(
		"Book",
		back_populates="category",
		lazy = "selectin"
	)
	
	def __repr__(self):
		return f"<Category(id={self.id}, name='{self.name}')>"

# =============== 图书模型 ===============
class Book(Base, TimestampMixin):
	__tablename__ = "books"

	id: Mapped[int] = mapped_column(
		Integer, primary_key=True, autoincrement=True)
	title: Mapped[str] = mapped_column(
		String(200), nullable=False)
	author: Mapped[str] = mapped_column(
		String(100))
	isbn: Mapped[str] = mapped_column(
		String(20), unique=True)
	price: Mapped[float] = mapped_column(
		Float)
	stock: Mapped[int] = mapped_column(
		Integer, default=0)
	category_id: Mapped[int | None] = mapped_column(
		Integer, ForeignKey("categories.id", ondelete="SET NULL"), nullable=True)
	
	# 多对一关系：多本图书属于一个分类
	category: Mapped[Category | None] = relationship(
		"Category",
		back_populates="books",
		lazy="selectin"
	)
	
	def __repr__(self):
		return f"<Book(id={self.id}, title='{self.title}', author='{self.author}')>"

