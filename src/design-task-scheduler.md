title: Design a job scheduler
sum: "Do this in ten minutes, and that every hour." A queue sorted by time, workers that sleep exactly as long as they may, and jobs that repeat, fail or are cancelled.
words: task scheduler job scheduler cron timer delayed task recurring periodic fixed rate fixed delay priority queue heap worker thread pool timed wait notify condition cancel lazy deletion command observer shutdown graceful low level design
code: jobs jobs
---
"Send this mail at 8:30." "Save the notes every five minutes." "Try the payment again in one minute." Many programs have such wishes. A **scheduler** takes jobs with a time and runs each one when its time has come. Java has one ready, but the interviewer wants to see how it works inside.

> ex: The night nurse|On the table lies a list: 22:00 room 4, 23:30 room 7, 2:00 room 4 again. The nurse looks only at the **first** line and sits down until 22:00. Running to the clock every ten seconds would only make tired feet. If a doctor brings a new line for 21:45, the nurse is woken, looks at the list again, and sits down for a shorter time.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} Which kinds of jobs? | "Once, at a given time. Or again and again." | a job knows its next time
{hot} May several jobs run at once? | "Yes, with a few threads." | workers and one shared queue
{hot} May a job be a bit late? | "Some milliseconds, yes. Never early, never twice." | take a job out under a lock
{good} Can we cancel a job? | "Yes, as long as it waits." | a state in the job
{hot} What if a job throws an error? | "The others must go on." | catch it in the worker
{tcp} Who hears about it? | "Whoever wants to." | a listener
{warm} Must jobs survive a restart? | "Not now." | say how, at the end
::

## Name: always look at the first one only
All waiting jobs stand in a queue, **sorted by time**. The next job is always in front. A [priority queue](collections.html) (a heap) does this well: adding costs O(log n), looking at the front costs nothing.

::lanes Four jobs on the time line
x: ms 0, 50, 100, 150, 200, 250, 300, 350
lane tick :: 1-1.6 1:ok; 3-3.6 2:ok; 5-5.6 3:ok
lane mail :: 3.6-4.3 run:ok
lane broken :: 4-4.9 error:hot
lane tea :: 6-7 cancelled:dim
::

::cells The queue at millisecond 160, sorted by time
row time: 180:ok, 200, 250, 300:dim
row job: mail:ok, broken, tick, tea (cancelled):dim
note: Only the first one matters now. After its run, tick went back into the queue with a new time.
::

::stack How should a worker wait for the first job?
cols: way | what happens | good?
{hot} look again and again without a pause | one processor core is always busy (busy waiting) | no
{warm} sleep one second, then look | a job may be a second late | not really
{good} sleep until the first job is due, and be woken when a new job comes | exact, and costs nothing | **yes** (timed wait)
::

## Draw
::uml The classes
Scheduler:hl@0,0 | - queue: jobs by time | - workers: List of Thread | + once(name, delay, work): Job | + repeat(name, delay, every, times, work): Job | + cancel(job): boolean | + close()
Job:ok@1.7,0 | + name | + time, every: ms | + times: how many are left | + state: State | + work: Runnable
interface Listener:new@1.7,1.9 | + ended(job, how)
Scheduler *--> 0..* Job
Scheduler --> 1 Listener: tells
::

A job packs a piece of work into an object, so that it can wait in a queue. That is the [Command](command.html) pattern. `Runnable` is the ready interface for it.

::state The life of a job
s:start@0,0 | WAITING@0.9,0 | RUNNING@2.2,0 | DONE:ok@3.5,0
CANCELLED:dim@0.9,1.1 | FAILED:bad@2.2,1.1
s > WAITING
WAITING > RUNNING: time is here
RUNNING > DONE: last time
RUNNING > WAITING: again later
WAITING > CANCELLED: cancel
RUNNING > FAILED: error
::

