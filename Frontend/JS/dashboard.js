
const API_URL = "http://127.0.0.1:5000";

document.addEventListener("DOMContentLoaded", async () => {
    // Prevent showing a cached dashboard after logout
window.addEventListener("pageshow", (event) => {
    const storedUser = sessionStorage.getItem("user");

    if (!storedUser || event.persisted) {
        if (!storedUser) {
            window.location.replace("login.html");
        }
    }
});
    // Get logged-in student details
    const storedUser = sessionStorage.getItem("user");

    if (!storedUser) {
        window.location.href = "login.html";
        return;
    }

    let user;

    try {
        user = JSON.parse(storedUser);
    } catch (error) {
        console.error("Invalid user data:", error);
        sessionStorage.removeItem("user");
        window.location.href = "login.html";
        return;
    }

    if (!user || !user.id) {
        console.error("Student ID not found.");
        window.location.href = "login.html";
        return;
    }

    // Logout functionality
    const logoutBtn = document.getElementById("logoutBtn");

    if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
            sessionStorage.removeItem("user");
            window.location.href = "login.html";
        });
    }

    // Load both dashboards
    await loadStudentDashboard(user.id);
    await loadStudyPlanDashboard(user.id);
    await loadWeeklyStudyProgress(user.id);
    await loadStudyStreak(user.id);
    await loadWeakTopicRecommendations(user.id);
});


// Load student dashboard
async function loadStudentDashboard(userId) {
    try {
        const response = await fetch(`${API_URL}/dashboard/${userId}`);

        if (!response.ok) {
            throw new Error("Failed to load student dashboard");
        }

        const data = await response.json();

        // Student name
        const studentName = document.getElementById("studentName");

        if (studentName) {
            studentName.textContent =
                data.student?.name || data.student?.username || "Student";
        }

        // Assessment statistics
        const dashboard = data.dashboard || {};

        setText("totalAssessments", dashboard.total_assessments ?? 0);
        setText("averageScore", `${dashboard.average_score ?? 0}%`);
        setText("totalCorrect", dashboard.total_correct ?? 0);
        setText("totalWrong", dashboard.total_wrong ?? 0);

        // Dashboard welcome message
        const dashboardMessage =
            document.getElementById("dashboardMessage");

        if (dashboardMessage) {
            dashboardMessage.textContent =
                "Keep learning and improving your skills!";
        }

        // Topic performance
        displayTopicPerformance(data.topic_performance || []);

    } catch (error) {
        console.error("Student dashboard error:", error);

        const topicList =
            document.getElementById("topicPerformanceList");

        if (topicList) {
            topicList.textContent =
                "Unable to load topic performance. Please try again.";
        }
    }
}


// Load Study Plan Dashboard
async function loadStudyPlanDashboard(userId) {
    try {
        const response = await fetch(
            `${API_URL}/study-plan-dashboard/${userId}`
        );

        if (!response.ok) {
            throw new Error("Failed to load study plan dashboard");
        }

        const data = await response.json();

        setText("studyPlannedMinutes", `${data.planned_minutes} min`);
        setText("studyCompletedMinutes", `${data.completed_minutes} min`);
        setText("studyCompletedTopics", data.completed_topics);
        setText("studyPendingTopics", data.pending_topics);
        setText("studyProgressPercent", `${data.progress_percent}%`);

        // Update progress bar
        const progressBar =
            document.getElementById("studyProgressBar");

        if (progressBar) {
            progressBar.style.width = `${data.progress_percent}%`;
        }

        
        // Update progress message
        const progressMessage =
            document.getElementById("studyProgressMessage");

        if (progressMessage) {
            if (data.planned_minutes === 0) {
                progressMessage.textContent =
                    "No study plan for today. Generate a plan to start learning.";
            } else if (data.progress_percent >= 100) {
                progressMessage.textContent =
                    "Great work! Today's study plan is complete.";
            } else if (data.completed_minutes > 0) {
                progressMessage.textContent =
                    `You've completed ${data.completed_minutes} of ${data.planned_minutes} study minutes. Keep going!`;
            } else {
                progressMessage.textContent =
                    "Your study plan is ready. Start learning to track your progress!";
            }
        }



    } catch (error) {
        console.error("Study plan dashboard error:", error);
    }
}


