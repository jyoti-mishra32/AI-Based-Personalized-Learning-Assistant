
const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const message = document.getElementById("loginMessage");
        const button = loginForm.querySelector("button[type='submit']");

        message.textContent = "Logging in...";
        button.disabled = true;

        try {
            const response = await fetch("http://127.0.0.1:5000/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    email: email,
                    password: password
                })
            });

            const data = await response.json();

            if (!response.ok) {
                message.textContent = data.error || "Login failed.";
                return;
            }

            // Save basic user information for the frontend
            sessionStorage.setItem("user", JSON.stringify(data.user));
            sessionStorage.setItem("access_token", data.access_token);
            console.log("Login response user:", data.user);
            console.log("Saved user:", sessionStorage.getItem("user"));

            message.textContent = "Login successful! Opening dashboard...";

            // Dashboard page will be created in a later step
            if (data.user.role === "admin") {
               window.location.href = "admin-dashboard.html";
            } else {
                window.location.href = "dashboard.html";
            }

        } catch (error) {
            message.textContent =
                "Cannot connect to server. Please check whether Flask is running.";
            console.error("Login error:", error);
        } finally {
            button.disabled = false;
        }
    });
}


const registerForm = document.getElementById("registerForm");

if (registerForm) {
    registerForm.addEventListener("submit", async function (event) {
        event.preventDefault();

        const name = document.getElementById("name").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;
        const message = document.getElementById("registerMessage");
        const button = registerForm.querySelector("button[type='submit']");

        message.textContent = "Creating your account...";
        button.disabled = true;

        try {
            const response = await fetch("http://127.0.0.1:5000/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name: name,
                    email: email,
                    password: password
                })
            });

            const data = await response.json();

            if (!response.ok) {
                message.textContent = data.error || "Registration failed.";
                return;
            }

            message.textContent = "Registration successful! Please log in.";

            registerForm.reset();

            setTimeout(() => {
                window.location.href = "login.html";
            }, 1500);

        } catch (error) {
            message.textContent =
                "Cannot connect to server. Check whether Flask is running.";
            console.error("Registration error:", error);
        } finally {
            button.disabled = false;
        }
    });
}