## Write
```java
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.*;
import java.util.function.BiConsumer;

enum State { WAITING, RUNNING, DONE, FAILED, CANCELLED }

class Job {
    private static final AtomicLong LAST = new AtomicLong();
    final long id = LAST.incrementAndGet();             // same time: the older one wins
    final String name;
    final long every;
    final Runnable work;
    long time;                                          // when it runs next
    int times;                                          // how many runs are left
    volatile State state = State.WAITING;

    Job(String name, long time, long every, int times, Runnable work) {
        this.name = name; this.time = time; this.every = every;
        this.times = times; this.work = work;
    }
}

class Scheduler {
    private final PriorityQueue<Job> queue = new PriorityQueue<>(
        Comparator.<Job>comparingLong(j -> j.time).thenComparingLong(j -> j.id));
    private final List<Thread> workers = new ArrayList<>();
    private final BiConsumer<Job, State> listener;
    private boolean closed = false;

    Scheduler(int threads, BiConsumer<Job, State> listener) {
        this.listener = listener;
        for (int i = 0; i < threads; i++) workers.add(new Thread(this::work));
        for (Thread t : workers) t.start();
    }
    Job once(String name, long delay, Runnable work) {
        return repeat(name, delay, 0, 1, work);
    }

    synchronized Job repeat(String name, long delay, long every, int times, Runnable work) {
        if (closed) throw new IllegalStateException("the scheduler is closed");
        Job job = new Job(name, now() + delay, every, times, work);
        queue.add(job);
        notifyAll();                                    // perhaps it is the new first one
        return job;
    }
    synchronized boolean cancel(Job job) {
        if (job.state != State.WAITING) return false;
        job.state = State.CANCELLED;                    // stays in the queue, skipped later
        return true;
    }
    void close() throws InterruptedException {          // runs all planned jobs, then ends
        synchronized (this) { closed = true; notifyAll(); }
        for (Thread t : workers) t.join();
    }

    private synchronized Job take() throws InterruptedException {
        while (true) {
            Job first = queue.peek();
            if (first == null && closed) return null;
            if (first == null) { wait(); continue; }    // until a job comes
            if (first.state == State.CANCELLED) { queue.poll(); continue; }
            long left = first.time - now();
            if (left > 0) { wait(left); continue; }     // until due, or a new one comes
            queue.poll();
            first.state = State.RUNNING;
            return first;
        }
    }
    private void work() {
        try {
            for (Job job = take(); job != null; job = take()) {
                State end = State.DONE;
                try { job.work.run(); }
                catch (RuntimeException e) { end = State.FAILED; }  // the worker lives on
                finish(job, end);
                listener.accept(job, end);
            }
        } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }
    private synchronized void finish(Job job, State end) {
        job.times--;
        job.state = end;
        if (job.times > 0) {                            // back into the queue
            job.time += job.every;
            job.state = State.WAITING;
            queue.add(job);
            notifyAll();
        }
    }
    private static long now() { return System.nanoTime() / 1_000_000; }
}
```
```python
from collections.abc import Callable
from dataclasses import dataclass
from enum import Enum
from heapq import heappop, heappush
from itertools import count
from threading import Condition, Thread
from time import monotonic

class State(Enum):
    WAITING, RUNNING, DONE, FAILED, CANCELLED = range(5)

@dataclass
class Job:
    name: str
    time: float                                     # when it runs next, in ms
    every: float
    times: int                                      # how many runs are left
    work: Callable[[], None]
    state: State = State.WAITING

class Scheduler:
    def __init__(self, threads: int, listener: Callable[[Job, State], None]) -> None:
        self._queue: list[tuple[float, int, Job]] = []
        self._ids = count()                         # same time: the older one wins
        self._listener = listener
        self._closed = False
        self._changed = Condition()                 # a lock with wait and notify
        self._workers = [Thread(target=self._work) for _ in range(threads)]
        for t in self._workers:
            t.start()

    def once(self, name: str, delay: float, work: Callable[[], None]) -> Job:
        return self.repeat(name, delay, 0, 1, work)

    def repeat(self, name: str, delay: float, every: float, times: int,
               work: Callable[[], None]) -> Job:
        with self._changed:
            if self._closed:
                raise RuntimeError("the scheduler is closed")
            job = Job(name, self._now() + delay, every, times, work)
            self._put(job)
            return job

    def cancel(self, job: Job) -> bool:
        with self._changed:
            if job.state is not State.WAITING:
                return False
            job.state = State.CANCELLED             # stays in the queue, skipped later
            return True

    def close(self) -> None:                        # runs all planned jobs, then ends
        with self._changed:
            self._closed = True
            self._changed.notify_all()
        for t in self._workers:
            t.join()

    def _put(self, job: Job) -> None:
        heappush(self._queue, (job.time, next(self._ids), job))
        self._changed.notify_all()                  # perhaps it is the new first one

    def _take(self) -> Job | None:
        with self._changed:
            while True:
                if not self._queue:
                    if self._closed:
                        return None
                    self._changed.wait()            # until a job comes
                    continue
                first = self._queue[0][2]
                left = first.time - self._now()
                if first.state is State.CANCELLED:
                    heappop(self._queue)
                elif left > 0:
                    self._changed.wait(left / 1000)     # until due, or a new one comes
                else:
                    heappop(self._queue)
                    first.state = State.RUNNING
                    return first

    def _work(self) -> None:
        while (job := self._take()) is not None:
            end = State.DONE
            try:
                job.work()
            except Exception:
                end = State.FAILED                  # the worker lives on
            self._finish(job, end)
            self._listener(job, end)

    def _finish(self, job: Job, end: State) -> None:
        with self._changed:
            job.times -= 1
            job.state = end
            if job.times > 0:                       # back into the queue
                job.time += job.every
                job.state = State.WAITING
                self._put(job)

    @staticmethod
    def _now() -> float:
        return monotonic() * 1000
```

