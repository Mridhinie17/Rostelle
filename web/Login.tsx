import { useState } from "react";
import {
  ArrowRight,
  BriefcaseBusiness,
  Users,
  UserRound,
  Eye,
  EyeOff,
} from "lucide-react";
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
  busy,
}: {
  login: (id: string, password: string) => void;
  busy: boolean;
}) {
  const [id, set] = useState("manager"),
    [pass, password] = useState("RostelleDemo!"),
    [show, toggle] = useState(false);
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
            login(id, pass);
          }}
        >
          <div className="kicker">Workspace access</div>
          <h1>Welcome back</h1>
          <p>Choose a demo role or enter your credentials.</p>
          <div className="roles">
            {[BriefcaseBusiness, Users, UserRound].map((Icon, i) => {
              const value = ["manager", "lead1", "employee"][i];
              return (
                <button
                  type="button"
                  key={i}
                  className={
                    (i === 1 ? id.startsWith("lead") : id === value)
                      ? "selected"
                      : ""
                  }
                  onClick={() => {
                    set(value);
                    password("RostelleDemo!");
                  }}
                >
                  <Icon size={20} />
                  {["Manager", "Pod lead", "Employee"][i]}
                </button>
              );
            })}
          </div>
          <label>
            Username
            <input
              list="accounts"
              autoComplete="username"
              required
              value={id}
              onChange={(e) => set(e.target.value)}
            />
          </label>
          <datalist id="accounts">
            {["manager", "lead1", "lead2", "lead3", "lead4", "employee"].map(
              (x) => (
                <option key={x}>{x}</option>
              ),
            )}
          </datalist>
          <label>
            Password
            <div className="pwd">
              <input
                required
                autoComplete="current-password"
                type={show ? "text" : "password"}
                value={pass}
                onChange={(e) => password(e.target.value)}
              />
              <button
                type="button"
                aria-label="Show password"
                onClick={() => toggle(!show)}
              >
                {show ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </label>
          <button disabled={busy} className="gold">
            {busy ? "Signing in…" : "Sign in"}
            <ArrowRight />
          </button>
          <small>Shared demo workspace · Fictional data only</small>
        </form>
      </div>
    </main>
  );
}
