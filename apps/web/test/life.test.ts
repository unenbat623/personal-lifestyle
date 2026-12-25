import { expect, test, vi } from "vitest";
import { addDays, todayIn } from "../worker/lib/dates";
import { testApi } from "./setup";

const t = testApi();
const today = () => todayIn("Asia/Ulaanbaatar");
const user = async (email = "life@test.mn") => (await t.register(email)).access_token;

test("task flow", async () => {
  const token = await user();
  const created = await t.call("POST", "/tasks", { token, body: { title: "Дасгал хийх", priority: "high", due_date: today() } });
  expect(created.status).toBe(201);
  expect(created.body).toEqual({
    id: expect.any(String), title: "Дасгал хийх", description: null, status: "planned", priority: "high",
    due_date: today(), completed_at: null, created_at: expect.any(String),
  });
  const path = `/tasks/${created.body.id}`;
  expect((await t.call("GET", "/tasks", { token })).body).toHaveLength(1);
  const done = await t.call("PATCH", path, { token, body: { status: "completed" } });
  expect(done.status).toBe(200);
  expect(done.body.completed_at).not.toBeNull();
  // A change that does not mention the status leaves the rest alone.
  expect((await t.call("PATCH", path, { token, body: { title: "Гүйх" } })).body).toEqual({ ...done.body, title: "Гүйх" });
  expect((await t.call("PATCH", path, { token, body: { status: "planned" } })).body.completed_at).toBeNull();
  expect((await t.call("PATCH", path, { token, body: { clear_due_date: true } })).body.due_date).toBeNull();
  expect((await t.call("DELETE", path, { token })).status).toBe(204);
  expect((await t.call("GET", "/tasks", { token })).body).toEqual([]);
});

test("tasks are listed by due date with undated ones last, and can be filtered", async () => {
  const token = await user();
  for (const [title, due_date] of [["c", null], ["b", "2026-02-02"], ["a", "2026-01-01"]]) {
    await t.call("POST", "/tasks", { token, body: { title, due_date } });
  }
  const titles = async (query = "") => (await t.call("GET", `/tasks${query}`, { token })).body.map((task: { title: string }) => task.title);
  expect(await titles()).toEqual(["a", "b", "c"]);
  expect(await titles("?status_filter=completed")).toEqual([]);
});

test("bad task input is refused", async () => {
  const token = await user();
  for (const body of [{}, { title: "" }, { title: "x", priority: "urgent" }, { title: "x", due_date: "2026-02-30" }, { title: "x".repeat(256) }]) {
    expect((await t.call("POST", "/tasks", { token, body })).status).toBe(422);
  }
});

test("nobody reaches another person's data", async () => {
  const [a, b] = [await user("a@test.mn"), await user("b@test.mn")];
  const make = async (path: string, body: object) => (await t.call("POST", path, { token: a, body })).body.id;
  const task = await make("/tasks", { title: "Нууц" });
  const goal = await make("/goals", { title: "Нууц" });
  const habit = await make("/habits", { name: "Нууц" });
  await t.call("PUT", `/journal/${today()}`, { token: a, body: { content: "Нууц" } });

  for (const path of ["/tasks", "/goals", "/habits", "/journal"]) {
    expect((await t.call("GET", path, { token: b })).body).toEqual([]);
    expect((await t.call("GET", path)).status).toBe(401);
  }
  const attempts: [string, string, object?][] = [
    ["PATCH", `/tasks/${task}`, { title: "hack" }], ["DELETE", `/tasks/${task}`],
    ["PATCH", `/goals/${goal}`, { title: "hack" }], ["DELETE", `/goals/${goal}`],
    ["POST", `/habits/${habit}/toggle`, { date: today() }], ["DELETE", `/habits/${habit}`],
    ["GET", `/journal/${today()}`],
  ];
  for (const [method, path, body] of attempts) {
    expect((await t.call(method, path, { token: b, body })).status, `${method} ${path}`).toBe(404);
    expect((await t.call(method, path, { body })).status, `anonymous ${method} ${path}`).toBe(401);
  }
  await t.call("DELETE", `/journal/${today()}`, { token: b });
  expect((await t.call("GET", `/journal/${today()}`, { token: a })).body.content).toBe("Нууц");
  expect((await t.call("GET", "/tasks", { token: a })).body[0].title).toBe("Нууц");
});

