import mysql.connector
import os
from dotenv import load_dotenv

load_dotenv()

def get_db_connection():
    return mysql.connector.connect(
        host=os.getenv("DB_HOST", "db"),
        port=int(os.getenv("DB_PORT", 3306)),
        user=os.getenv("DB_USER", "libraryuser"),
        password=os.getenv("DB_PASSWORD", "librarypass"),
        database=os.getenv("DB_NAME", "library_db"),
        charset="utf8mb4"
    )