
const API_URL = "http://127.0.0.1:5000";

document.addEventListener("DOMContentLoaded", async function () {
    const questionsList = document.getElementById("questionsList");
    const practiceMessage = document.getElementById("practiceMessage");
    const practiceTitle = document.getElementById("practiceTitle");
    const practiceForm = document.getElementById("practiceForm");
    const submitBtn = document.getElementById("submitBtn");
    const resultSection = document.getElementById("resultSection");
    const resultMessage = document.getElementById("resultMessage");
    const retryBtn = document.getElementById("retryBtn");
    const logoutBtn = document.getElementById("logoutBtn");

    // Check whether the student is logged in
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

    // Get topic ID from the URL
    const params = new URLSearchParams(window.location.search);
    const topicId = params.get("topic_id");
    console.log("Topic ID:", topicId);
    console.log("Current URL:", window.location.href);
    
    if (!topicId || !/^\d+$/.test(topicId)) {
        practiceMessage.textContent =
            "Please select a valid topic before starting practice.";
        practiceForm.hidden = true;
        return;
    }

    let questions = [];

    let assessmentId = null;
    // Load questions from Flask
    async function loadQuestions() {
        try {
            practiceMessage.textContent = "Loading questions...";
            questionsList.replaceChildren();
            resultSection.hidden = true;
            practiceForm.hidden = false;
            submitBtn.hidden = true;
            submitBtn.disabled = false;

            const url = `${API_URL}/questions/${topicId}`;
            console.log("Loading questions from:", url);

            const response = await fetch(url);
            const data = await response.json();

            console.log("Questions API response:", data);

            if (!response.ok) {
                throw new Error(
                    data.error || `Unable to load questions (${response.status}).`
                );
            }

            questions = data.questions || [];
            
const assessmentResponse = await fetch(
    `${API_URL}/create-assessment`,
    {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            user_id: user.id,
            topic_id: Number(topicId)
        })
    }
);

const assessmentData = await assessmentResponse.json();

if (!assessmentResponse.ok) {
    throw new Error(
        assessmentData.error || "Could not create assessment."
    );
}

assessmentId = assessmentData.assessment_id;

console.log("Assessment ID:", assessmentId);


            if (questions.length === 0) {
                practiceMessage.textContent =
                    "No questions are available for this topic yet.";
                practiceForm.hidden = true;
                return;
            }

            practiceTitle.textContent = "Practice Questions";
            practiceMessage.textContent =
                `${questions.length} questions available. Answer every question.`;

            // Display questions and options
            questions.forEach(function (question, index) {
                const card = document.createElement("article");
                card.className = "question-card";

                const number = document.createElement("span");
                number.className = "question-number";
                number.textContent = `QUESTION ${index + 1}`;

                const heading = document.createElement("h3");
                heading.textContent = question.question_text;

                const optionsList = document.createElement("div");
                optionsList.className = "options-list";

                const options = [
                    { key: "a", text: question.option_a },
                    { key: "b", text: question.option_b },
                    { key: "c", text: question.option_c },
                    { key: "d", text: question.option_d }
                ].filter(function (option) {
                    return option.text !== null &&
                           option.text !== undefined &&
                           option.text !== "";
                });

                options.forEach(function (option) {
                    const label = document.createElement("label");
                    label.className = "option-label";

                    const radio = document.createElement("input");
                    radio.type = "radio";
                    radio.name = `question_${question.id}`;
                    radio.value = option.key;
                    radio.required = true;

                    const text = document.createElement("span");
                    text.textContent = option.text;

                    label.append(radio, text);
                    optionsList.appendChild(label);
                });

                card.append(number, heading, optionsList);
                questionsList.appendChild(card);
            });

            submitBtn.hidden = false;

        } catch (error) {
            console.error("Question loading error:", error);
            questions = [];
            practiceForm.hidden = true;
            practiceMessage.textContent =
                `Could not load questions: ${error.message}`;
        }
    }

    // Submit answers
    practiceForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        if (questions.length === 0) {
            practiceMessage.textContent = "There are no questions to submit.";
            return;
        }

        if (!practiceForm.reportValidity()) {
            return;
        }

        const answers = [];

        questions.forEach(function (question) {
            const selected = practiceForm.querySelector(
                `input[name="question_${question.id}"]:checked`
            );

            if (selected) {
              answers.push({
                question_id: question.id,
                selected_answer: selected.value
              });
            }
        });

        try {
            submitBtn.disabled = true;
            submitBtn.textContent = "Submitting...";
            practiceMessage.textContent = "Evaluating your answers...";

            console.log("Submitting answers:", answers);
            console.log("User ID:", user.id);
            console.log("Topic ID:", topicId);

            const response = await fetch(`${API_URL}/submit-assessment`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                
          body: JSON.stringify({
          user_id: user.id,
          assessment_id: assessmentId,
          answers: answers
          })

            });

            const data = await response.json();
            console.log("Assessment API response:", data);

            if (!response.ok) {
                throw new Error(
                    data.error ||
                    `Assessment submission failed (${response.status}).`
                );
            }

            const correct = Number(data.correct_answers ?? 0);
            const total = Number(data.total_questions ?? questions.length);
            const wrong = Number(data.wrong_answers ?? total - correct);
            const score = Math.round((correct / total) * 100);

            resultMessage.textContent =
                `Your Score: ${score}%. Correct Answers: ${correct} out of ${total}. Wrong Answers: ${wrong}.`;

            resultSection.hidden = false;
            practiceMessage.textContent =
                "Assessment submitted successfully!";
            submitBtn.hidden = true;

            resultSection.scrollIntoView({
                behavior: "smooth",
                block: "center"
            });

        } catch (error) {
            console.error("Assessment submission error:", error);
            practiceMessage.textContent =
                `Could not submit assessment: ${error.message}`;
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = "Submit Answers";
        }
    });

    // Retry practice
    if (retryBtn) {
        retryBtn.addEventListener("click", async function () {
            practiceForm.reset();
            await loadQuestions();

            window.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        });
    }

    // Start loading questions
    await loadQuestions();
});
