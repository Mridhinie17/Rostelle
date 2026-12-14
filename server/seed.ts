import type { Data } from "../core/model.ts";
export function sample(): Data {
  const names =
    "Aanya Rao,Ishaan Sen,Meera Shah,Kabir Nair,Diya Gill,Arjun Bose,Tara Iyer,Rohan Das,Neha Roy,Adil Khan,Sara Dutt,Kunal Jain,Anika Kapoor,Dev Rao,Leena Joshi,Omar Ali,Avni Gupta,Veer Patel,Mira Raj,Aliya Sethi,Nikhil Garg,Riya Malik,Tanvi Paul,Neil Thomas,Zoya Mir,Aryan Sood,Naina Menon,Samir Kaur,Kavya Desai,Anil Bhat,Ira Verma,Rehan Paul".split(
      ",",
    );
  const brands =
    "Loom & Leaf,Juniper,Kindred,Cloud Atlas,Vela Studio,Daybreak,Moss Home,Silk Route,Nori,Paper Kite,Solace,Mint Lane,Indigo Bay,Terra Goods,Honeycomb,Sunday Co,Cedar Works,Salt House,Lumen,Drift".split(
      ",",
    );
  const all = [0, 1, 2, 3, 4, 5, 6];
  const s: Data = {
    settings: {
      rest: 1,
      max: 6,
      capacity: 100,
      backup: true,
      preference: 20,
      fairness: 10,
      mixed: false,
      comp: true,
    },
    pods: ["Aurora", "Meridian", "Orion", "Solstice"].map((name, i) => ({
      name,
      id: "p" + i,
      lead: "e" + (8 * i + 6),
    })),
    people: names.map((name, i) => ({
      name,
      id: "e" + i,
      code: "LD-" + (101 + i),
      pod: "p" + Math.floor(i / 8),
      active: true,
      days: all,
      preferred: [[1, 2, 0, 3, 4, 5, 0, 6][i % 8]],
      rest: i % 8 === 7 ? 2 : 1,
      shifts: i % 8 === 3 ? ["Late"] : ["Day", "Late"],
    })),
    brands: brands.map((name, i) => ({
      name,
      id: "b" + i,
      pod: "p" + Math.floor(i / 5),
      active: true,
    })),
    processes: [
      "Customer Support",
      "Abandoned Cart Conversions",
      "Retention",
      "Non-Delivery Reports",
    ].map((name, i) => ({
      name,
      id: "t" + i,
      code: ["CS", "ACC", "RET", "NDR"][i],
    })),
    rules: [],
    allocations: [],
    holidays: ["2026-07-15", "2026-08-15", "2026-12-25", "2027-01-26"].map(
      (date, i) => ({
        date,
        id: "h" + i,
        name: ["Founders Day", "Independence Day", "Christmas", "Republic Day"][
          i
        ],
      }),
    ),
    requests: [0, 6, 11, 17, 26].map((i, j) => ({
      id: "q" + i,
      person: "e" + i,
      from: "2026-07-" + (10 + (j === 1 ? 0 : j * 4)),
      to: "2026-07-" + (10 + (j === 1 ? 0 : j * 4)),
      kind: j === 2 ? "Comp-off" : "Leave",
      status: "Approved",
      comment: "",
    })),
  };
  s.brands.forEach((b, i) => {
    const base = 8 * Math.floor(i / 5),
      j = i % 5;
    for (const t of [0, 1 + (j % 3)]) {
      const id = "r" + s.rules.length;
      s.rules.push({
        id,
        brand: b.id,
        process: "t" + t,
        days: t || j === 2 ? all.slice(1) : all,
        holidays: !t && j !== 1 && j !== 2,
        minimum: j === 4 && !t ? 2 : 1,
        weekday: {},
        dates: {},
        shift: j === 3 ? "Late" : "Day",
        load: t ? 30 : 50,
        exclusive: false,
      });
      function allocate(k: number, kind: "Primary" | "Backup" | "Reserve") {
        s.allocations.push({
          id: "a" + s.allocations.length,
          person: "e" + (base + k),
          rule: id,
          kind,
        });
      }
      allocate(j, "Primary");
      if (j === 4 && !t) allocate(5, "Primary");
      allocate(6, "Backup");
      if (i === 0 && !t) allocate(15, "Reserve");
      allocate(7, i === 0 && !t ? "Reserve" : "Backup");
      if (j === 4 && t) allocate(5, "Backup");
      if (j === 4 && t) allocate(1, "Primary");
    }
  });
  return s;
}
