# ==========================================
# 1. 实例化 Token 提取器
# tokenUrl="login" 极其关键！它告诉 Swagger UI：
# "如果你想要获取 Token，请去请求 /login 这个接口"
# ==========================================
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer
from jwt import ExpiredSignatureError, InvalidTokenError
from starlette.status import HTTP_401_UNAUTHORIZED

from app.utils.security import SECRET_KEY, ALGORITHM, fake_db

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/login")

async def get_current_user(
	# 依赖注入：让 FastAPI 先去提取 Token
	token: str = Depends(oauth2_scheme)
):
	"""
	全局安全门卫：验证 Token，并返回当前登录的用户信息
	"""
	# 准备好统一的 401 未授权报错
	credentials_exception = HTTPException(
		status_code=HTTP_401_UNAUTHORIZED,
		detail="认证失败，凭证无效",
		headers={"WWW-Authenticate": "Bearer"},
	)
	
	try:
		# 1. 验明防伪印章：使用密钥解密 Token
		# 如果 Token 被伪造、篡改，或者已过期，这里会直接抛出异常
		payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
		
		# 2. 从解密后的纸条中，提取出之前塞进去的 sub (用户名)
		username: str = payload.get("sub")
		if username is None:
			raise credentials_exception
	
	except ExpiredSignatureError:
		# 捕获 Token 过期异常，给前端返回明确的提示
		raise HTTPException(
			status_code=HTTP_401_UNAUTHORIZED,
			detail="Token 已过期，请重新登录",
			headers={"WWW-Authenticate": "Bearer"},
		)
	except InvalidTokenError:
		# 捕获其他格式错误或签名不对的异常
		raise credentials_exception
	
	# 3. 去数据库查这个用户到底存不存在 (防止 Token 还没过期，但用户已经被管理员删除了)
	user = fake_db.get(username)
	if user is None:
		raise credentials_exception
	
	# 4. 一切顺利，返回用户对象（这里是个字典）
	return user