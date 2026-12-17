from flask import Flask, jsonify, request
from werkzeug.security import generate_password_hash, check_password_hash
from functools import wraps
import os
from itsdangerous import URLSafeTimedSerializer, BadSignature, SignatureExpired
import mysql.connector
import joblib
from pathlib import Path
from Backend.config import DB_HOST, DB_USER, DB_PASSWORD, DB_NAME
from flask_cors import CORS
MODEL_PATH = Path(__file__).parent / "ml_models" / "performance_model.pkl"

model = joblib.load(MODEL_PATH) if MODEL_PATH.exists() else None

performance_model = joblib.load(MODEL_PATH)
app = Flask(__name__)
CORS(app)
SECRET_KEY = os.environ.get("SECRET_KEY", "learnmate-development-secret-key")

token_serializer = URLSafeTimedSerializer(SECRET_KEY)

def get_db_connection():
    return mysql.connector.connect(
        host=DB_HOST,
        user=DB_USER,
        password=DB_PASSWORD,
        database=DB_NAME
    )

# Random Forest Performance Prediction

@app.route("/predict-performance", methods=["POST"])
def predict_performance():
    if model is None:
        return jsonify({"error": "ML model not found"}), 500

    data = request.get_json()

    if not data:
        return jsonify({"error": "Input data is required"}), 400

    try:
        total_questions = float(data["total_questions"])
        wrong_answers = float(data["wrong_answers"])
        time_taken = float(data["time_taken"])

        if total_questions <= 0 or wrong_answers < 0:
            return jsonify({"error": "Invalid input values"}), 400
 
        if wrong_answers > total_questions or time_taken < 0:
            return jsonify({"error": "Invalid input values"}), 400

        prediction = model.predict([[
            total_questions,
            wrong_answers,
            time_taken
        ]])

        return jsonify({
            "predicted_score": round(float(prediction[0]), 2)
        }), 200

    except (KeyError, TypeError, ValueError):
        return jsonify({"error": "Please provide valid numeric inputs"}), 400 
    
def admin_required(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        auth_header = request.headers.get("Authorization", "")

        if not auth_header.startswith("Bearer "):
            return jsonify({"error": "Admin access required."}), 401

        token = auth_header.split(" ", 1)[1]

        try:
            data = token_serializer.loads(token, max_age=3600)

            if data.get("role") != "admin":
                return jsonify({"error": "Access denied."}), 403

        except (BadSignature, SignatureExpired):
            return jsonify({"error": "Invalid or expired token."}), 401

        return func(*args, **kwargs)

    return wrapper

def student_required(func):
    @wraps(func)
    def wrapper(user_id, *args, **kwargs):
        auth_header = request.headers.get("Authorization", "")

        if not auth_header.startswith("Bearer "):
            return jsonify({"error": "Student login required."}), 401

        token = auth_header.split(" ", 1)[1]

        try:
            data = token_serializer.loads(token, max_age=3600)

            if data.get("role") != "student":
                return jsonify({"error": "Student access denied."}), 403

            if data.get("user_id") != user_id:
                return jsonify({"error": "You cannot access another student's data."}), 403

        except (BadSignature, SignatureExpired):
            return jsonify({"error": "Invalid or expired token."}), 401

        return func(user_id, *args, **kwargs)

    return wrapper

@app.route("/")
def home():
    return "AI-Based Personalized Learning Assistant is running!"


@app.route("/test-db")
def test_db():
    connection = None
    try:
        connection = get_db_connection()
        if connection.is_connected():
            return "MySQL Database Connected Successfully!"
        return "Database Connection Failed", 500

    except mysql.connector.Error:
        app.logger.exception("Database connection test failed")
        return jsonify({"error": "Database connection failed"}), 500

    finally:
        if connection is not None and connection.is_connected():
            connection.close()

# Database Connection and Subject Fetching

@app.route("/subjects")
def get_subjects():
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)
        cursor.execute("SELECT * FROM subjects")
        subjects = cursor.fetchall()

        return jsonify({"subjects": subjects})

    except mysql.connector.Error:
        app.logger.exception("Could not fetch subjects")
        return jsonify({"error": "Could not fetch subjects"}), 500

    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None and connection.is_connected():
            connection.close()


@app.route("/topics/<int:subject_id>")
def get_topics(subject_id):
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT id, subject_id, topic_name, description
            FROM topics
            WHERE subject_id = %s
            """,
            (subject_id,)
        )

        topics = cursor.fetchall()
        return jsonify({"topics": topics})

    except mysql.connector.Error:
        app.logger.exception("Could not fetch topics")
        return jsonify({"error": "Could not fetch topics"}), 500

    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None and connection.is_connected():
            connection.close()


@app.route("/questions/<int:topic_id>")
def get_questions(topic_id):
    connection = None
    cursor = None
    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT id, topic_id, question_text,
                   option_a, option_b, option_c, option_d,
                   difficulty, explanation
            FROM questions
            WHERE topic_id = %s
            """,
            (topic_id,)
        )

        questions = cursor.fetchall()
        return jsonify({"questions": questions})

    except mysql.connector.Error:
        app.logger.exception("Could not fetch questions")
        return jsonify({"error": "Could not fetch questions"}), 500

    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None and connection.is_connected():
            connection.close()