Read `take` slowly. It is the heart. The lock is held while the worker looks, but `wait` **gives the lock back** while it sleeps. So other threads can add jobs, and `notifyAll` wakes the sleeper. After waking up it looks at the queue again from the beginning.

```java
Scheduler night = new Scheduler(1, (j, end) -> System.out.println(j.name + " " + end));
night.repeat("tick", 50, 100, 3, () -> { });
Job mail = night.once("mail", 180, () -> System.out.println("sending the mail"));
night.once("broken", 200, () -> { throw new IllegalStateException("no network"); });
Job tea = night.once("tea", 300, () -> System.out.println("never printed"));
System.out.println("tea cancelled: " + (night.cancel(tea) ? "yes" : "no"));
night.close();
System.out.println("mail cancelled: " + (night.cancel(mail) ? "yes" : "no, too late"));
try { night.once("late", 1, () -> { }); }
catch (IllegalStateException e) { System.out.println(e.getMessage()); }

AtomicInteger runs = new AtomicInteger();
Set<String> names = ConcurrentHashMap.newKeySet();
Scheduler busy = new Scheduler(4, (j, end) -> names.add(j.name));
for (int i = 0; i < 200; i++) busy.once("job " + i, i % 5, runs::incrementAndGet);
busy.close();
System.out.println(names.size() + " jobs, " + runs + " runs");
```
```python
def nothing() -> None:
    pass

def broken() -> None:
    raise ValueError("no network")

night = Scheduler(1, lambda j, end: print(j.name, end.name))
night.repeat("tick", 50, 100, 3, nothing)
mail = night.once("mail", 180, lambda: print("sending the mail"))
night.once("broken", 200, broken)
tea = night.once("tea", 300, lambda: print("never printed"))
print("tea cancelled:", "yes" if night.cancel(tea) else "no")
night.close()
print("mail cancelled:", "yes" if night.cancel(mail) else "no, too late")
try:
    night.once("late", 1, nothing)
except RuntimeError as error:
    print(error)

runs: list[int] = []
names: set[str] = set()
busy = Scheduler(4, lambda j, end: names.add(j.name))
for i in range(200):
    busy.once(f"job {i}", i % 5, lambda: runs.append(1))
busy.close()
print(f"{len(names)} jobs, {len(runs)} runs")
```
```text
tea cancelled: yes
tick DONE
tick DONE
sending the mail
mail DONE
broken FAILED
tick DONE
mail cancelled: no, too late
the scheduler is closed
200 jobs, 200 runs
```