// Helper function to update HTML elements
function setText(elementId, value) {
    const element = document.getElementById(elementId);

    if (element) {
        element.textContent = value;
    }
}


// Display topic performance

function displayTopicPerformance(topics) {
    const topicList = document.getElementById("topicPerformanceList");

    if (!topicList) return;

    if (!topics || topics.length === 0) {
        topicList.innerHTML = `
            <p class="empty-message">
                No topic performance available yet.
                Complete an assessment first.
            </p>
        `;
        return;
    }

    topicList.innerHTML = "";

    topics.forEach((topic) => {
        const card = document.createElement("article");
        card.className = "topic-card";

        const rawScore = Number(
            topic.average_score ?? topic.score ?? 0
        );

        const score = Math.max(0, Math.min(100, rawScore));
        const correct =
            topic.total_correct ?? topic.correct_answers ?? 0;
        const wrong =
            topic.total_wrong ?? topic.wrong_answers ?? 0;

        const header = document.createElement("div");
        header.className = "topic-card-header";

        const topicName = document.createElement("h3");
        topicName.textContent =
            topic.topic_name || topic.name || "Topic";

        const scoreLabel = document.createElement("span");
        scoreLabel.className = "topic-score";
        scoreLabel.textContent = `${rawScore}%`;

        header.append(topicName, scoreLabel);

        const track = document.createElement("div");
        track.className = "progress-track";
        track.setAttribute("role", "progressbar");
        track.setAttribute("aria-label", `${topicName.textContent} score`);
        track.setAttribute("aria-valuemin", "0");
        track.setAttribute("aria-valuemax", "100");
        track.setAttribute("aria-valuenow", String(score));

        const fill = document.createElement("div");
        fill.className = "progress-fill";
        fill.style.width = `${score}%`;

        track.appendChild(fill);

        const details = document.createElement("div");
        details.className = "topic-details";

        const correctText = document.createElement("span");
        correctText.className = "correct-count";
        correctText.textContent = `✓ Correct: ${correct}`;

        const wrongText = document.createElement("span");
        wrongText.className = "wrong-count";
        wrongText.textContent = `✕ Wrong: ${wrong}`;

        details.append(correctText, wrongText);
        card.append(header, track, details);
        topicList.appendChild(card);
    });
}



async function loadWeeklyStudyProgress(userId) {
    const chart = document.getElementById("weeklyStudyChart");

    if (!chart) return;

    try {
        const response = await fetch(
            `${API_URL}/weekly-study-progress/${userId}`
        );

        if (!response.ok) {
            throw new Error("Unable to load weekly progress");
        }

        const data = await response.json();
        const weeklyProgress = data.weekly_progress || [];
        // Update Today's Study Progress separately
const today = new Date();
const todayKey =
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

const todayProgress = weeklyProgress.find(
    day => day.date === todayKey
);

const todayPlanned = Number(todayProgress?.planned_minutes || 0);
const todayCompleted = Number(todayProgress?.completed_minutes || 0);

const todayPercent = todayPlanned > 0
    ? Math.min(100, Number((todayCompleted / todayPlanned * 100).toFixed(1)))
    : 0;

setText("studyProgressPercent", `${todayPercent}%`);

const dailyBar = document.getElementById("studyProgressBar");

if (dailyBar) {
    dailyBar.style.width = `${todayPercent}%`;
}

const dailyMessage = document.getElementById("studyProgressMessage");

if (dailyMessage) {
    dailyMessage.textContent = todayPlanned === 0
        ? "No study plan for today. Generate a plan to start learning."
        : `You've completed ${todayCompleted} of ${todayPlanned} study minutes today.`;
}

        chart.innerHTML = "";

        if (weeklyProgress.length === 0) {
            chart.innerHTML = `
                <p class="empty-message">
                    No weekly study progress available yet.
                </p>
            `;
            return;
        }

        weeklyProgress.forEach((day) => {
            const dateLabel = new Date(day.date + "T12:00:00")
                .toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short"
                });

            const completed = Number(day.completed_minutes) || 0;
            const planned = Number(day.planned_minutes) || 0;

            const hasPlan = planned > 0;

            const progress = Math.max(
                0,
                Math.min(100, Number(day.progress_percent) || 0)
            );

            const row = document.createElement("div");
            row.className = "weekly-progress-row";

            if (!hasPlan) {
               row.innerHTML = `
                   <div class="weekly-progress-info">
                        <strong class="weekly-progress-date">${dateLabel}</strong>
                        <span class="weekly-progress-time">No plan</span>
                   </div>

                <p class="weekly-progress-caption">
                No study plan scheduled for this day.
                </p>
              `;

            chart.appendChild(row);
            return;
          }
            row.innerHTML = `
                <div class="weekly-progress-info">
                    <strong class="weekly-progress-date">
                        ${dateLabel}
                    </strong>

                    <span class="weekly-progress-time">
                        ${completed} / ${planned} min
                    </span>
                </div>

                <div
                    class="weekly-progress-track"
                    role="progressbar"
                    aria-label="Study progress for ${dateLabel}"
                    aria-valuemin="0"
                    aria-valuemax="100"
                    aria-valuenow="${progress}"
                >
                    <div
                        class="weekly-progress-fill"
                        style="width: ${progress}%"
                    ></div>
                </div>

                <p class="weekly-progress-caption">
                    ${progress}% completed
                </p>
            `;

            chart.appendChild(row);
        });

    } catch (error) {
        console.error("Weekly progress error:", error);

        chart.innerHTML = `
            <p class="empty-message">
                Unable to load weekly progress. Please try again.
            </p>
        `;
    }
}