@app.route("/create-assessment", methods=["POST"])
def create_assessment():
    connection = None
    cursor = None

    try:
        data = request.get_json(silent=True) or {}

        user_id = data.get("user_id")
        topic_id = data.get("topic_id")

        if not user_id or not topic_id:
            return jsonify({
                "error": "user_id and topic_id are required."
            }), 400

        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT s.id, s.subject_name
            FROM topics t
            JOIN subjects s ON s.id = t.subject_id
            WHERE t.id = %s
            """,
            (topic_id,)
        )
        subject = cursor.fetchone()

        if subject is None:
            return jsonify({"error": "Topic not found."}), 404

        cursor.execute(
            """
            SELECT id FROM users WHERE id = %s
            """,
            (user_id,)
        )

        if cursor.fetchone() is None:
            return jsonify({"error": "User not found."}), 404

        cursor.execute(
            """
            SELECT COUNT(*) AS total
            FROM questions
            WHERE topic_id = %s
            """,
            (topic_id,)
        )
        total_questions = cursor.fetchone()["total"]

        if total_questions == 0:
            return jsonify({"error": "No questions found."}), 400

        cursor.execute(
            """
            INSERT INTO assessments
                (user_id, subject_id, assessment_name,
                 total_questions, started_at, status, topic_id)
            VALUES (%s, %s, %s, %s, NOW(), %s, %s)
            """,
            (
                user_id,
                subject["id"],
                subject["subject_name"] + " Practice Assessment",
                total_questions,
                "In Progress",
                topic_id
            )
        )

        assessment_id = cursor.lastrowid
        connection.commit()

        return jsonify({
            "message": "Assessment created successfully.",
            "assessment_id": assessment_id,
            "total_questions": total_questions
        }), 201

    except mysql.connector.Error:
        if connection is not None and connection.is_connected():
            connection.rollback()

        app.logger.exception("Assessment creation failed")
        return jsonify({
            "error": "Could not create assessment. Check Flask terminal."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()

        if connection is not None and connection.is_connected():
            connection.close()


@app.route("/register", methods=["POST"])
def register():
    connection = None
    cursor = None
    try:
        data = request.get_json(silent=True) or {}

        name = data.get("name")
        email = data.get("email")
        password = data.get("password")

        if not all(
            isinstance(value, str) and value.strip()
            for value in (name, email, password)
        ):
            return jsonify({
                "error": "Name, email and password are required."
            }), 400

        name = name.strip()
        email = email.strip().lower()
        password = password.strip()

        if len(password) < 8:
            return jsonify({
                "error": "Password must be at least 8 characters."
            }), 400

        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            "SELECT id FROM users WHERE email = %s",
            (email,)
        )

        if cursor.fetchone():
            return jsonify({
                "error": "Email is already registered."
            }), 409

        hashed_password = generate_password_hash(password)

        cursor.execute(
            """
            INSERT INTO users (name, email, password, role)
            VALUES (%s, %s, %s, 'student')
            """,
            (name, email, hashed_password)
        )

        connection.commit()
        user_id = cursor.lastrowid

        return jsonify({
            "message": "Registration successful",
            "user_id": user_id
        }), 201

    except mysql.connector.Error:
        if connection is not None and connection.is_connected():
            connection.rollback()

        app.logger.exception("Registration failed")
        return jsonify({"error": "Registration failed"}), 500

    finally:
        if cursor is not None:
            cursor.close()
        if connection is not None and connection.is_connected():
            connection.close()


@app.route("/login", methods=["POST"])
def login():
    connection = None
    cursor = None

    try:
        data = request.get_json(silent=True) or {}

        email = data.get("email")
        password = data.get("password")

        if not email or not password:
            return jsonify({
                "error": "Email and password are required."
            }), 400

        email = email.strip().lower()

        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT id, name, email, password, role
            FROM users
            WHERE email = %s
            """,
            (email,)
        )

        user = cursor.fetchone()

        if user is None:
            return jsonify({
                "error": "Invalid email or password."
            }), 401

        if not check_password_hash(user["password"], password):
            return jsonify({
                "error": "Invalid email or password."
            }), 401

        access_token = token_serializer.dumps({
    "user_id": user["id"],
    "role": user["role"]
})
        
        return jsonify({
    "message": "Login successful!",
    "access_token": access_token,
    "user": {
        "id": user["id"],
        "name": user["name"],
        "email": user["email"],
        "role": user["role"]
    }
}), 200

    except mysql.connector.Error:
        app.logger.exception("Login database operation failed")
        return jsonify({
            "error": "Login failed. Please try again."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()

        if connection is not None and connection.is_connected():
            connection.close()


@app.route("/submit-assessment", methods=["POST"])
def submit_assessment():
    connection = None
    cursor = None

    try:
        data = request.get_json(silent=True) or {}

        answers = data.get("answers")
        user_id = data.get("user_id")
        assessment_id = data.get("assessment_id")

        if not isinstance(answers, list) or not answers:
            return jsonify({
                "error": "Please submit at least one answer."
            }), 400

        if user_id is None or assessment_id is None:
            return jsonify({
                "error": "user_id and assessment_id are required."
            }), 400

        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        # Check assessment and its owner.
        cursor.execute(
            """
            SELECT id, user_id, subject_id, status
            FROM assessments
            WHERE id = %s AND user_id = %s
            """,
            (assessment_id, user_id)
        )

        assessment = cursor.fetchone()

        if assessment is None:
            return jsonify({
                "error": "Assessment not found for this user."
            }), 404

        
        if assessment["status"] == "Completed":
            return jsonify({
                "error": "This assessment has already been submitted."
            }), 400

        score = 0
        results = []
        seen_question_ids = set()

        for answer in answers:
            if not isinstance(answer, dict):
                return jsonify({
                    "error": "Each answer must be an object."
                }), 400

            question_id = answer.get("question_id")
            selected_answer = answer.get("selected_answer")

            if question_id is None or selected_answer is None:
                return jsonify({
                    "error": "Each answer needs question_id and selected_answer."
                }), 400

            try:
                question_id = int(question_id)
            except (TypeError, ValueError):
                return jsonify({
                    "error": "question_id must be an integer."
                }), 400

            if question_id in seen_question_ids:
                return jsonify({
                    "error": "Duplicate question IDs are not allowed."
                }), 400

            seen_question_ids.add(question_id)

            cursor.execute(
                """
                SELECT id, topic_id, correct_answer, explanation
                FROM questions
                WHERE id = %s
                """,
                (question_id,)
            )

            question = cursor.fetchone()

            if question is None:
                return jsonify({
                    "error": f"Question {question_id} was not found."
                }), 400

            # Ensure the question belongs to the assessment subject.
            cursor.execute(
                """
                SELECT id
                FROM topics
                WHERE id = %s AND subject_id = %s
                """,
                (question["topic_id"], assessment["subject_id"])
            )

            if cursor.fetchone() is None:
                return jsonify({
                    "error": "Question does not belong to this assessment subject."
                }), 400

            is_correct = (
                str(selected_answer).strip().upper()
                == str(question["correct_answer"]).strip().upper()
            )

            if is_correct:
                score += 1

            results.append({
                "question_id": question_id,
                "is_correct": is_correct,
                "explanation": question["explanation"]
            })

        total_questions = len(results)
        wrong_answers = total_questions - score
        percentage = round((score / total_questions) * 100, 2)

        # Save the result to MySQL.
        cursor.execute(
            """
            INSERT INTO results
                (assessment_id, user_id, total_questions,
                 correct_answers, wrong_answers, score)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (
                assessment_id,
                user_id,
                total_questions,
                score,
                wrong_answers,
                percentage
            )
        )

        # Mark the assessment as completed.
        cursor.execute(
            """
            UPDATE assessments
            SET status = %s
            WHERE id = %s AND user_id = %s
            """,
            ("Completed", assessment_id, user_id)
        )

        connection.commit()

        return jsonify({
            "message": "Assessment evaluated and result saved successfully",
            "user_id": user_id,
            "assessment_id": assessment_id,
            "score": score,
            "total_questions": total_questions,
            "correct_answers": score,
            "wrong_answers": wrong_answers,
            "percentage": percentage,
            "results": results
        }), 200

    except mysql.connector.Error:
        if connection is not None and connection.is_connected():
            connection.rollback()

        app.logger.exception("Assessment database operation failed")
        return jsonify({
            "error": "Could not save assessment result. Check Flask terminal."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()

        if connection is not None and connection.is_connected():
            connection.close()




@app.route("/delete-assessment/<int:assessment_id>", methods=["DELETE"])
def delete_assessment(assessment_id):
    connection = None
    cursor = None

    try:
        data = request.get_json(silent=True) or {}
        user_id = data.get("user_id")

        if not user_id:
            return jsonify({"error": "user_id is required."}), 400

        connection = get_db_connection()
        connection.start_transaction()
        cursor = connection.cursor(dictionary=True)

        # Check that the assessment belongs to this student.
        cursor.execute(
            """
            SELECT id
            FROM assessments
            WHERE id = %s AND user_id = %s
            FOR UPDATE
            """,
            (assessment_id, user_id)
        )

        assessment = cursor.fetchone()

        if assessment is None:
            connection.rollback()
            return jsonify({
                "error": "Assessment not found for this student."
            }), 404

        # Check whether this student has already deleted one today.
        cursor.execute(
            """
            SELECT id
            FROM assessment_delete_history
            WHERE user_id = %s AND deleted_date = CURDATE()
            FOR UPDATE
            """,
            (user_id,)
        )

        if cursor.fetchone():
            connection.rollback()
            return jsonify({
                "error": "You can delete only one assessment per day. Try again tomorrow."
            }), 429

        # Record the deletion limit before deleting the assessment.
        cursor.execute(
            """
            INSERT INTO assessment_delete_history
                (user_id, deleted_assessment_id, deleted_date)
            VALUES (%s, %s, CURDATE())
            """,
            (user_id, assessment_id)
        )

        # Delete the associated result first.
        cursor.execute(
            """
            DELETE FROM results
            WHERE assessment_id = %s AND user_id = %s
            """,
            (assessment_id, user_id)
        )

        # Delete only the selected assessment.
        cursor.execute(
            """
            DELETE FROM assessments
            WHERE id = %s AND user_id = %s
            """,
            (assessment_id, user_id)
        )

        connection.commit()

        return jsonify({
            "message": "Assessment deleted successfully.",
            "assessment_id": assessment_id
        }), 200

    except mysql.connector.Error:
        if connection is not None and connection.is_connected():
            connection.rollback()

        app.logger.exception("Assessment deletion failed")
        return jsonify({
            "error": "Could not delete assessment."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()

        if connection is not None and connection.is_connected():
            connection.close()

@app.route("/my-results/<int:user_id>", methods=["GET"])
@student_required
def my_results(user_id):
    
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT
                r.id,
                r.assessment_id,
                r.user_id,
                s.subject_name,
                t.topic_name AS topic_name,
                a.assessment_name,
                r.total_questions,
                r.correct_answers,
                r.wrong_answers,
                r.score,
                r.time_taken,
                r.completed_at
            FROM results r
            JOIN assessments a ON r.assessment_id = a.id
            JOIN subjects s ON a.subject_id = s.id
            LEFT JOIN topics t ON a.topic_id = t.id
            WHERE r.user_id = %s
            ORDER BY r.completed_at DESC
            """,
            (user_id,)
        )

        results = cursor.fetchall()

        return jsonify({
            "user_id": user_id,
            "total_assessments": len(results),
            "results": results
        }), 200

    except mysql.connector.Error:
        app.logger.exception("Could not fetch student results")
        return jsonify({
            "error": "Could not fetch results."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()

        if connection is not None and connection.is_connected():
            connection.close()

@app.route("/admin/dashboard", methods=["GET"])
@admin_required
def admin_dashboard():
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT COUNT(*) AS total_students
            FROM users
            WHERE role = 'student'
        """)
        students = cursor.fetchone()

        cursor.execute("""
            SELECT
                COUNT(*) AS total_assessments,
                COALESCE(ROUND(AVG(score), 2), 0) AS average_performance
            FROM results
        """)
        stats = cursor.fetchone()

        cursor.execute("""
            SELECT
                id,
                name,
                email,
                created_at
            FROM users
            WHERE role = 'student'
            ORDER BY id DESC
        """)
        students_list = cursor.fetchall()

        return jsonify({
            "total_students": students["total_students"],
            "total_assessments": stats["total_assessments"],
            "average_performance": float(stats["average_performance"]),
            "students": students_list
        }), 200

    except mysql.connector.Error:
        app.logger.exception("Admin dashboard failed")
        return jsonify({
            "error": "Could not load admin dashboard."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()

        if connection is not None and connection.is_connected():
            connection.close()

@app.route("/admin/performance-analytics", methods=["GET"])
@admin_required
def admin_performance_analytics():
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                COUNT(*) AS total_assessments,
                COALESCE(ROUND(AVG(score), 2), 0) AS average_score,
                COALESCE(MAX(score), 0) AS highest_score,
                COALESCE(MIN(score), 0) AS lowest_score
            FROM results
        """)

        overall_stats = cursor.fetchone()

        cursor.execute("""
            SELECT
                u.id AS student_id,
                u.name AS student_name,
                COUNT(r.id) AS total_assessments,
                COALESCE(ROUND(AVG(r.score), 2), 0) AS average_score
            FROM users u
            LEFT JOIN results r ON u.id = r.user_id
            WHERE u.role = 'student'
            GROUP BY u.id, u.name
            ORDER BY average_score DESC
        """)

        student_performance = cursor.fetchall()

        return jsonify({
            "overall_stats": overall_stats,
            "student_performance": student_performance
        }), 200

    except mysql.connector.Error:
        app.logger.exception("Admin performance analytics failed")
        return jsonify({
            "error": "Could not load performance analytics."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()

        if connection is not None and connection.is_connected():
            connection.close()

@app.route("/admin/study-plans", methods=["GET"])
@admin_required
def admin_study_plans():
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                u.id AS student_id,
                u.name AS student_name,
                COUNT(sp.id) AS total_topics,
                COALESCE(SUM(sp.planned_minutes), 0) AS planned_minutes,
                COALESCE(SUM(sp.completed_minutes), 0) AS completed_minutes,
                COALESCE(SUM(
                    CASE WHEN sp.status = 'Completed'
                    THEN 1 ELSE 0 END
                ), 0) AS completed_topics,
                COALESCE(SUM(
                    CASE WHEN sp.status != 'Completed'
                    THEN 1 ELSE 0 END
                ), 0) AS pending_topics
            FROM users u
            LEFT JOIN study_plans sp ON u.id = sp.user_id
            WHERE u.role = 'student'
            GROUP BY u.id, u.name
            ORDER BY u.id DESC
        """)

        students = cursor.fetchall()

        return jsonify({
            "students": students
        }), 200

    except mysql.connector.Error:
        app.logger.exception("Admin study plans failed")
        return jsonify({
            "error": "Could not load study plan data."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()

        if connection is not None and connection.is_connected():
            connection.close()

@app.route("/admin/student/<int:student_id>", methods=["GET"])
@admin_required
def admin_student_details(student_id):
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT id, name, email, created_at
            FROM users
            WHERE id = %s AND role = 'student'
        """, (student_id,))

        student = cursor.fetchone()

        if student is None:
            return jsonify({"error": "Student not found."}), 404

        cursor.execute("""
            SELECT
                COUNT(*) AS total_assessments,
                COALESCE(ROUND(AVG(score), 2), 0) AS average_score,
                COALESCE(SUM(correct_answers), 0) AS total_correct,
                COALESCE(SUM(wrong_answers), 0) AS total_wrong
            FROM results
            WHERE user_id = %s
        """, (student_id,))

        stats = cursor.fetchone()

        cursor.execute("""
            SELECT
                t.topic_name,
                COUNT(r.id) AS total_attempts,
                ROUND(AVG(r.score), 2) AS average_score
            FROM results r
            JOIN assessments a ON r.assessment_id = a.id
            JOIN topics t ON a.topic_id = t.id
            WHERE r.user_id = %s
            GROUP BY t.id, t.topic_name
        """, (student_id,))

        topic_performance = cursor.fetchall()

        cursor.execute("""
            SELECT
                COUNT(*) AS total_topics,
                COALESCE(SUM(planned_minutes), 0) AS planned_minutes,
                COALESCE(SUM(completed_minutes), 0) AS completed_minutes,
                COALESCE(SUM(
                    CASE WHEN status = 'Completed' THEN 1 ELSE 0 END
                ), 0) AS completed_topics,
                COALESCE(SUM(
                    CASE WHEN status != 'Completed' THEN 1 ELSE 0 END
                ), 0) AS pending_topics
            FROM study_plans
            WHERE user_id = %s
        """, (student_id,))

        study_plan_stats = cursor.fetchone()

        return jsonify({
            "student": student,
            "statistics": stats,
            "topic_performance": topic_performance,
            "study_plan": study_plan_stats
        }), 200

    except mysql.connector.Error:
        app.logger.exception("Student details failed")
        return jsonify({
            "error": "Could not load student details."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()

        if connection is not None and connection.is_connected():
            connection.close()

            
@app.route("/dashboard/<int:user_id>", methods=["GET"])
def dashboard(user_id):
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        # Get student details
        cursor.execute(
            """
            SELECT id, name, email
            FROM users
            WHERE id = %s
            """,
            (user_id,)
        )
        user = cursor.fetchone()

        if user is None:
            return jsonify({
                "error": "Student not found."
            }), 404

        # Get assessment statistics
        cursor.execute(
            """
            SELECT
                COUNT(*) AS total_assessments,
                COALESCE(ROUND(AVG(r.score), 2), 0) AS average_score,
                COALESCE(SUM(r.correct_answers), 0) AS total_correct,
                COALESCE(SUM(r.wrong_answers), 0) AS total_wrong
            FROM results r
            WHERE r.user_id = %s
            """,
            (user_id,)
        )
        stats = cursor.fetchone()

        
        # Get topic-wise performance
        cursor.execute(
            """
            SELECT
                t.topic_name,
                COUNT(r.id) AS total_attempts,
                COALESCE(ROUND(AVG(r.score), 2), 0) AS average_score,
                COALESCE(SUM(r.correct_answers), 0) AS total_correct,
                COALESCE(SUM(r.wrong_answers), 0) AS total_wrong
            FROM results r
            JOIN assessments a ON r.assessment_id = a.id
            JOIN topics t ON a.topic_id = t.id
            WHERE r.user_id = %s
            GROUP BY t.id, t.topic_name
            ORDER BY average_score DESC
            """,
            (user_id,)
        )
        topic_performance = cursor.fetchall()

    
        return jsonify({
            "student": user,
            "dashboard": stats,
            "topic_performance": topic_performance
        }), 200

    except mysql.connector.Error:
        app.logger.exception("Could not load dashboard")
        return jsonify({
            "error": "Could not load dashboard data."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()

        if connection is not None and connection.is_connected():
            connection.close()

@app.route("/student/progress/<int:user_id>", methods=["GET"])
def student_progress(user_id):
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                COALESCE(SUM(
                    CASE WHEN plan_date = CURDATE()
                    THEN completed_minutes ELSE 0 END
                ), 0) AS daily_study_minutes,

                COALESCE(SUM(
                    CASE WHEN plan_date >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
                    THEN completed_minutes ELSE 0 END
                ), 0) AS weekly_study_minutes,

                COALESCE(SUM(
                    CASE WHEN plan_date = CURDATE()
                    AND status = 'Completed' THEN 1 ELSE 0 END
                ), 0) AS daily_completed_topics,

                COALESCE(SUM(
                    CASE WHEN plan_date >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
                    AND status = 'Completed' THEN 1 ELSE 0 END
                ), 0) AS weekly_completed_topics,

                COALESCE(SUM(
                    CASE WHEN plan_date = CURDATE()
                    THEN planned_minutes ELSE 0 END
                ), 0) AS daily_planned_minutes,

                COALESCE(SUM(
                    CASE WHEN plan_date >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
                    THEN planned_minutes ELSE 0 END
                ), 0) AS weekly_planned_minutes

            FROM study_plans
            WHERE user_id = %s
        """, (user_id,))

        progress = cursor.fetchone()
        cursor.execute("""
            SELECT
                COALESCE(SUM(planned_minutes), 0) AS all_planned_minutes,
                COALESCE(SUM(completed_minutes), 0) AS all_completed_minutes,
                COALESCE(SUM(
                    CASE WHEN status = 'Completed' THEN 1 ELSE 0 END
                ), 0) AS all_completed_topics
            FROM study_plans
            WHERE user_id = %s
        """, (user_id,))

        all_time = cursor.fetchone()

        all_progress = (
            round(
                all_time["all_completed_minutes"] /
                all_time["all_planned_minutes"] * 100, 2
            )
            if all_time["all_planned_minutes"] > 0 else 0
        )

        daily_percentage = (
            round(progress["daily_study_minutes"] /
            progress["daily_planned_minutes"] * 100, 2)
            if progress["daily_planned_minutes"] > 0 else 0
        )

        weekly_percentage = (
            round(progress["weekly_study_minutes"] /
            progress["weekly_planned_minutes"] * 100, 2)
            if progress["weekly_planned_minutes"] > 0 else 0
        )

        return jsonify({
    **progress,
    **all_time,
    "daily_progress": daily_percentage,
    "weekly_progress": weekly_percentage,
    "all_progress": all_progress
}), 200

    except mysql.connector.Error:
        app.logger.exception("Student progress failed")
        return jsonify({
            "error": "Could not load progress data."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()

        if connection is not None and connection.is_connected():
            connection.close()

@app.route("/study-plan-dashboard/<int:user_id>", methods=["GET"])
def study_plan_dashboard(user_id):
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                COUNT(*) AS total_topics,
                COALESCE(SUM(planned_minutes), 0) AS planned_minutes,
                COALESCE(SUM(completed_minutes), 0) AS completed_minutes,
                COALESCE(SUM(
                    CASE WHEN status = 'Completed' THEN 1 ELSE 0 END
                ), 0) AS completed_topics,
                COALESCE(SUM(
                    CASE WHEN status != 'Completed' THEN 1 ELSE 0 END
                ), 0) AS pending_topics
            FROM study_plans
            WHERE user_id = %s
        """, (user_id,))

        stats = cursor.fetchone()

        planned = int(stats["planned_minutes"] or 0)
        completed = int(stats["completed_minutes"] or 0)

        progress = round(
            min(100, completed / planned * 100), 1
        ) if planned > 0 else 0

        return jsonify({
            "planned_minutes": planned,
            "completed_minutes": completed,
            "completed_topics": int(stats["completed_topics"] or 0),
            "pending_topics": int(stats["pending_topics"] or 0),
            "progress_percent": progress
        }), 200

    except mysql.connector.Error:
        app.logger.exception("Could not load study plan dashboard")
        return jsonify({
            "error": "Could not load study plan dashboard."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()

        if connection is not None and connection.is_connected():
            connection.close()

@app.route("/recommendations/<int:user_id>", methods=["GET"])
def get_recommendations(user_id):
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
               t.id AS topic_id,
               t.topic_name AS topic_name,
               a.subject_id AS subject_id,
               AVG(r.score) AS average_score
            FROM results r
            JOIN assessments a ON r.assessment_id = a.id
            JOIN topics t ON a.topic_id = t.id
            WHERE r.user_id = %s
            GROUP BY t.id, t.topic_name, a.subject_id
        """, (user_id,))

        topic_results = cursor.fetchall()
        recommendations = []

        for result in topic_results:
            score = float(result["average_score"] or 0)
            topic_id = result["topic_id"]
            topic_name = result["topic_name"]

            if score < 60:
                recommendation_type = "Revise"
                priority = "High"
                recommendation_text = (
                    f"Revise {topic_name} and review its basic concepts."
                )
                reason = (
                    f"Your average score is {score:.1f}%. "
                    "Revise the topic to strengthen your understanding."
                )

            elif score < 80:
                recommendation_type = "Practice"
                priority = "Medium"
                recommendation_text = (
                    f"Practice more questions on {topic_name} "
                    "to improve your score."
                )
                reason = (
                    f"Your average score is {score:.1f}%. "
                    "More practice can help you improve."
                )

            else:
                recommendation_type = "Learn"
                priority = "Low"
                recommendation_text = (
                    f"Your performance in {topic_name} is good. "
                    "Try advanced questions to learn more."
                )
                reason = (
                    f"Your average score is {score:.1f}%. "
                    "Continue learning with advanced practice."
                )

            cursor.execute("""
                SELECT id, is_completed
                FROM recommendations
                WHERE user_id = %s AND topic_id = %s
                ORDER BY id DESC
                LIMIT 1
            """, (user_id, topic_id))

            existing = cursor.fetchone()

            if existing:
                recommendation_id = existing["id"]
                is_completed = int(existing["is_completed"] or 0)

                cursor.execute("""
                    UPDATE recommendations
                    SET recommendation_type = %s,
                        recommendation_text = %s,
                        reason = %s,
                        priority = %s
                    WHERE id = %s
                """, (
                    recommendation_type,
                    recommendation_text,
                    reason,
                    priority,
                    recommendation_id
                ))

            else:
                cursor.execute("""
                    INSERT INTO recommendations (
                        user_id,
                        topic_id,
                        recommendation_type,
                        recommendation_text,
                        reason,
                        priority,
                        is_completed
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, 0)
                """, (
                    user_id,
                    topic_id,
                    recommendation_type,
                    recommendation_text,
                    reason,
                    priority
                ))

                recommendation_id = cursor.lastrowid
                is_completed = 0

            recommendations.append({
                "id": recommendation_id,
                "topic_id": topic_id,
                "topic_name": topic_name,
                "subject_id": result["subject_id"],
                "average_score": round(score, 1),
                "recommendation_type": recommendation_type,
                "recommendation_text": recommendation_text,
                "reason": reason,
                "priority": priority,
                "is_completed": is_completed
            })

        connection.commit()

        return jsonify({
            "user_id": user_id,
            "recommendations": recommendations
        }), 200

    except mysql.connector.Error:
        if connection and connection.is_connected():
            connection.rollback()

        app.logger.exception("Could not load recommendations")
        return jsonify({
            "error": "Could not load recommendations."
        }), 500

    finally:
        if cursor:
            cursor.close()

        if connection and connection.is_connected():
            connection.close()


@app.route(
    "/complete-recommendation/<int:recommendation_id>",
    methods=["PUT"]
)
def complete_recommendation(recommendation_id):
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute("""
            UPDATE recommendations
            SET is_completed = 1
            WHERE id = %s
        """, (recommendation_id,))

        if cursor.rowcount == 0:
            connection.rollback()
            return jsonify({
                "error": "Recommendation not found."
            }), 404

        connection.commit()

        return jsonify({
            "message": "Recommendation marked as completed.",
            "recommendation_id": recommendation_id
        }), 200

    except mysql.connector.Error:
        if connection and connection.is_connected():
            connection.rollback()

        app.logger.exception("Could not complete recommendation")
        return jsonify({
            "error": "Could not update recommendation."
        }), 500

    finally:
        if cursor:
            cursor.close()

        if connection and connection.is_connected():
            connection.close()



@app.route("/generate-study-plan/<int:user_id>", methods=["POST"])
def generate_study_plan(user_id):
    connection = None
    cursor = None

    try:
        data = request.get_json(silent=True) or {}
        available_minutes = data.get("available_minutes")

        if (
            not isinstance(available_minutes, int)
            or isinstance(available_minutes, bool)
            or available_minutes < 30
        ):
            return jsonify({
                "error": "Available study time must be at least 30 minutes."
            }), 400

        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
    SELECT
        t.id AS topic_id,
        t.topic_name AS topic_name,
        a.subject_id AS subject_id,
        AVG(r.score) AS average_score
    FROM results r
    JOIN assessments a ON r.assessment_id = a.id
    JOIN topics t ON a.topic_id = t.id
    WHERE r.user_id = %s
    GROUP BY t.id, t.topic_name, a.subject_id
    ORDER BY average_score ASC
""", (user_id,))

        topics = cursor.fetchall()

        if not topics:
            return jsonify({
                "error": "Complete an assessment before generating a study plan."
            }), 400

        # Assign higher weight to lower scores.
        for topic in topics:
            score = float(topic["average_score"] or 0)

            if score < 50:
                topic["weight"] = 3
            elif score < 70:
                topic["weight"] = 2
            else:
                topic["weight"] = 1

        minimum_minutes = 15
        topic_count = len(topics)

        if available_minutes < topic_count * minimum_minutes:
            return jsonify({
                "error": (
                    f"At least {topic_count * minimum_minutes} "
                    "minutes are required for these topics."
                )
            }), 400

        # Reserve 15 minutes for every topic.
        remaining_minutes = (
            available_minutes - topic_count * minimum_minutes
        )

        total_weight = sum(topic["weight"] for topic in topics)
        extra_minutes = []
        allocated_extra = 0

        # Distribute the remaining time by topic weight.
        for index, topic in enumerate(topics):
            if index == topic_count - 1:
                extra = remaining_minutes - allocated_extra
            else:
                extra = int(
                    remaining_minutes * topic["weight"] / total_weight
                )
                allocated_extra += extra

            extra_minutes.append(extra)

        plan = []

        for index, topic in enumerate(topics):
            planned_minutes = minimum_minutes + extra_minutes[index]

            cursor.execute("""
                SELECT id, completed_minutes, status
                FROM study_plans
                WHERE user_id = %s
                  AND topic_id = %s
                  AND plan_date = CURDATE()
                ORDER BY id DESC
                LIMIT 1
            """, (user_id, topic["topic_id"]))

            existing_plan = cursor.fetchone()

            if existing_plan:
                plan_id = existing_plan["id"]

                completed_minutes = int(
                    existing_plan["completed_minutes"] or 0
                )
                status = existing_plan["status"]

                # Keep completed study time within the new plan duration.
                completed_minutes = min(
                    completed_minutes, planned_minutes
                )

                if completed_minutes >= planned_minutes:
                    status = "Completed"
                elif completed_minutes > 0:
                    status = "In Progress"
                else:
                    status = "Pending"

                cursor.execute("""
                    UPDATE study_plans
                    SET planned_minutes = %s,
                        completed_minutes = %s,
                        status = %s
                    WHERE id = %s
                """, (
                    planned_minutes,
                    completed_minutes,
                    status,
                    plan_id
                ))

            else:
                cursor.execute("""
                    INSERT INTO study_plans (
                        user_id, topic_id, plan_date,
                        planned_minutes, completed_minutes, status
                    )
                    VALUES (%s, %s, CURDATE(), %s, 0, 'Pending')
                """, (
                    user_id,
                    topic["topic_id"],
                    planned_minutes
                ))

                plan_id = cursor.lastrowid
                status = "Pending"
                completed_minutes = 0
            
            plan.append({
                "id": plan_id,
                "topic_id": topic["topic_id"],
                "topic_name": topic["topic_name"],
                "average_score": round(
                    float(topic["average_score"] or 0), 1
                ),
                "planned_minutes": planned_minutes,
                "completed_minutes": completed_minutes,
                "status": status
            })

        connection.commit()

        total_planned_minutes = sum(
            item["planned_minutes"] for item in plan
        )

        return jsonify({
            "message": "Study plan generated successfully.",
            "user_id": user_id,
            "available_minutes": available_minutes,
            "total_planned_minutes": total_planned_minutes,
            "study_plan": plan
        }), 201

    except mysql.connector.Error:
        if connection and connection.is_connected():
            connection.rollback()

        app.logger.exception("Could not generate study plan")
        return jsonify({
            "error": "Could not generate study plan."
        }), 500

    finally:
        if cursor:
            cursor.close()

        if connection and connection.is_connected():
            connection.close()

@app.route("/complete-study-plan/<int:plan_id>", methods=["PUT"])
def complete_study_plan(plan_id):
    connection = None
    cursor = None

    try:
        data = request.get_json(silent=True) or {}
        completed_minutes = data.get("completed_minutes")

        if (
            not isinstance(completed_minutes, int)
            or isinstance(completed_minutes, bool)
            or completed_minutes < 0
        ):
            return jsonify({
                "error": "completed_minutes must be a non-negative integer."
            }), 400

        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT id, planned_minutes, completed_minutes
            FROM study_plans
            WHERE id = %s
        """, (plan_id,))

        study_plan = cursor.fetchone()

        if study_plan is None:
            return jsonify({
                "error": "Study plan not found."
            }), 404

        if completed_minutes < study_plan["planned_minutes"]:
            status = "In Progress"
        else:
            status = "Completed"
            completed_minutes = study_plan["planned_minutes"]

        cursor.execute("""
            UPDATE study_plans
            SET completed_minutes = %s, status = %s
            WHERE id = %s
        """, (completed_minutes, status, plan_id))

        connection.commit()

        return jsonify({
            "message": "Study plan updated successfully.",
            "plan_id": plan_id,
            "completed_minutes": completed_minutes,
            "planned_minutes": study_plan["planned_minutes"],
            "status": status
        }), 200

    except mysql.connector.Error:
        if connection and connection.is_connected():
            connection.rollback()

        app.logger.exception("Could not update study plan")
        return jsonify({
            "error": "Could not update study plan."
        }), 500

    finally:
        if cursor:
            cursor.close()

        if connection and connection.is_connected():
            connection.close()


@app.route("/weekly-study-progress/<int:user_id>", methods=["GET"])
def weekly_study_progress(user_id):
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                plan_date,
                COALESCE(SUM(planned_minutes), 0) AS planned_minutes,
                COALESCE(SUM(completed_minutes), 0) AS completed_minutes
            FROM study_plans
            WHERE user_id = %s
              AND plan_date >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
              AND plan_date <= CURDATE()
            GROUP BY plan_date
            ORDER BY plan_date ASC
        """, (user_id,))

        rows = cursor.fetchall()

        progress_by_date = {}

        for row in rows:
            date_value = row["plan_date"].strftime("%Y-%m-%d")

            planned = int(row["planned_minutes"] or 0)
            completed = int(row["completed_minutes"] or 0)

            progress_by_date[date_value] = {
                "date": date_value,
                "planned_minutes": planned,
                "completed_minutes": completed,
                "progress_percent": round(
                    min(100, completed / planned * 100), 1
                ) if planned > 0 else 0
            }

        from datetime import date, timedelta

        weekly_data = []

        for days_ago in range(6, -1, -1):
            current_date = date.today() - timedelta(days=days_ago)
            date_key = current_date.strftime("%Y-%m-%d")

            weekly_data.append(
                progress_by_date.get(date_key, {
                    "date": date_key,
                    "planned_minutes": 0,
                    "completed_minutes": 0,
                    "progress_percent": 0
                })
            )

        return jsonify({
            "weekly_progress": weekly_data
        }), 200

    except mysql.connector.Error:
        app.logger.exception("Could not load weekly study progress")
        return jsonify({
            "error": "Could not load weekly study progress."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()

        if connection is not None and connection.is_connected():
            connection.close()


@app.route("/study-streak/<int:user_id>", methods=["GET"])
def study_streak(user_id):
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT DISTINCT plan_date
            FROM study_plans
            WHERE user_id = %s
              AND completed_minutes > 0
              AND plan_date <= CURDATE()
            ORDER BY plan_date DESC
        """, (user_id,))

        rows = cursor.fetchall()

        from datetime import date, timedelta

        completed_dates = {
            row["plan_date"] for row in rows
        }

        today = date.today()

        # Continue the streak if the student studied today.
        # Otherwise, allow yesterday to be the latest study day.
        current_day = (
            today if today in completed_dates
            else today - timedelta(days=1)
        )

        streak = 0

        while current_day in completed_dates:
            streak += 1
            current_day -= timedelta(days=1)

        return jsonify({
            "current_streak": streak,
            "message": (
                f"Great! You have a {streak}-day study streak!"
                if streak > 0
                else "Complete some study time to start your streak!"
            )
        }), 200

    except mysql.connector.Error:
        app.logger.exception("Could not load study streak")
        return jsonify({
            "error": "Could not load study streak."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()

        if connection is not None and connection.is_connected():
            connection.close()


@app.route("/study-plans/<int:user_id>", methods=["GET"])
def get_study_plans(user_id):
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                sp.id,
                sp.topic_id,
                t.topic_name,
                sp.planned_minutes,
                sp.completed_minutes,
                sp.status,
                COALESCE(
                    (
                        SELECT ROUND(AVG(r.score), 1)
                        FROM results r
                        JOIN assessments a ON r.assessment_id = a.id
                        WHERE r.user_id = sp.user_id
                          AND a.topic_id = sp.topic_id
                    ),
                    0
                ) AS average_score
            FROM study_plans sp
            JOIN topics t ON sp.topic_id = t.id
            WHERE sp.user_id = %s
              AND sp.plan_date = CURDATE()
            ORDER BY sp.id DESC
        """, (user_id,))

        plans = cursor.fetchall()

        return jsonify({
            "study_plan": plans
        }), 200

    except mysql.connector.Error:
        app.logger.exception("Could not load saved study plans")
        return jsonify({
            "error": "Could not load saved study plans."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()

        if connection is not None and connection.is_connected():
            connection.close()

@app.route("/weak-topic-recommendations/<int:user_id>", methods=["GET"])
def weak_topic_recommendations(user_id):
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                t.id AS topic_id,
                t.topic_name AS topic_name,
                COUNT(r.id) AS attempts,
                COALESCE(AVG(r.score), 0) AS average_score
            FROM results r
            JOIN assessments a
                ON r.assessment_id = a.id
            JOIN topics t
                ON a.topic_id = t.id
            WHERE r.user_id = %s
              AND a.topic_id IS NOT NULL
            GROUP BY t.id, t.topic_name
            ORDER BY average_score ASC
            LIMIT 5
        """, (user_id,))

        rows = cursor.fetchall()
        recommendations = []

        for row in rows:
            score = float(row["average_score"] or 0)

            if score < 50:
                priority = "High"
                advice = "Revise the basics and practice more questions."
            elif score < 70:
                priority = "Medium"
                advice = "Review the concepts and solve practice questions."
            else:
                priority = "Low"
                advice = "Good progress! Revise this topic regularly."

            recommendations.append({
                "topic_id": row["topic_id"],
                "topic_name": row["topic_name"],
                "attempts": int(row["attempts"]),
                "average_score": round(score, 2),
                "priority": priority,
                "recommendation": advice
            })

        return jsonify({
            "recommendations": recommendations
        }), 200

    except mysql.connector.Error:
        app.logger.exception("Could not load topic recommendations")
        return jsonify({
            "error": "Could not load topic recommendations."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()

        if connection is not None and connection.is_connected():
            connection.close()

@app.route("/performance-analysis/<int:user_id>", methods=["GET"])
def performance_analysis(user_id):
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                t.id AS topic_id,
                t.topic_name,
                COUNT(r.id) AS attempts,
                ROUND(AVG(r.score), 2) AS average_score
            FROM results r
            JOIN assessments a ON r.assessment_id = a.id
            JOIN topics t ON a.topic_id = t.id
            WHERE r.user_id = %s
              AND a.topic_id IS NOT NULL
            GROUP BY t.id, t.topic_name
            ORDER BY average_score ASC
        """, (user_id,))

        rows = cursor.fetchall()

        analysis = []

        for row in rows:
            score = float(row["average_score"] or 0)

            if score < 50:
                category = "Weak"
                advice = "Practice this topic more and revise the basics."
            elif score < 70:
                category = "Average"
                advice = "Review concepts and solve more questions."
            else:
                category = "Strong"
                advice = "Good performance! Keep revising regularly."

            analysis.append({
                "topic_id": row["topic_id"],
                "topic_name": row["topic_name"],
                "attempts": int(row["attempts"]),
                "average_score": score,
                "category": category,
                "advice": advice
            })

        return jsonify({
            "performance_analysis": analysis
        }), 200

    except mysql.connector.Error:
        app.logger.exception("Could not analyze student performance")
        return jsonify({
            "error": "Could not analyze student performance."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()

        if connection is not None and connection.is_connected():
            connection.close()

@app.route("/performance-trend/<int:user_id>", methods=["GET"])
def performance_trend(user_id):
    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        cursor.execute("""
            SELECT
                r.assessment_id,
                a.assessment_name,
                r.score,
                r.completed_at
            FROM results r
            JOIN assessments a
                ON r.assessment_id = a.id
            WHERE r.user_id = %s
            ORDER BY r.completed_at ASC, r.assessment_id ASC
        """, (user_id,))

        rows = cursor.fetchall()

        trend = []

        for row in rows:
            trend.append({
                "assessment_id": row["assessment_id"],
                "assessment_name": row["assessment_name"],
                "score": float(row["score"] or 0),
                "completed_at": (
                    row["completed_at"].strftime("%Y-%m-%d %H:%M:%S")
                    if row["completed_at"] else None
                )
            })

        return jsonify({
            "performance_trend": trend
        }), 200

    except mysql.connector.Error:
        app.logger.exception("Could not load performance trend")
        return jsonify({
            "error": "Could not load performance trend."
        }), 500

    finally:
        if cursor is not None:
            cursor.close()

        if connection is not None and connection.is_connected():
            connection.close()

if __name__ == "__main__":
    app.run(debug=True)