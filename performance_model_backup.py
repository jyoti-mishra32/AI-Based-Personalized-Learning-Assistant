
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error
import joblib
from pathlib import Path


# Sample student performance data
data = {
    "average_score": [
        25, 35, 40, 45, 50, 55, 60, 65, 70, 75,
        80, 85, 90, 95, 30, 48, 58, 68, 78, 88
    ],
    "attempts": [
        1, 2, 1, 3, 2, 2, 3, 2, 3, 2,
        4, 3, 4, 5, 1, 2, 3, 3, 4, 5
    ],
    "predicted_score": [
        30, 38, 42, 48, 52, 58, 63, 67, 72, 77,
        82, 86, 91, 96, 35, 50, 60, 70, 80, 90
    ]
}

df = pd.DataFrame(data)

# Input features and target
X = df[["average_score", "attempts"]]
y = df["predicted_score"]

# Split data into training and testing
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42
)

# Train Machine Learning model
model = RandomForestRegressor(
    n_estimators=100,
    random_state=42
)

model.fit(X_train, y_train)

# Evaluate model
predictions = model.predict(X_test)
mae = mean_absolute_error(y_test, predictions)

print("Model trained successfully!")
print("Mean Absolute Error:", round(mae, 2))

# Save trained model
model_path = Path(__file__).with_name("performance_model.pkl")
joblib.dump(model, model_path)

print("Model saved successfully!")
