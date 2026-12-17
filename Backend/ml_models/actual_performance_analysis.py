from fetch_student_data import fetch_student_data

# Fetch actual student assessment data
df = fetch_student_data()

if df.empty:
    print("No assessment data available.")
else:
    print("\n===== STUDENT PERFORMANCE ANALYSIS =====")

    # Student-wise performance
    student_analysis = df.groupby("user_id").agg(
        total_attempts=("score", "count"),
        average_score=("score", "mean"),
        highest_score=("score", "max"),
        lowest_score=("score", "min")
    ).round(2)

    print("\nStudent-wise Performance:")
    print(student_analysis)

    # Topic-wise performance
    topic_analysis = df.groupby("topic_id").agg(
        total_attempts=("score", "count"),
        average_score=("score", "mean")
    ).round(2)

    print("\nTopic-wise Performance:")
    print(topic_analysis)

    # Identify weak topics
    print("\n===== WEAK TOPICS =====")

    weak_topics = topic_analysis[
        topic_analysis["average_score"] < 60
    ]

    if weak_topics.empty:
        print("No weak topics found.")
    else:
        print(weak_topics)

            # Student Performance Classification
    print("\n===== STUDENT PERFORMANCE CLASSIFICATION =====")

    def classify_performance(score):
        if score < 60:
            return "Needs Improvement"
        elif score < 80:
            return "Average"
        else:
            return "Good"

    student_analysis["performance_category"] = (
        student_analysis["average_score"].apply(classify_performance)
    )

    print(student_analysis[
        ["average_score", "performance_category"]
    ])