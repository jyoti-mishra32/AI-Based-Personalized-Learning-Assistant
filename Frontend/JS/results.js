
const API_URL = "http://127.0.0.1:5000";

document.addEventListener("DOMContentLoaded", async function () {
    const resultsMessage = document.getElementById("resultsMessage");
    const resultsSummary = document.getElementById("resultsSummary");
    const resultsTableBody = document.getElementById("resultsTableBody");
    const logoutBtn = document.getElementById("logoutBtn");

    const userData = sessionStorage.getItem("user");

    if (!userData) {
        window.location.href = "login.html";
        return;
    }

    let user;

    try {
        user = JSON.parse(userData);
    } catch (error) {
        sessionStorage.removeItem("user");
        window.location.href = "login.html";
        return;
    }

    if (!user || !user.id) {
        sessionStorage.removeItem("user");
        window.location.href = "login.html";
        return;
    }

    // Logout
    if (logoutBtn) {
        logoutBtn.addEventListener("click", function (event) {
            event.preventDefault();
            sessionStorage.removeItem("user");
            window.location.href = "login.html";
        });
    }

    // Format completion date
    function formatDate(dateValue) {
        if (!dateValue) return "—";

        const date = new Date(dateValue);

        if (Number.isNaN(date.getTime())) {
            return String(dateValue);
        }

        return date.toLocaleString();
    }

    // Create a safe table cell
    function createCell(value) {
        const cell = document.createElement("td");
        cell.textContent = value ?? "—";
        return cell;
    }

    // Load results
    try {
        resultsMessage.textContent = "Loading your results...";

        const token = sessionStorage.getItem("access_token");

const response = await fetch(
    `${API_URL}/my-results/${user.id}`,
    {
        method: "GET",
        headers: {
            "Authorization": `Bearer ${token}`
        }
    }
); 

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Unable to load your results."
            );
        }

        const results = data.results || [];

        // Get prediction using the latest assessment
if (results.length > 0) {
    const latestResult = results[0];

    try {
        const predictionResponse = await fetch(
            `${API_URL}/predict-performance`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    total_questions: latestResult.total_questions,
                    wrong_answers: latestResult.wrong_answers,
                    time_taken: latestResult.time_taken
                })
            }
        );

        const predictionData = await predictionResponse.json();

        if (!predictionResponse.ok) {
            throw new Error(
                predictionData.error || "Prediction unavailable"
            );
        }

        document.getElementById("predictedScore").textContent =
            `${predictionData.predicted_score}%`;

        document.getElementById("predictionMessage").textContent =
            "Experimental score estimate based on your latest assessment.";

    } catch (error) {
        console.error("Prediction error:", error);

        document.getElementById("predictedScore").textContent =
            "Unavailable";

        document.getElementById("predictionMessage").textContent =
            "Unable to generate prediction right now.";
    }
}

        resultsTableBody.replaceChildren();

        if (results.length === 0) {
            resultsMessage.textContent =
                "No assessment results found. Complete a practice test first.";
            return;
        }

        let totalCorrect = 0;
        let totalWrong = 0;
        let totalScore = 0;

        results.forEach(function (result) {
            totalCorrect += Number(result.correct_answers || 0);
            totalWrong += Number(result.wrong_answers || 0);
            totalScore += Number(result.score || 0);

            const row = document.createElement("tr");

            row.appendChild(createCell(result.assessment_id));
            row.appendChild(createCell(result.subject_name));
            row.appendChild(createCell(result.topic_name || "Not available"));
            row.appendChild(createCell(result.assessment_name));
            row.appendChild(createCell(result.total_questions));
            row.appendChild(createCell(result.correct_answers));
            row.appendChild(createCell(result.wrong_answers));

            row.appendChild(
                createCell(
                    `${Number(result.score || 0).toFixed(2)}%`
                )
            );

            row.appendChild(
                createCell(formatDate(result.completed_at))
            );

            resultsTableBody.appendChild(row);
        });

        const averageScore = totalScore / results.length;

        document.getElementById("totalAssessments").textContent =
            results.length;

        document.getElementById("averageScore").textContent =
            `${averageScore.toFixed(1)}%`;

        document.getElementById("totalCorrect").textContent =
            totalCorrect;

        document.getElementById("totalWrong").textContent =
            totalWrong;

        resultsSummary.hidden = false;

        resultsMessage.textContent =
            `Showing ${results.length} assessment result(s).`;

    } catch (error) {
        console.error("Results loading error:", error);

        resultsMessage.textContent =
            `Could not load results: ${error.message}`;

        resultsMessage.classList.add("error");
    }
});
