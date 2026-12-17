
const generateBtn = document.getElementById("generateBtn");
const studyTime = document.getElementById("studyTime");
const message = document.getElementById("message");
const planResults = document.getElementById("planResults");

generateBtn.addEventListener("click", async () => {
    const userData = sessionStorage.getItem("user");

    if (!userData) {
        message.className = "error";
        message.textContent = "Please log in first, then open this page.";
        return;
    }

    let user;

    try {
        user = JSON.parse(userData);
    } catch {
        message.className = "error";
        message.textContent = "Your login session is invalid. Please log in again.";
        return;
    }

    if (!user || !user.id) {
        message.className = "error";
        message.textContent = "User ID is missing. Please log in again.";
        return;
    }

    generateBtn.disabled = true;
    message.className = "";
    message.textContent = "Generating your study plan...";
    planResults.innerHTML = "";

    try {
        const response = await fetch(
            `http://127.0.0.1:5000/generate-study-plan/${user.id}`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    available_minutes: Number(studyTime.value)
                })
            }
        );

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || "Could not generate the plan.");
        }

        message.className = "status";
        message.textContent =
            `Study plan created for ${data.available_minutes} minutes.`;
            

        planResults.innerHTML = (data.study_plan || []).map(item => `
            <article class="plan-card">
                <h3>${escapeHTML(item.topic_name)}</h3>
                <p>Assessment score: ${Number(item.average_score)}%</p>
                <p>Planned study time: ${Number(item.planned_minutes)} minutes</p>
                
                <p class="plan-status">Status: ${escapeHTML(item.status)}</p>
                <p class="plan-completed">Completed: ${Number(item.completed_minutes || 0)} minutes</p>

                <button
                   class="complete-plan-btn"
                   data-plan-id="${item.id}"
                   data-planned-minutes="${Number(item.planned_minutes)}"
                >
                   Mark as Completed
                </button>

            
            </article>
        `).join("");

    } catch (error) {
        message.className = "error";
        message.textContent = error.message;
    } finally {
        generateBtn.disabled = false;
    }
});

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}


document.addEventListener("click", async function (event) {
    const button = event.target.closest(".complete-plan-btn");

    if (!button) {
        return;
    }

    const planId = button.dataset.planId;
    const plannedMinutes = Number(button.dataset.plannedMinutes);

    if (!planId || !plannedMinutes) {
        alert("Study plan details are missing.");
        return;
    }

    const confirmed = confirm(
        `Mark this study plan as completed for ${plannedMinutes} minutes?`
    );

    if (!confirmed) {
        return;
    }

    try {
        button.disabled = true;

        const response = await fetch(
        `http://127.0.0.1:5000/complete-study-plan/${planId}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    completed_minutes: plannedMinutes
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Could not update study plan.");
        }

        alert("Study plan marked as completed!");

const card = button.closest(".plan-card");

if (card) {
    const statusParagraph = card.querySelector(".plan-status");
    const completedParagraph = card.querySelector(".plan-completed");

    if (statusParagraph) {
        statusParagraph.textContent = "Status: Completed";
    }

    if (completedParagraph) {
        completedParagraph.textContent =
            `Completed: ${plannedMinutes} minutes`;
    }

    button.textContent = "Completed ✓";
    button.disabled = true;
}

    } catch (error) {
        alert(error.message);
        button.disabled = false;
    }
});


async function loadSavedStudyPlans() {
    const userData = sessionStorage.getItem("user");

    if (!userData) {
        return;
    }

    const user = JSON.parse(userData);

    if (!user.id) {
        return;
    }

    try {
        const response = await fetch(
            `http://127.0.0.1:5000/study-plans/${user.id}`
        );

        const data = await response.json();

        if (!response.ok) {
            console.error(data.error || "Could not load study plans.");
            return;
        }

        const plans = data.study_plan || [];

        if (plans.length > 0) {
            planResults.innerHTML = plans.map(item => `
                <article class="plan-card">
                    <h3>${escapeHTML(item.topic_name)}</h3>
                    <p>Assessment score: ${Number(item.average_score)}%</p>
                    <p>Planned study time: ${Number(item.planned_minutes)} minutes</p>
                    <p class="plan-status">Status: ${escapeHTML(item.status)}</p>
                    <p class="plan-completed">Completed: ${Number(item.completed_minutes || 0)} minutes</p>
                    <button class="complete-plan-btn"
                        data-plan-id="${item.id}"
                        data-planned-minutes="${Number(item.planned_minutes)}"
                        ${item.status === "Completed" ? "disabled" : ""}>
                        ${item.status === "Completed" ? "Completed ✓" : "Mark as Completed"}
                    </button>
                </article>
            `).join("");
        }
    } catch (error) {
        console.error("Could not load saved study plans:", error);
    }
}

loadSavedStudyPlans();