::useq A new job is earlier than the first one
worker: Worker | queue: Queue | Anna:actor
0>1: take()
0: first job in 60 ms, sleeps
2>1: once(urgent, in 10 ms)
1-->2: job
1>>0: wake up, look again
0: sleeps only 10 ms
1-->0: urgent
::

## Change
**Never twice.** Looking at the first job and taking it out happen under one lock. If two workers could look at the same time, both would see `mail`, and the customer would get two mails.

**Again and again, but from when?** There are two ways, and you should ask which one is wanted:

::lanes Every 20 ms, and each run needs 6 ms
x: ms 0, 10, 20, 30, 40, 50, 60, 70
lane fixed rate :: 0-0.6 run:ok; 2-2.6 run:ok; 4-4.6 run:ok; 6-6.6 run:ok
lane fixed delay :: 0-0.6 run:warm; 2.6-3.2 run:warm; 5.2-5.8 run:warm
::

**Fixed rate** counts from the planned start: 0, 20, 40. Our code does this. **Fixed delay** counts from the end of the last run: 0, 26, 52. It is kinder if a run can take longer than the pause.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Important jobs first | sort by time, then by importance
{good} "Every Monday at 8:00" | a rule that gives the next time after a given time, a [Strategy](strategy.html)
{good} Try again after an error | on FAILED put the job back, each time with a longer pause (exponential backoff)
{tcp} One slow job blocks others | more workers, or a second scheduler only for slow jobs
{hot} Jobs must survive a restart | save each job before you accept it, and load all at the start. Then a job can run twice, so it must be **idempotent**
::

## How to say it
> "All jobs stand in a priority queue sorted by time. Each worker looks only at the first job. If it is not due, the worker waits exactly that long, with a timed wait that gives the lock back, and a new job wakes it. Taking a job out happens under the lock, so it runs once. A repeating job goes back with its next time. Cancelling only marks the job, and the mark is seen when it reaches the front. Errors are caught in the worker, so one bad job does not stop the others."

## The official words
| They say | It means |
| **Cron job, recurring job** | A job that runs again and again at planned times |
| **Thread pool** | The few workers that share one queue |
| **Delay queue** | A queue that gives a job away only when its time has come |
| **Condition variable** | The tool to sleep until something has changed |
| **At least once** | After a crash a job may run a second time |
| **Graceful shutdown** | Finish what is running, then stop |

!! Sort by time and look only at the first job.
!! Timed wait: sleep until the first job is due, but wake up when a new one comes.
!! A worker catches the errors of its jobs. Otherwise the first bad job ends the thread.

?? Why is busy waiting bad?
The worker asks the clock millions of times and keeps a whole processor core busy, although there is nothing to do.
?? A worker sleeps for 60 ms, and a job for 10 ms comes in. What happens?
Adding the job wakes the worker. It looks at the queue again, sees the new first job, and sleeps for 10 ms.
?? Why does `cancel` not take the job out of the queue?
Finding it in the middle of a heap means looking through all jobs. A mark is enough: the job is thrown away when it reaches the front (lazy deletion).
?? What is the difference between fixed rate and fixed delay?
Fixed rate counts from the planned start of the last run, fixed delay from its end.
?? Why does a worker need `try` around the job?
An error would go up and end the thread. After a few bad jobs no worker would be left.
