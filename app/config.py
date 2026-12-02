import os

from pydantic_settings import BaseSettings, SettingsConfigDict

MYSQL_PASSWORD = os.getenv("MYSQL_PASSWORD")
if not MYSQL_PASSWORD:
	raise Exception("MYSQL_PASSWORD not set")

class Settings(BaseSettings):
	DATABASE_URL: str = f"mysql+aiomysql://root:{MYSQL_PASSWORD}@localhost:3306/book_db"
	APP_NAME: str = "Book Management API"
	DEBUG: bool = True
	
	# v2写法
	model_config = SettingsConfigDict(env_file=".env")
	
	# v1写法(不建议)
	# class Config:
	# 	env_file = ".env"

settings = Settings()