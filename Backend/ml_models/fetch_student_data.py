import mysql.connector
import pandas as pd
import sys
from pathlib import Path

# Add backend folder to Python path
BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from Backend.config import DB_HOST, DB_USER, DB_PASSWORD, DB_NAME


def fetch_student_data():
    connection = None

    try:
        connection = mysql.connector.connect(
            host=DB_HOST,
            user=DB_USER,
            password=DB_PASSWORD,
            database=DB_NAME
        )

        query = """
            SELECT
                r.user_id,
                a.topic_id,
                r.total_questions,
                r.correct_answers,
                r.wrong_answers,
                r.score,
                r.time_taken,
                r.completed_at
            FROM results r
            JOIN assessments a
                ON r.assessment_id = a.id
            ORDER BY r.completed_at
        """

        df = pd.read_sql(query, connection)

        print("Student assessment data fetched successfully!")
        print(df.to_string(index=False))

        return df

    except mysql.connector.Error as error:
        print("Database Error:", error)
        return pd.DataFrame()

    finally:
        if connection and connection.is_connected():
            connection.close()


if __name__ == "__main__":
    fetch_student_data()