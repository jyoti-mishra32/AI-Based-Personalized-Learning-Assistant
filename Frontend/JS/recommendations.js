
document.addEventListener("DOMContentLoaded", () => {
    const recommendationsList = document.getElementById(
        "recommendations-list"
    );

    const userData = sessionStorage.getItem("user");

    if (!userData) {
        recommendationsList.innerHTML = `
            <p class="error-message">
                User session not found. Please log in again.
            </p>
            <a href="login.html">Go to Login</a>
        `;
        return;
    }

    let user;

    try {
        user = JSON.parse(userData);
    } catch (error) {
        console.error("Invalid user session:", error);
        recommendationsList.innerHTML =
            "<p class='error-message'>Invalid user session. Please log in again.</p>";
        return;
    }

    if (!user || !user.id) {
        recommendationsList.innerHTML =
            "<p class='error-message'>User ID not found. Please log in again.</p>";
        return;
    }

    loadRecommendations(user.id);
    loadPerformanceAnalysis(user.id);
    loadPerformanceTrend(user.id);
});

async function loadRecommendations(userId) {
    const recommendationsList = document.getElementById(
        "recommendations-list"
    );

    recommendationsList.innerHTML =
        '<p class="loading">Loading recommendations...</p>';

    try {
        const response = await fetch(
            `http://127.0.0.1:5000/recommendations/${userId}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Unable to load recommendations."
            );
        }

        const recommendations = data.recommendations || [];
        const priorityOrder = {
            High: 1,
            Medium: 2,
            Low: 3
        };

        recommendations.sort((a, b) => {
           return priorityOrder[a.priority] - priorityOrder[b.priority];
        });

        if (recommendations.length === 0) {
            recommendationsList.innerHTML = `
                <p class="empty-message">
                    No recommendations available yet.
                    Complete an assessment to get personalized suggestions.
                </p>
            `;
            return;
        }

        recommendationsList.innerHTML = recommendations.map(item => {
            const priority = String(
                item.priority || "Low"
            ).toLowerCase();

            const isCompleted = Number(item.is_completed) === 1;
            const score = Number(item.average_score);

            let performanceLevel;

            if (score < 50) {
                performanceLevel = "Weak";
            } else if (score < 70) {
                performanceLevel = "Average";
            } else {
                performanceLevel = "Strong";
            }

            return `
                <article class="recommendation-card">

                    <h3>${escapeHTML(item.topic_name)}</h3>
                    <a
                       class="topic-btn"
                       href="practice.html?topic_id=${Number(item.topic_id)}">
                       Study / Revise
                    </a>

                    <div class="recommendation-meta">
                        <span class="tag">
                            Score: ${Number(item.average_score)}%
                        </span>

                        <span class="tag">
                            Type: ${escapeHTML(item.recommendation_type)}
                        </span>

                        <span class="performance-level performance-${performanceLevel.toLowerCase()}">
                        Performance: ${performanceLevel}
                        </span>

                        <span class="tag priority-${priority}">
                            Priority: ${escapeHTML(item.priority || "Low")}
                        </span>
                    </div>

                    <p>
                        ${escapeHTML(item.recommendation_text)}
                    </p>

                    <p>
                        <strong>Reason:</strong>
                        ${escapeHTML(item.reason)}
                    </p>

                    <button
                        class="complete-btn ${isCompleted ? "completed" : ""}"
                        ${isCompleted ? "disabled" : ""}
                        onclick="completeRecommendation(${Number(item.id)}, this)">
                        ${isCompleted ? "Completed ✓" : "Mark as Completed"}
                    </button>

                </article>
            `;
        }).join("");

    } catch (error) {
        console.error("Recommendations error:", error);

        recommendationsList.innerHTML = `
            <p class="error-message">
                Could not load recommendations.
                Please check whether the backend server is running.
            </p>
        `;
    }
}

async function completeRecommendation(recommendationId, button) {
    try {
        button.disabled = true;
        button.textContent = "Saving...";

        const response = await fetch(
            `http://127.0.0.1:5000/complete-recommendation/${recommendationId}`,
            {
                method: "PUT"
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Could not complete recommendation."
            );
        }

        button.textContent = "Completed ✓";
        button.classList.add("completed");

    } catch (error) {
        console.error("Complete recommendation error:", error);

        button.disabled = false;
        button.textContent = "Mark as Completed";

        alert(error.message);
    }
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

async function loadPerformanceAnalysis(userId) {
    const analysisContainer = document.getElementById(
        "performanceAnalysis"
    );

    analysisContainer.innerHTML = "Loading performance analysis...";

    try {
        const response = await fetch(
            `http://127.0.0.1:5000/performance-analysis/${userId}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(
                data.error || "Could not load performance analysis."
            );
        }

        const analysis = data.performance_analysis || [];

        if (analysis.length === 0) {
            analysisContainer.innerHTML =
                "<p>No performance data available yet.</p>";
            return;
        }

        analysisContainer.innerHTML = analysis.map(item => `
            <article class="performance-card">
                <h3>${escapeHTML(item.topic_name)}</h3>

                <p>Average Score: ${Number(item.average_score)}%</p>

                <p>Total Attempts: ${Number(item.attempts)}</p>

                <p class="performance-category category-${String(item.category).toLowerCase()}">
                 Category: ${escapeHTML(item.category)}
                </p>

                <p>${escapeHTML(item.advice)}</p>
            </article>
        `).join("");

    } catch (error) {
        console.error("Performance analysis error:", error);

        analysisContainer.innerHTML =
            "<p>Could not load performance analysis.</p>";
    }
}

async function loadPerformanceTrend(userId) {
    const trendContainer = document.getElementById("performanceTrend");

    trendContainer.innerHTML = `
    <div class="trend-chart-container">
        <canvas id="performanceTrendChart"></canvas>
    </div>
`;

    try {
        const response = await fetch(
            `http://127.0.0.1:5000/performance-trend/${userId}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not load performance trend.");
        }

        const trend = data.performance_trend || [];

        if (trend.length === 0) {
            trendContainer.innerHTML =
                "<p>No assessment history available yet.</p>";
            return;
        }

        const labels = trend.map(item => {
            const date = new Date(item.completed_at);
            return date.toLocaleDateString("en-GB");
        });

        const scores = trend.map(item => Number(item.score));
        const averageScore = (
             scores.reduce((total, score) => total + score, 0) / scores.length
        ).toFixed(2);

        const averageScoreElement = document.createElement("p");

        averageScoreElement.className = "average-score";
        averageScoreElement.textContent = `Overall Average Score: ${averageScore}%`;

        trendContainer.insertBefore(
    averageScoreElement,
    trendContainer.firstChild
);

        const ctx = document.getElementById("performanceTrendChart");

        new Chart(ctx, {
            type: "line",
            data: {
                labels: labels,
                datasets: [{
                    label: "Assessment Score (%)",
                    data: scores,
                    borderWidth: 3,
                    tension: 0.3,
                    fill: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                    plugins: {
        tooltip: {
            callbacks: {
                label: function(context) {
                    return `Score: ${context.parsed.y}%`;
                }
            }
        }
    },
                scales: {
                    y: {
                        beginAtZero: true,
                        max: 100,
                        title: {
                            display: true,
                            text: "Score (%)"
                        }
                    },
                    x: {
                        title: {
                            display: true,
                            text: "Assessment Date"
                        }
                    }
                }
            }
        });

    } catch (error) {
        console.error("Performance trend error:", error);
        trendContainer.innerHTML =
    "<p>Could not load performance trend.</p>";
    }
}