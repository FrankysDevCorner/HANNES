// Single-flight worker scheduler: retain only the newest pending evaluation.
// Running synchronous worker operations cannot be interrupted; stale replies are ignored.
export class EvaluationScheduler {
  constructor(send, onError = (error) => { throw error; }) {
    this.send = send;
    this.onError = onError;
    this.running = null;
    this.pending = null;
    this.latest = 0;
  }
  request(payload, callback) {
    const task = { id: ++this.latest, payload, callback };
    if (this.running) {
      this.pending = task;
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
    const completed = this.running;
    this.running = null;
    const next = this.pending;
    this.pending = null;
    // Dispatch the newest work before notifying the UI, which may itself queue work.
    if (next) this.start(next);
    if (completed.id === this.latest) completed.callback(message.results);
    return true;
  }
  cancel() {
    this.latest++;
    this.pending = null;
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
