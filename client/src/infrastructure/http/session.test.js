import { attachSession } from "./session";
import { createSessionStore } from "../storage/sessionStore";
import { SessionExpiredError } from "../../domain/errors";

const answer = { data: { user: { id: "u1" } } };
const refused = () => Object.assign(new Error("refused"), { response: { status: 401 } });

const setup = (post) => {
  const store = createSessionStore({ key: "session" });
  const client = jest.fn().mockResolvedValue("sent again");
  client.interceptors = { request: { use: jest.fn() }, response: { use: jest.fn() } };
  const onExpired = jest.fn();
  const session = attachSession(client, { store, publicClient: { post }, refreshPath: "/refresh", onExpired });
  const [[prepare]] = client.interceptors.request.use.mock.calls;
  const [[, onError]] = client.interceptors.response.use.mock.calls;
  /** A request as it was sent, then turned down. */
  const turnedDown = (config) => () => onError(Object.assign(refused(), { config }));
  return { store, client, onExpired, prepare, turnedDown, ...session };
};

beforeEach(() => localStorage.clear());

test("only who is signed in is written to storage", () => {
  createSessionStore({ key: "session" }).signIn({ id: "u1", username: "hr" });
  expect({ ...localStorage }).toEqual({ session: "u1" });
});

test("requests turned down together share one renewal and are each sent again", async () => {
  const post = jest.fn().mockResolvedValue(answer);
  const { store, client, prepare, turnedDown } = setup(post);
  store.signIn({ id: "u1" });
  const first = prepare({ url: "/a" });
  const second = prepare({ url: "/b" });

  await expect(Promise.all([turnedDown(first)(), turnedDown(second)()])).resolves.toEqual(["sent again", "sent again"]);
  expect(post).toHaveBeenCalledTimes(1);
  expect(post).toHaveBeenCalledWith("/refresh");
  expect(client).toHaveBeenCalledTimes(2);
});

test("a request sent before a renewal is just sent again, and one turned down twice is not", async () => {
  const post = jest.fn().mockResolvedValue(answer);
  const { store, prepare, turnedDown, renew } = setup(post);
  store.signIn({ id: "u1" });
  const early = prepare({ url: "/a" });
  await renew();

  await turnedDown(early)();
  expect(post).toHaveBeenCalledTimes(1);
  await expect(turnedDown(early)()).rejects.toThrow("refused");
});

test("a refused refresh ends the session", async () => {
  const { store, renew, onExpired } = setup(jest.fn().mockRejectedValue(refused()));
  store.signIn({ id: "u1" });

  await expect(renew()).rejects.toBeInstanceOf(SessionExpiredError);
  expect(store.getUserId()).toBeNull();
  expect(onExpired).toHaveBeenCalled();
});

test("a server that cannot be reached leaves the session in place", async () => {
  const { store, renew, onExpired } = setup(jest.fn().mockRejectedValue(new Error("Network Error")));
  store.signIn({ id: "u1" });

  await expect(renew()).rejects.toThrow("Network Error");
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
