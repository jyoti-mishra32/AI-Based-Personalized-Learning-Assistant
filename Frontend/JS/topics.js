document.addEventListener("DOMContentLoaded", async function () {

    const topicsList = document.getElementById("topicsList");
    const topicsMessage = document.getElementById("topicsMessage");
    const subjectTitle = document.getElementById("subjectTitle");
    const logoutBtn = document.getElementById("logoutBtn");

    // Check login
    const userData = sessionStorage.getItem("user");

    if (!userData) {
        window.location.href = "login.html";
        return;
    }

    // Logout functionality
    if (logoutBtn) {
        logoutBtn.addEventListener("click", function (event) {
            event.preventDefault();
            sessionStorage.removeItem("user");
            window.location.href = "login.html";
        });
    }

    // Get subject ID from URL
    const params = new URLSearchParams(window.location.search);
    const subjectId = params.get("subject_id");

    if (!subjectId || !/^\d+$/.test(subjectId)) {
        subjectTitle.textContent = "Explore Topics";
        topicsMessage.textContent =
            "Please select a subject from the Subjects page.";
        return;
    }

    try {
        topicsMessage.textContent = "Loading topics...";

        // Fetch subject details
        const subjectsResponse = await fetch(
            "http://127.0.0.1:5000/subjects"
        );

        if (!subjectsResponse.ok) {
            throw new Error("Could not load subjects.");
        }

        const subjectsData = await subjectsResponse.json();
        const subjects = subjectsData.subjects || [];

        const selectedSubject = subjects.find(
            subject => Number(subject.id) === Number(subjectId)
        );

        if (selectedSubject) {
            subjectTitle.textContent =
                (selectedSubject.subject_name ||
                 selectedSubject.name ||
                 "Subject") + " Topics";
        }

        // Fetch topics for the selected subject
        const response = await fetch(
            `http://127.0.0.1:5000/topics/${subjectId}`
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not load topics.");
        }

        const topics = data.topics || [];

        topicsList.replaceChildren();

        if (topics.length === 0) {
            topicsMessage.textContent =
                "No topics available for this subject yet.";
            return;
        }

        topicsMessage.textContent =
            `${topics.length} topics available. Choose one to continue.`;

        topics.forEach(function (topic, index) {

            const topicName =
                topic.topic_name ||
                topic.name ||
                topic.title ||
                "Topic";

            const topicDescription =
                topic.description ||
                "Explore this topic and strengthen your understanding.";

            const topicId = topic.id;

            const card = document.createElement("article");
            card.className = "topic-card";

            const number = document.createElement("span");
            number.className = "topic-number";
            number.textContent = String(index + 1).padStart(2, "0");

            const heading = document.createElement("h2");
            heading.textContent = topicName;

            const description = document.createElement("p");
            description.textContent = topicDescription;

            const button = document.createElement("a");
            button.className = "topic-btn";
            button.textContent = "Start Learning";
            button.href =
                `practice.html?topic_id=${encodeURIComponent(topicId)}`;

            card.append(number, heading, description, button);
            topicsList.appendChild(card);
        });

    } catch (error) {
        console.error("Topics error:", error);

        topicsMessage.textContent =
            "Could not load topics. Please check the Flask server and try again.";
    }

});