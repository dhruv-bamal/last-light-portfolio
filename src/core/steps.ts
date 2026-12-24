/**
 * Long work that pauses now and then: wherever it says `yield`, the browser may draw a frame before it goes on.
 * With 'wait' it says that there is nothing to do until something else has finished.
 */
export type Steps<T = void> = Generator<void | 'wait', T, void>
/** Does all of it in one go. Only for work that never waits. */
export function finish<T>(work: Steps<T>): T { for (;;) { const step = work.next(); if (step.done) return step.value; if (step.value === 'wait') throw new Error('This work has to wait for something') } }
export function* until(promise: Promise<unknown>): Steps { let done = false; void promise.finally(() => { done = true }); while (!done) yield 'wait' }
/** Works for about this many milliseconds. Says whether that was all of it, or whether it has to wait for something. */
export function advance(work: Steps, ms: number): 'done' | 'wait' | 'more' { for (const end = performance.now() + ms; performance.now() < end;) { const step = work.next(); if (step.done) return 'done'; if (step.value === 'wait') return 'wait' } return 'more' }