test("habit toggle, streak and archive", async () => {
  const token = await user();
  const habit = (await t.call("POST", "/habits", { token, body: { name: "Ном унших", emoji: "📚" } })).body;
  expect(habit).toMatchObject({ color: "#6366f1", target_per_week: 7, done_today: false, streak: 0 });
  expect(habit.week).toHaveLength(7);
  expect(habit.week[6].date).toBe(today());
  const toggle = async (date: string) => (await t.call("POST", `/habits/${habit.id}/toggle`, { token, body: { date } }));

  expect((await toggle(today())).body).toMatchObject({ done_today: true, streak: 1 });
  expect((await toggle(today())).body).toMatchObject({ done_today: false, streak: 0 });
  await toggle(addDays(today(), -2));
  // Yesterday keeps the streak alive although today is not done yet.
  expect((await toggle(addDays(today(), -1))).body).toMatchObject({ done_today: false, streak: 2 });
  expect((await toggle(addDays(today(), 1))).status).toBe(422);

  expect((await t.call("DELETE", `/habits/${habit.id}`, { token })).status).toBe(204);
  expect((await t.call("GET", "/habits", { token })).body).toEqual([]);
  expect((await toggle(today())).status).toBe(404);
});

test("today is the user's day, not the server's", async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-03-01T20:00:00Z") });
  try {
    expect(todayIn("Asia/Ulaanbaatar")).toBe("2026-03-02");
    const token = await user();
    expect((await t.call("PUT", "/journal/2026-03-02", { token, body: { content: "Өглөө" } })).status).toBe(200);
    expect((await t.call("PUT", "/journal/2026-03-03", { token, body: { content: "Маргааш" } })).status).toBe(422);
  } finally {
    vi.useRealTimers();
  }
});

test("goal flow", async () => {
  const token = await user();
  const goal = (await t.call("POST", "/goals", { token, body: { title: "10кг хасах", category: "health", target_value: 10, unit: "кг" } })).body;
  expect(goal).toMatchObject({ status: "active", current_value: 0, target_value: 10 });
  expect((await t.call("PATCH", `/goals/${goal.id}`, { token, body: { current_value: 4 } })).body.current_value).toBe(4);
  expect((await t.call("PATCH", `/goals/${goal.id}`, { token, body: { target_value: 0 } })).status).toBe(422);
  expect((await t.call("DELETE", `/goals/${goal.id}`, { token })).status).toBe(204);
});

test("journal upsert", async () => {
  const token = await user();
  const put = (content: string, mood: number) => t.call("PUT", `/journal/${today()}`, { token, body: { content, mood } });
  const first = await put("Сайхан өдөр", 4);
  expect(first.status).toBe(200);
  const second = await put("Засварласан", 5);
  expect(second.body).toMatchObject({ id: first.body.id, content: "Засварласан", mood: 5 });
  expect((await put("x", 6)).status).toBe(422);
  expect((await t.call("GET", "/journal", { token })).body).toHaveLength(1);
  expect((await t.call("GET", "/journal/not-a-date", { token })).status).toBe(422);
  expect((await t.call("DELETE", `/journal/${today()}`, { token })).status).toBe(204);
  expect((await t.call("GET", `/journal/${today()}`, { token })).status).toBe(404);
});

test("unknown paths and oversized bodies", async () => {
  const token = await user();
  expect(await t.call("GET", "/nothing")).toEqual({ status: 404, body: { detail: "Not Found" } });
  expect((await t.call("POST", "/tasks", { token, body: { title: "x", description: "x".repeat(600_000) } })).status).toBe(413);
});
