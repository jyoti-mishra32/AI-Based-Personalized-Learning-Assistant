document.addEventListener("DOMContentLoaded", async function () {

    const subjectsList = document.getElementById("subjectsList");
    const subjectsMessage = document.getElementById("subjectsMessage");
    const logoutBtn = document.getElementById("logoutBtn");

    // Logout functionality
    if (logoutBtn) {
        logoutBtn.addEventListener("click", function (event) {
            event.preventDefault();

            sessionStorage.removeItem("user");
            window.location.href = "login.html";
        });
    }

    // Check login
    const userData = sessionStorage.getItem("user");

    if (!userData) {
        window.location.href = "login.html";
        return;
    }

    // Load subjects from Flask API
    try {
        subjectsMessage.textContent = "Loading subjects...";

        const response = await fetch(
            "http://127.0.0.1:5000/subjects"
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Unable to load subjects.");
        }

        const subjects = data.subjects || [];

        subjectsList.replaceChildren();

        if (subjects.length === 0) {
            subjectsMessage.textContent = "No subjects available yet.";
            return;
        }

        subjectsMessage.textContent =
            `Explore ${subjects.length} available subjects.`;

        subjects.forEach(function (subject) {

            const subjectName =
                subject.subject_name ||
                subject.name ||
                subject.title ||
                "Subject";

            const subjectId = subject.id;

            const card = document.createElement("div");
            card.className = "subject-card";

            const icon = document.createElement("div");
            icon.className = "subject-icon";
            icon.textContent = "📘";

            const heading = document.createElement("h2");
            heading.textContent = subjectName;

            const description = document.createElement("p");
            description.textContent =
                subject.description ||
                `Learn ${subjectName} and strengthen your concepts through practice.`;

            const button = document.createElement("a");
            button.className = "subject-btn";
            button.textContent = "Explore Topics";
            button.href = `topics.html?subject_id=${encodeURIComponent(subjectId)}`;

            card.append(icon, heading, description, button);
            subjectsList.appendChild(card);
        });

    } catch (error) {
        console.error("Subjects error:", error);

        subjectsMessage.textContent =
            "Could not load subjects. Please check that Flask is running.";
    }

});
