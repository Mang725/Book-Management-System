from datetime import timedelta, datetime, timezone

from pwdlib import PasswordHash
import jwt

# JWT身份认证 第一步  创建security.py 安全模块 提供加密和验证函数

# 官方提供的包含最高哈希加密算法 的对象   用来加密hash和解密verify的



# ==================== 密码加密和比对 ====================
pwd_context = PasswordHash.recommended()

# 对明文密码进行加密   用于注册
def get_password_hash(password:str) -> str:
    return pwd_context.hash(password)

# 对比明文密码和加密密码解密后是否一致
def verify_password(palin_password:str,hashed_password:str) -> bool:
    """
    用于登录或验证密码   对比明文密码和加密密码解密后是否一致
    :param palin_password: 明文密码
    :param hashed_password: 加密后密码
    :return: 布尔
    """
    return pwd_context.verify(palin_password,hashed_password)

# ==================== JWT核心配置及函数 ====================
# 1. 密钥（SECRET_KEY）：这相当于你的公章！千万不能泄露！
# 在真实生产环境中，这串代码绝对不能写死在代码里，必须从操作系统的环境变量（.env文件）里读取。
# 这里为了教学演示，我们写死一串极其复杂的随机字符串。
# （你可以用 openssl rand -hex 32 命令在终端生成一串）
SECRET_KEY = "59e6d190b5ca884a81b576f848328c617da6b16583371bbca835532f13b08cc4"

# 2. 加密算法：通常使用 HMAC SHA256
ALGORITHM = "HS256"

# 3. Token 生命周期：设置通行证有效时间，比如 30 分钟。过期后用户必须重新登录。
ACCESS_TOKEN_EXPIRE_MINUTES = 2

def create_access_token(data: dict) -> str:
    """
        签发 JWT Token 的核心函数
        :param data: 想要存入 Token 的信息（如 {"sub": "admin"}）
        :return: 经过签名的字符串 Token
        """
    # 1. 复制一份传入的数据，避免修改原字典
    to_encode = data.copy()
    
    # 2. 计算过期时间 (当前 UTC 时间 + 配置的分钟数)
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    
    # 3. 将过期时间加入到字典中（'exp' 是 JWT 规范中代表过期时间的专用保留字段）
    to_encode.update({"exp": expire})
    
    # 4. 终极调用：使用 PyJWT 将字典进行编码，并盖上防伪印章（SECRET_KEY）
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    
    return encoded_jwt

fake_db = {
	"admin": {
		"username": "admin",
		"password": get_password_hash("123456"),
	}
}