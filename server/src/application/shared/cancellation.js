// Cooperative cancellation in the shape of .NET's CancellationToken API, on top of the platform's
// AbortController, so `token.signal` can be handed to anything that accepts an AbortSignal.
//
//   .NET                                   here
//   new CancellationTokenSource(delay)     new CancellationTokenSource(delayMs)
//   source.Cancel() / CancelAfter(delay)   source.cancel(reason) / source.cancelAfter(ms)
//   CreateLinkedTokenSource(a, b)          CancellationTokenSource.createLinkedTokenSource(a, b)
//   CancellationToken.None                 CancellationToken.none
//   token.IsCancellationRequested          token.isCancellationRequested
//   token.ThrowIfCancellationRequested()   token.throwIfCancellationRequested()
//   token.Register(callback)               token.register(callback) -> { dispose() }
//
// Nothing is interrupted: cancelling only raises a flag, and work stops where it next looks at it.
//
// A request's token travels with its async calls (AsyncLocalStorage), so use cases and repositories do
// not take it as a parameter: currentToken() returns it, and the database layer checks it by itself (see
// infrastructure/persistence/mongo/cancellationPlugin.js).

import { AsyncLocalStorage } from "node:async_hooks";
import { OperationCanceledError } from "../../domain/errors.js";

export const CancellationReason = Object.freeze({
  CANCELED: "canceled",
  CLIENT_CLOSED: "client-closed",
  TIMEOUT: "timeout",
});

const NO_REGISTRATION = Object.freeze({ dispose: () => {} });

export class CancellationToken {
  #signal;

  /** @param {AbortSignal} [signal] without one the token can never be cancelled */
  constructor(signal) {
    this.#signal = signal;
  }

  static none = new CancellationToken();

  get signal() {
    return this.#signal;
  }

  get canBeCanceled() {
    return this.#signal !== undefined;
  }

  get isCancellationRequested() {
    return this.#signal?.aborted ?? false;
  }

  /** Why it was cancelled, or undefined while it has not been. */
  get reason() {
    return this.#signal?.aborted ? this.#signal.reason : undefined;
  }

  throwIfCancellationRequested() {
    if (this.isCancellationRequested) throw new OperationCanceledError(this.reason);
  }

  /**
   * Calls `callback(reason)` once on cancellation, or at once if that has already happened. An error thrown
   * by the callback is logged, so it cannot bring the process down.
   *
   * @returns {{ dispose: () => void }} dispose() withdraws the callback
   */
  register(callback) {
    const signal = this.#signal;
    if (!signal) return NO_REGISTRATION;
    const run = () => {
      try {
        callback(signal.reason);
      } catch (error) {
        console.error("A cancellation callback failed", error);
      }
    };
    if (signal.aborted) {
      run();
      return NO_REGISTRATION;
    }
    signal.addEventListener("abort", run, { once: true });
    return { dispose: () => signal.removeEventListener("abort", run) };
  }
}

export class CancellationTokenSource {
  #controller = new AbortController();
  #timer;
  #links = [];
  #token = new CancellationToken(this.#controller.signal);

  /** @param {number} [delayMs] cancel by itself after this long */
  constructor(delayMs) {
    if (delayMs !== undefined) this.cancelAfter(delayMs);
  }

  /** A source that is cancelled when any of `tokens` is, and can also be cancelled on its own. */
  static createLinkedTokenSource(...tokens) {
    const source = new CancellationTokenSource();
    source.#links = tokens.map((token) => token.register((reason) => source.cancel(reason)));
    return source;
  }

  get token() {
    return this.#token;
  }

  get isCancellationRequested() {
    return this.#controller.signal.aborted;
  }

  /** The first reason given wins: cancelling again changes nothing. */
  cancel(reason = CancellationReason.CANCELED) {
    clearTimeout(this.#timer);
    this.#controller.abort(reason);
  }

  /** (Re)starts the countdown to cancellation. */
  cancelAfter(ms, reason = CancellationReason.TIMEOUT) {
    clearTimeout(this.#timer);
    if (this.isCancellationRequested) return;
    this.#timer = setTimeout(() => this.cancel(reason), ms);
    this.#timer.unref?.(); // a pending timeout must not keep the process alive
  }

  /** Stops the countdown and unhooks from linked tokens. The token is left as it is. */
  dispose() {
    clearTimeout(this.#timer);
    for (const link of this.#links) link.dispose();
    this.#links = [];
  }
}

const context = new AsyncLocalStorage();

/**
 * Runs `work` with `token` as the current token of everything it calls.
 *
 * @param {CancellationToken} token
 * @param {() => any} work
 * @param {Object} [options]
 * @param {boolean} [options.enforce] whether the database layer stops on its own when the token is
 *   cancelled. With false the token is only there for code that asks for it.
 */
export const runWithCancellation = (token, work, { enforce = true } = {}) =>
  context.run({ token, enforce, hasWritten: false }, work);

/** The token of the request being served, or CancellationToken.none outside one (jobs, startup). */
export const currentToken = () => context.getStore()?.token ?? CancellationToken.none;

/** To be called before data is read: throws if the work has been cancelled and nothing is written yet. */
export const checkpointRead = () => {
  const store = context.getStore();
  if (store?.enforce && !store.hasWritten) store.token.throwIfCancellationRequested();
};

/**
 * To be called before data is written. Once a first write has gone ahead, the rest of the work is never
 * stopped, so that it cannot be left half done.
 */
export const checkpointWrite = () => {
  checkpointRead();
  const store = context.getStore();
  if (store) store.hasWritten = true;
};
