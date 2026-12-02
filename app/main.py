from contextlib import asynccontextmanager

from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from starlette import status
from swagger_theme_toggle import add_dark_mode_toggle

from app.database import init_db, async_engine
from app.dependencies.get_token import get_current_user
from app.routers import categories, books, book_and_category, book_and_category_with_pagination
from app.utils.security import verify_password, create_access_token, fake_db


# =============== 上下文管理器 ===============
@asynccontextmanager
async def lifespan(app: FastAPI):
	# 启动时初始化数据库
	await init_db()
	# 防止运行异常导致断开连接池操作被终止
	try:
		yield
	# 关闭时清理资源
	finally:
		await async_engine.dispose()

app = FastAPI(
	title = "Book Management API",
	description = "基于 FastAPI + SQLAlchemy + aiomysql 的图书管理系统",
	version = "1.0.0",
	lifespan = lifespan,
)
add_dark_mode_toggle(app)


# 允许所有跨域请求（仅限开发环境）
app.add_middleware(
	CORSMiddleware,
	allow_origins=["*"],  # 生产环境请改成具体的域名
	allow_credentials=True,
	allow_methods=["*"],
	allow_headers=["*"],
)



@app.post("/login")
async def login(form_data: OAuth2PasswordRequestForm = Depends()):
	# form_data: Annotated[OAuth2PasswordRequestForm, Depends()]  新语法
	# 1.查数据库的用户信息
	user_dict = fake_db.get(form_data.username)
	# 2.判断用户信息是否存在
	if not user_dict:
		raise HTTPException(
			status_code=status.HTTP_401_UNAUTHORIZED,
			detail="用户名或密码错误",
			headers={"WWW-Authenticate": "Bearer"},
		)
	# 3.判断密码是否正确
	is_password_correct = verify_password(form_data.password, user_dict["password"])
	if not is_password_correct:
		raise HTTPException(
			status_code=status.HTTP_401_UNAUTHORIZED,
			detail="用户名或密码错误",
			headers={"WWW-Authenticate": "Bearer"},
		)
	# 4.签发Token
	access_token = create_access_token(data={"sub": user_dict["username"]})
	# sub是JWT规范中代表主题(通常是用户ID或用户名)的保留字段
	# 5.返回规范(严格)的格式内容
	return {
		"access_token": access_token,
		"token_type": "bearer"
	}

@app.get("/users/me")
async def read_users_me(
	current_user: dict = Depends(get_current_user),
):
	return {
		"message": "私密接口",
		"user_info": {
			"username": current_user["username"],
			"password": current_user["password"]
		}
	}


# =============== 注册路由 ===============
app.include_router(categories.router)
app.include_router(books.router)
app.include_router(book_and_category.router)
app.include_router(book_and_category_with_pagination.router)