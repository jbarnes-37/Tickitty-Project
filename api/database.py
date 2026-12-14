import os
import psycopg
from psycopg.rows import dict_row

def get_db_connection():
    """
    Establish a connection to the PostgreSQL database.
    Defaults to the local 'TATv1' database on port 5433,
    but checks environment variables for cloud deployment.
    """
    host = os.environ.get("DB_HOST", "127.0.0.1")
    port = int(os.environ.get("DB_PORT", 5433))
    dbname = os.environ.get("DB_NAME", "TATv1")
    user = os.environ.get("DB_USER", "wm56")
    password = os.environ.get("DB_PASSWORD", "")

    return psycopg.connect(
        host=host,
        port=port,
        dbname=dbname,
        user=user,
        password=password,
        row_factory=dict_row
    )