async function loadStudyStreak(userId) {
    try {
        const response = await fetch(
            `${API_URL}/study-streak/${userId}`
        );

        if (!response.ok) {
            throw new Error("Failed to load study streak");
        }

        const data = await response.json();

        const streakElement =
            document.getElementById("currentStudyStreak");

        const messageElement =
            document.getElementById("studyStreakMessage");

        if (streakElement) {
            streakElement.textContent =
                `${data.current_streak} ${data.current_streak === 1 ? "Day" : "Days"}`;
        }

        if (messageElement) {
            messageElement.textContent = data.message;
        }

    } catch (error) {
        console.error("Study streak error:", error);
    }
}


async function loadWeakTopicRecommendations(userId) {
    const container = document.getElementById(
        "weakTopicRecommendations"
    );

    if (!container) return;

    try {
        const response = await fetch(
            `${API_URL}/weak-topic-recommendations/${userId}`
        );

        if (!response.ok) {
            throw new Error("Failed to load recommendations");
        }

        const data = await response.json();
        const recommendations = data.recommendations || [];

        container.innerHTML = "";

        if (recommendations.length === 0) {
            container.textContent =
                "Complete an assessment to receive personalized recommendations.";
            return;
        }

        recommendations.forEach((item) => {
            const card = document.createElement("article");
            card.className = "recommendation-card";

            const title = document.createElement("h3");
            title.textContent = item.topic_name;

            const priority = document.createElement("span");
            priority.className =
                `priority-badge priority-${item.priority.toLowerCase()}`;
            priority.textContent = `${item.priority} Priority`;

            const score = document.createElement("p");
            score.textContent =
                `Average Score: ${item.average_score}%`;

            const attempts = document.createElement("p");
            attempts.textContent =
                `Assessments: ${item.attempts}`;

            const advice = document.createElement("p");
            advice.textContent = item.recommendation;

            
        const practiceButton = document.createElement("button");
        practiceButton.textContent = "Practice Now";
        practiceButton.className = "practice-topic-btn";

        practiceButton.addEventListener("click", () => {
         window.location.href =
        `practice.html?topic_id=${item.topic_id}`;
        });

        card.append(
        title,
        priority,
        score,
        attempts,
        advice,
        practiceButton
        );

            container.appendChild(card);
        });

    } catch (error) {
        console.error("Weak topic recommendations error:", error);
        container.textContent =
            "Unable to load recommendations. Please try again.";
    }
}
