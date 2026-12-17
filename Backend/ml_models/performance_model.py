import pandas as pd
from sklearn.model_selection import LeaveOneOut, cross_val_predict
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error
import joblib
from pathlib import Path

from fetch_student_data import fetch_student_data

# Fetch actual student assessment data from MySQL
df = fetch_student_data()

if df.empty:
    print("No student data available for model training.")
else:
    # Use actual assessment data
    X = df[["total_questions", "wrong_answers", "time_taken"]]
    y = df["score"]

    # Train Random Forest model
    model = RandomForestRegressor(
        n_estimators=100,
        random_state=42
    )

    model.fit(X, y)

    print("Model trained successfully using actual student data!")
    print("Total records used:", len(df))

    # Save trained model
    model_path = Path(__file__).with_name("performance_model.pkl")
    joblib.dump(model, model_path)

    print("Model saved at:", model_path)