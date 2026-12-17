import joblib
from pathlib import Path

# Load the trained ML model
model_path = Path(__file__).with_name("performance_model.pkl")
model = joblib.load(model_path)

# Student assessment details
total_questions = 10
wrong_answers = 3
time_taken = 0

# Make prediction
prediction = model.predict([[
    total_questions,
    wrong_answers,
    time_taken
]])

print("Total Questions:", total_questions)
print("Wrong Answers:", wrong_answers)
print("Predicted Score:", round(prediction[0], 2))