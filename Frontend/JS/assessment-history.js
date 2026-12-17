
const API_URL = "http://127.0.0.1:5000";

document.addEventListener("DOMContentLoaded", () => {
    const storedUser = sessionStorage.getItem("user");

    if (!storedUser) {
        window.location.href = "login.html";
        return;
    }

    let user;

    try {
        user = JSON.parse(storedUser);
    } catch (error) {
        window.location.href = "login.html";
        return;
    }

    if (!user || !user.id) {
        window.location.href = "login.html";
        return;
    }

    loadAssessmentHistory(user.id);
});

async function loadAssessmentHistory(userId) {
    const historyContainer = document.getElementById("assessmentHistory");
    const message = document.getElementById("historyMessage");

    message.textContent = "Loading assessment history...";
    historyContainer.innerHTML = "";

    try {
        const response = await fetch(`${API_URL}/my-results/${userId}`);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not load history.");
        }

        if (!data.results || data.results.length === 0) {
            message.textContent = "No assessment history found.";
            return;
        }

        message.textContent = `Total assessments: ${data.total_assessments}`;

        data.results.forEach((item) => {
            const card = document.createElement("article");
            card.className = "history-card";

            const details = document.createElement("div");

            const title = document.createElement("h3");
            title.textContent = item.assessment_name || item.topic_name || "Assessment";

            const score = document.createElement("p");
            score.textContent = `Score: ${Number(item.score).toFixed(2)}%`;

            const correct = document.createElement("p");
            correct.textContent =
                `Correct: ${item.correct_answers} | Wrong: ${item.wrong_answers}`;

            const date = document.createElement("p");
            date.textContent = `Completed: ${
                item.completed_at
                    ? new Date(item.completed_at).toLocaleString()
                    : "Date unavailable"
            }`;

            details.append(title, score, correct, date);

            const deleteButton = document.createElement("button");
            deleteButton.className = "delete-assessment-btn";
            deleteButton.textContent = "Delete";

            deleteButton.addEventListener("click", async () => {
                const confirmed = window.confirm(
                    "Are you sure you want to delete this assessment? This cannot be undone."
                );

                if (!confirmed) return;

                deleteButton.disabled = true;

                try {
                    const deleteResponse = await fetch(
                        `${API_URL}/delete-assessment/${item.assessment_id}`,
                        {
                            method: "DELETE",
                            headers: {
                                "Content-Type": "application/json"
                            },
                            body: JSON.stringify({ user_id: userId })
                        }
                    );

                    const result = await deleteResponse.json();

                    if (!deleteResponse.ok) {
                        throw new Error(
                            result.error || "Could not delete assessment."
                        );
                    }

                    alert("Assessment deleted successfully.");
                    await loadAssessmentHistory(userId);
                } catch (error) {
                    alert(error.message);
                    deleteButton.disabled = false;
                }
            });

            card.append(details, deleteButton);
            historyContainer.appendChild(card);
        });
    } catch (error) {
        message.textContent = error.message;
    }
}
