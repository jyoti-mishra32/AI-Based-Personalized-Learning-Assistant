document.addEventListener("DOMContentLoaded", async function () {

    const user = JSON.parse(sessionStorage.getItem("user") || "null");

    console.log("Logged in user:", user);

    if (!user) {
        window.location.href = "login.html";
        return;
    }

    try {
        const response = await fetch(
            "http://127.0.0.1:5000/student/progress/" + user.id
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load progress.");
        }

        // Daily Progress
        document.getElementById("dailyStudyTime").textContent =
            data.daily_study_minutes + " min";

        document.getElementById("dailyCompletedTopics").textContent =
            data.daily_completed_topics;

        document.getElementById("dailyProgressPercent").textContent =
            data.daily_progress + "%";

        // Weekly Progress
        document.getElementById("weeklyStudyTime").textContent =
            data.weekly_study_minutes + " min";

        document.getElementById("weeklyCompletedTopics").textContent =
            data.weekly_completed_topics;

        document.getElementById("weeklyProgressPercent").textContent =
            data.weekly_progress + "%";

            // All-Time Progress
document.getElementById("allPlannedMinutes").textContent =
    data.all_planned_minutes + " min";

document.getElementById("allCompletedMinutes").textContent =
    data.all_completed_minutes + " min";

document.getElementById("allCompletedTopics").textContent =
    data.all_completed_topics;

document.getElementById("allProgressPercent").textContent =
    data.all_progress + "%";

    } catch (error) {
        console.error("Progress Error:", error);
    }
});