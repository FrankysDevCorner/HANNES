// Single-flight worker scheduler: retain only the newest pending evaluation.
// With opt-in cancellation, the worker can abandon obsolete jobs at safe checkpoints.
// The current task owns the worker until its reply (including a cancellation acknowledgement).
export class EvaluationScheduler {
  constructor(send, onError = (error) => { throw error; }) {
    this.send = send;
    this.onError = onError;
    this.running = null;
    this.pending = null;
    this.latest = 0;
  }
  request(payload, callback, onProgress) {
    const task = { id: ++this.latest, payload, callback, onProgress };
    if (this.running) {
      this.pending = task;
      if (payload.cancelSuperseded === true) this.interruptRunning();
      return task.id;
    }
    this.start(task);
    return task.id;
  }
  start(task) {
    this.running = task;
    try {
      this.send({ ...task.payload, id: task.id });
    } catch (error) {
      this.reset();
      this.onError(error);
    }
  }
  receive(message) {
    if (!this.running || message.id !== this.running.id) return false;
    if (message.progress) {
      // Ignore obsolete updates without freeing the single-flight worker.
      if (message.id === this.latest) this.running.onProgress?.(message.progress);
      return true;
    }
    const completed = this.running;
    this.running = null;
    const next = this.pending;
    this.pending = null;
    // Dispatch the newest work before notifying the UI, which may itself queue work.
    if (next) this.start(next);
    if (completed.id === this.latest) completed.callback(message.results);
    return true;
  }
  interruptRunning() {
    if (!this.running || this.running.cancelRequested) return;
    this.running.cancelRequested = true;
    try {
      this.send({ cancel: this.running.id });
    } catch (error) {
      this.reset();
      this.onError(error);
    }
  }
  cancel() {
    this.latest++;
    this.pending = null;
    if (this.running?.payload.cancelSuperseded === true) this.interruptRunning();
  }
  reset() {
    this.latest++;
    this.running = null;
    this.pending = null;
  }
  get busy() {
    return this.running !== null;
  }
}
