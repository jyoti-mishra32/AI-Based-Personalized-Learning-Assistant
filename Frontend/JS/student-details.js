
document.addEventListener("DOMContentLoaded", async function () {
    const user = JSON.parse(sessionStorage.getItem("user") || "null");
    const token = sessionStorage.getItem("access_token");

    if (!user || user.role !== "admin" || !token) {
        window.location.href = "login.html";
        return;
    }

    const params = new URLSearchParams(window.location.search);
    const studentId = params.get("id");

    if (!studentId || !/^\d+$/.test(studentId)) {
        document.getElementById("studentName").textContent =
            "Invalid student ID";
        return;
    }

    try {
        const response = await fetch(
            `http://127.0.0.1:5000/admin/student/${studentId}`,
            {
                method: "GET",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load student details.");
        }

        const student = data.student;
        const stats = data.statistics;
        const studyPlan = data.study_plan;

document.getElementById("plannedMinutes").textContent =
    studyPlan.planned_minutes;

document.getElementById("completedMinutes").textContent =
    studyPlan.completed_minutes;

document.getElementById("completedTopics").textContent =
    studyPlan.completed_topics;

document.getElementById("pendingTopics").textContent =
    studyPlan.pending_topics;

        document.getElementById("studentName").textContent = student.name;
        document.getElementById("studentEmail").textContent =
            `Email: ${student.email}`;
        document.getElementById("studentId").textContent =
            `Student ID: ${student.id}`;

        document.getElementById("totalAssessments").textContent =
            stats.total_assessments;

        document.getElementById("averageScore").textContent =
            `${stats.average_score}%`;

        document.getElementById("totalCorrect").textContent =
            stats.total_correct;

        document.getElementById("totalWrong").textContent =
            stats.total_wrong;

        const topicContainer = document.getElementById("topicPerformance");
        topicContainer.innerHTML = "";

        if (data.topic_performance.length === 0) {
            topicContainer.textContent =
                "No topic-wise performance available yet.";
        } else {
            data.topic_performance.forEach(topic => {
                const card = document.createElement("div");
                card.className = "student-topic-card";

                const name = document.createElement("h3");
                name.textContent = topic.topic_name;

                const attempts = document.createElement("p");
                attempts.textContent =
                    `Total Attempts: ${topic.total_attempts}`;

                const score = document.createElement("p");
                score.textContent =
                    `Average Score: ${topic.average_score}%`;

                card.append(name, attempts, score);
                topicContainer.appendChild(card);
            });
        }

    } catch (error) {
        console.error("Student Details Error:", error);

        document.getElementById("studentName").textContent =
            "Could not load student details.";

        document.getElementById("topicPerformance").textContent =
            error.message;
    }
});
