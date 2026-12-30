import { attachSession } from "./session";
import { createSessionStore } from "../storage/sessionStore";
import { SessionExpiredError } from "../../domain/errors";

const jwt = (claims) => `x.${window.btoa(JSON.stringify(claims))}.y`;
const OLD = jwt({ id: "u1", n: 1 });
const NEW = jwt({ id: "u1", n: 2 });
const refused = () => Object.assign(new Error("refused"), { response: { status: 401 } });

const setup = (post) => {
  const store = createSessionStore({ key: "session" });
  const client = { interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } } };
  const onExpired = jest.fn();
  const session = attachSession(client, { store, publicClient: { post }, refreshPath: "/refresh", onExpired });
  return { store, onExpired, ...session };
};

beforeEach(() => localStorage.clear());

test("only who is signed in is written to storage, never a token", () => {
  const store = createSessionStore({ key: "session" });
  store.setAccessToken(OLD);
  expect(store.getAccessToken()).toBe(OLD);
  expect({ ...localStorage }).toEqual({ session: "u1" });
});

test("requests that expire together share one renewal, which relies on the cookie", async () => {
  const post = jest.fn().mockResolvedValue({ data: { token: NEW } });
  const { store, renew } = setup(post);
  store.setAccessToken(OLD);

  await expect(Promise.all([renew(OLD), renew(OLD)])).resolves.toEqual([NEW, NEW]);
  expect(post).toHaveBeenCalledTimes(1);
  expect(post).toHaveBeenCalledWith("/refresh");
  expect(store.getAccessToken()).toBe(NEW);
});

test("after a reload the access token is fetched again, and only when someone is signed in", async () => {
  const post = jest.fn().mockResolvedValue({ data: { token: NEW } });
  const { accessToken } = setup(post);
  await expect(accessToken()).resolves.toBeNull();
  expect(post).not.toHaveBeenCalled();

  localStorage.setItem("session", "u1"); // what is left after a reload
  await expect(accessToken()).resolves.toBe(NEW);
  await expect(accessToken()).resolves.toBe(NEW);
  expect(post).toHaveBeenCalledTimes(1);
});

test("a token from before another tab signed out, or changed user, is dropped", () => {
  const store = createSessionStore({ key: "session" });
  store.setAccessToken(OLD);
  localStorage.setItem("session", "someone-else");
  expect(store.getAccessToken()).toBeNull();
});

test("a refused refresh ends the session", async () => {
  const { store, renew, onExpired } = setup(jest.fn().mockRejectedValue(refused()));
  store.setAccessToken(OLD);

  await expect(renew(OLD)).rejects.toBeInstanceOf(SessionExpiredError);
  expect(store.getUserId()).toBeNull();
  expect(onExpired).toHaveBeenCalled();
});

test("a server that cannot be reached leaves the session in place", async () => {
  const { store, renew, onExpired } = setup(jest.fn().mockRejectedValue(new Error("Network Error")));
  store.setAccessToken(OLD);

  await expect(renew(OLD)).rejects.toThrow("Network Error");
  expect(store.getUserId()).toBe("u1");
  expect(onExpired).not.toHaveBeenCalled();
});

test("changes to the session in other tabs are heard", () => {
  const store = createSessionStore({ key: "session" });
  const listener = jest.fn();
  const stop = store.subscribe(listener);
  window.dispatchEvent(new StorageEvent("storage", { key: "somethingElse" }));
  window.dispatchEvent(new StorageEvent("storage", { key: "session" }));
  stop();
  window.dispatchEvent(new StorageEvent("storage", { key: "session" }));
  expect(listener).toHaveBeenCalledTimes(1);
});
