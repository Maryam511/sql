// The real backend: sends every request to api.php, which uses MySQL.

async function api(method, action, params = {}, body) {
  let response;
  try {
    response = await fetch("api.php?" + new URLSearchParams({ action, ...params }), {
      method,
      headers: { "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
    });
  } catch (e) {
    throw new Error("Cannot reach the server. Check that Apache or PHP is running.");
  }
  const reply = await response
    .json()
    .catch(() => ({
      ok: false,
      message: "This server cannot run api.php. It needs PHP 8.1 or newer, as README.md explains.",
    }));
  if (response.status === 401 && me) {
    me = null;
    closeModal();
    showLogin();
  }
  if (!reply.ok) throw new Error(reply.message);
  return reply.data;
}
const mysqlBackend = {
  note: "Changes are saved in MySQL.",
  passwords: true,
  async start() {
    let session;
    try {
      session = await api("GET", "session");
    } catch (e) {
      showLogin();
      $("loginHelp").textContent = e.message;
      $("demoLink").classList.remove("hidden");
      throw e;
    }
    if (session.user) await enter(session.user);
    else showLogin(session.setup_username);
  },
  load: () => api("GET", "all"),
  save: (table, data, isNew) => api(isNew ? "POST" : "PUT", "crud", { table }, data),
  remove: (table, id) => api("DELETE", "crud", { table, id }),
  reset: () => api("POST", "reset"),
  query: (key) => api("GET", "query", { key }),
};
async function enter(user) {
  me = user;
  await reload();
  $("avatar").textContent = user.username[0].toUpperCase();
  $("userName").textContent = user.username;
  $("userRole").textContent = user.role;
  $("login").classList.add("hidden");
  $("app").classList.remove("hidden");
}
// With a setupUsername, the form chooses the first administrator's password.
function showLogin(setupUsername = null) {
  const f = $("loginForm");
  f.reset();
  f.dataset.action = setupUsername ? "setup" : "login";
  $("loginTitle").textContent = setupUsername ? "First-time setup" : "Log in";
  $("loginHelp").textContent = setupUsername
    ? `Choose a password for the administrator "${setupUsername}". Use at least 8 characters.`
    : "Enter your username and password.";
  f.elements.username.value = setupUsername || "";
  f.elements.username.readOnly = !!setupUsername;
  f.elements.password.autocomplete = setupUsername ? "new-password" : "current-password";
  f.querySelector("[type=submit]").textContent = setupUsername ? "Save and log in" : "Log in";
  $("app").classList.add("hidden");
  $("login").classList.remove("hidden");
  f.elements[setupUsername ? "password" : "username"].focus();
}
$("loginForm").onsubmit = (e) => {
  e.preventDefault();
  const f = e.target;
  attempt(async () => {
    currentPage = "dashboard";
    await enter(
      await api(
        "POST",
        f.dataset.action,
        {},
        { username: f.elements.username.value, password: f.elements.password.value },
      ),
    );
  });
};
async function logOut() {
  await attempt(async () => {
    await api("POST", "logout");
    me = null;
    closeModal();
    showLogin();
  });
}
