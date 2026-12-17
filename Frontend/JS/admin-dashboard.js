
document.addEventListener("DOMContentLoaded", async function () {
    const user = JSON.parse(sessionStorage.getItem("user") || "null");
    const token = sessionStorage.getItem("access_token");

    // Check admin login
    if (!user || user.role !== "admin" || !token) {
        window.location.href = "login.html";
        return;
    }

    // Logout
    const logoutBtn = document.getElementById("logoutBtn");

    if (logoutBtn) {
        logoutBtn.addEventListener("click", function () {
            sessionStorage.removeItem("user");
            sessionStorage.removeItem("access_token");
            window.location.href = "login.html";
        });
    }

    try {
        const response = await fetch(
            "http://127.0.0.1:5000/admin/dashboard",
            {
                method: "GET",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load dashboard.");
        }

        document.getElementById("totalStudents").textContent =
            data.total_students;

        document.getElementById("totalAssessments").textContent =
            data.total_assessments;

        document.getElementById("averagePerformance").textContent =
            `${data.average_performance}%`;

            const studentsList = document.getElementById("studentsList");

if (data.students && data.students.length > 0) {
    studentsList.innerHTML = "";

    data.students.forEach(student => {
        const card = document.createElement("div");
        card.className = "student-card";

        const name = document.createElement("h3");
        name.textContent = student.name;

        const email = document.createElement("p");
        email.textContent = student.email;

        const id = document.createElement("p");
        id.textContent = `Student ID: ${student.id}`;

        const viewButton = document.createElement("button");
viewButton.textContent = "View Details";
viewButton.className = "view-details-btn";

viewButton.addEventListener("click", function () {
    window.location.href =
        `student-details.html?id=${student.id}`;
});

card.append(name, email, id, viewButton);
studentsList.appendChild(card);
    });
} else {
    studentsList.textContent = "No students registered yet.";
}
const analyticsResponse = await fetch(
    "http://127.0.0.1:5000/admin/performance-analytics",
    {
        method: "GET",
        headers: {
            "Authorization": `Bearer ${token}`
        }
    }
);

const analyticsData = await analyticsResponse.json();

if (!analyticsResponse.ok) {
    throw new Error(analyticsData.error || "Unable to load analytics.");
}

const stats = analyticsData.overall_stats;

document.getElementById("analyticsTotalAssessments").textContent =
    stats.total_assessments;

document.getElementById("analyticsAverageScore").textContent =
    `${stats.average_score}%`;

document.getElementById("analyticsHighestScore").textContent =
    `${stats.highest_score}%`;

document.getElementById("analyticsLowestScore").textContent =
    `${stats.lowest_score}%`;

const performanceList = document.getElementById("studentPerformanceList");
performanceList.innerHTML = "";

analyticsData.student_performance.forEach(student => {
    const card = document.createElement("div");
    card.className = "student-card";

    const name = document.createElement("h3");
    name.textContent = student.student_name;

    const attempts = document.createElement("p");
    attempts.textContent = `Total Assessments: ${student.total_assessments}`;

    const score = document.createElement("p");
    score.textContent = `Average Score: ${student.average_score}%`;

    card.append(name, attempts, score);
    performanceList.appendChild(card);
});

const performanceData = analyticsData.student_performance;

const chartCanvas = document.getElementById("studentPerformanceChart");

new Chart(chartCanvas, {
    type: "bar",
    data: {
        labels: performanceData.map(student => student.student_name),
        datasets: [{
            label: "Average Performance (%)",
            data: performanceData.map(student => student.average_score),
            borderWidth: 1
        }]
    },
    options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
            y: {
                beginAtZero: true,
                max: 100,
                title: {
                    display: true,
                    text: "Average Score (%)"
                }
            }
        }
    }
});

const studyPlanResponse = await fetch(
    "http://127.0.0.1:5000/admin/study-plans",
    {
        method: "GET",
        headers: {
            "Authorization": `Bearer ${token}`
        }
    }
);

const studyPlanData = await studyPlanResponse.json();

if (!studyPlanResponse.ok) {
    throw new Error(studyPlanData.error || "Unable to load study plans.");
}

const studyPlanContainer = document.getElementById("adminStudyPlans");
studyPlanContainer.innerHTML = "";

studyPlanData.students.forEach(student => {
    const card = document.createElement("div");
    card.className = "student-card";

    const name = document.createElement("h3");
    name.textContent = student.student_name;

    const planned = document.createElement("p");
    planned.textContent = `Planned Minutes: ${student.planned_minutes}`;

    const completed = document.createElement("p");
    completed.textContent = `Completed Minutes: ${student.completed_minutes}`;

    const completedTopics = document.createElement("p");
    completedTopics.textContent = `Completed Topics: ${student.completed_topics}`;

    const pendingTopics = document.createElement("p");
    pendingTopics.textContent = `Pending Topics: ${student.pending_topics}`;

    card.append(name, planned, completed, completedTopics, pendingTopics);
    studyPlanContainer.appendChild(card);
});

    } catch (error) {
        console.error("Admin Dashboard Error:", error);

        document.getElementById("studentsList").textContent =
            "Could not load admin dashboard data.";
    }
});
