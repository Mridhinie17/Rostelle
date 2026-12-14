import { useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
export function Brand() {
  return <div className="logo">Rostelle</div>;
}
export function Landscape() {
  return (
    <svg className="art" viewBox="0 0 600 540" aria-hidden="true">
      <defs>
        <linearGradient id="sun" x2="0" y2="100%">
          <stop stopColor="#efd59b" />
          <stop offset="1" stopColor="#b5803e" />
        </linearGradient>
      </defs>
      {[178, 188, 242].map((r) => (
        <circle
          key={r}
          cx="298"
          cy="330"
          r={r}
          fill="none"
          stroke="#dfbe7d"
          strokeWidth=".65"
          strokeDasharray={r === 242 ? "2 6" : ""}
          opacity=".55"
        />
      ))}
      {Array.from({ length: 76 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 173) % 600}
          cy={((i * i * 183) % 315) + 58}
          r={(i % 3) * 0.42 + 0.4}
          fill="#eed195"
          opacity=".65"
        />
      ))}
      <path
        d="M298 64v62m-10-38 10-24 10 24-10 23Z"
        stroke="#ddbb78"
        fill="none"
      />
      <circle cx="298" cy="293" r="92" fill="url(#sun)" />
      {Array.from({ length: 15 }, (_, i) => (
        <path
          key={i}
          d={`M207 ${289 + i * 5}h182`}
          stroke="#173334"
          strokeWidth={i * 0.15}
        />
      ))}
      {[
        "M-20 260 Q80 238 191 316 T432 320 T650 227",
        "M-10 340 Q125 250 275 364 T650 286",
        "M-20 390 C200 500 380 187 630 360",
        "M-20 320 C260 330 281 548 650 356",
        "M-20 500 C162 566 412 272 640 445",
      ].map((d, j) => (
        <g key={d}>
          <path
            d={d + "V600H-20Z"}
            fill={["#33605a", "#244943", "#183d3b", "#112f31", "#102729"][j]}
          />
          {Array.from({ length: 37 }, (_, i) => (
            <path
              key={i}
              d={d}
              transform={`translate(0 ${i * 4})`}
              fill="none"
              stroke={j % 2 ? "#79ad99" : "#e1b871"}
              opacity={i === 0 ? 0.92 : 0.55 - i * 0.012}
              strokeWidth={i === 0 ? 1.5 : 0.8}
            />
          ))}
        </g>
      ))}
    </svg>
  );
}
export function Login({
  login,
  register,
  onError,
  busy,
}: {
  login: (id: string, password: string) => void;
  register: (data: {
    id: string;
    password: string;
    role: "Manager" | "Employee";
    name?: string;
  }) => void;
  onError: (message: string) => void;
  busy: boolean;
}) {
  const [mode, setMode] = useState<"login" | "register">("login"),
    [id, setId] = useState(""),
    [pass, setPass] = useState(""),
    [confirm, setConfirm] = useState(""),
    [name, setName] = useState(""),
    [role, setRole] = useState<"Manager" | "Employee">("Manager"),
    [show, setShow] = useState(false);

  function switchMode(next: "login" | "register") {
    setMode(next);
    setPass("");
    setConfirm("");
    onError("");
  }

  return (
    <main className="welcome">
      <div className="split">
        <section className="cover">
          <Brand />
          <div className="kicker">Smart roster management</div>
          <Landscape />
        </section>
        <form
          className="signin"
          onSubmit={(e) => {
            e.preventDefault();
            if (mode === "login") {
              login(id.trim(), pass);
              return;
            }
            if (pass !== confirm) {
              onError("Passwords do not match");
              return;
            }
            register({
              id: id.trim(),
              password: pass,
              role,
              ...(role === "Employee" ? { name: name.trim() } : {}),
            });
          }}
        >
          <div className="kicker">Workspace access</div>
          <h1>{mode === "login" ? "Welcome back" : "New registration"}</h1>
          <p>
            {mode === "login"
              ? "Sign in with your workspace credentials."
              : "Create a new account to save in the workspace."}
          </p>
          {mode === "register" && (
            <>
              <label>
                Role
                <select
                  value={role}
                  onChange={(e) =>
                    setRole(e.target.value as "Manager" | "Employee")
                  }
                >
                  <option value="Manager">Manager</option>
                  <option value="Employee">Employee</option>
                </select>
              </label>
              {role === "Employee" && (
                <label>
                  Full name
                  <input
                    required
                    autoComplete="name"
                    placeholder="Enter your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
              )}
            </>
          )}
          <label>
            Username
            <input
              autoComplete="username"
              required
              placeholder={
                mode === "login" ? "Enter your username" : "Choose a username"
              }
              pattern={
                mode === "register" ? "[a-zA-Z0-9._-]{2,40}" : undefined
              }
              title={
                mode === "register"
                  ? "2–40 characters: letters, numbers, ., _, or -"
                  : undefined
              }
              value={id}
              onChange={(e) => setId(e.target.value)}
            />
          </label>
          <label>
            Password
            <div className="pwd">
              <input
                required
                minLength={mode === "register" ? 6 : undefined}
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                placeholder={
                  mode === "login"
                    ? "Enter your password"
                    : "At least 6 characters"
                }
                type={show ? "text" : "password"}
                value={pass}
                onChange={(e) => setPass(e.target.value)}
              />
              <button
                type="button"
                aria-label="Show password"
                onClick={() => setShow(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          {mode === "register" && (
            <label>
              Confirm password
              <input
                required
                minLength={6}
                autoComplete="new-password"
                placeholder="Re-enter your password"
                type={show ? "text" : "password"}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
              />
            </label>
          )}
          <button disabled={busy} className="gold">
            {busy
              ? mode === "login"
                ? "Signing in…"
                : "Creating account…"
              : mode === "login"
                ? "Sign in"
                : "Create account"}
            <ArrowRight />
          </button>
          <div className="authSwitch">
            <span>
              {mode === "login"
                ? "New to this workspace?"
                : "Already have an account?"}
            </span>
            <button
              type="button"
              onClick={() =>
                switchMode(mode === "login" ? "register" : "login")
              }
            >
              {mode === "login" ? "New registration" : "Sign in"}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
