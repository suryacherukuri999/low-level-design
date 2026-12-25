title: Thread pool: a fixed team instead of a crowd
sum: Ten workers, a queue, and thousands of small jobs. How it works inside, how many workers you need, and the ready tools.
words: thread pool executor executorservice threadpoolexecutor worker task queue future submit shutdown core io bound cpu bound sizing bounded queue rejection
code: own own ready
---
A new thread for each small job is like hiring a new person for each letter in the post office. The **thread pool** keeps a small fixed team instead. Jobs wait in a queue, and whoever is free takes the next one.

> ex: The counters in a post office|There are three counters and one queue of people. Nobody hires a new employee when you come in. You wait a moment, a counter becomes free, it is your turn. After you, the same employee serves the next person. In the evening they finish the queue and then go home.

## Why not a new thread for each job?
A thread is not free. It needs time to start and memory for its own local variables: in Java usually up to 1 MB is reserved for each normal thread. And a computer with 8 cores can calculate only 8 things at the same moment. With 5,000 threads it mostly runs from one to the next.

::plot Jobs finished per second when jobs only calculate, on 8 cores (a sketch)
x: threads
y: speed
xt: 0=0, 8=8, 16=16, 24=24, 32=32
yt: 100=best
line pool with 8 threads [good]: 0 0, 8 100, 32 100
line more and more threads [hot]: 0 0, 8 100, 16 92, 24 80, 32 68
::

## How it works
::flow Many jobs, one queue, a small team
Jobs:c@0,1 | Queue:q@1.4,1
Worker 1:w@2.8,0 | Worker 2:w@2.8,1 | Worker 3:w@2.8,2
Jobs > Queue: submit
Queue > Worker 1
Queue > Worker 2
Queue > Worker 3
::

Each worker does the same thing all day: take a job, do it, take the next one. If the queue is empty, it sleeps until something comes.

::activity The day of one worker
s:start@0,0 | take a job:hl@1,0 | end signal?:d@2.2,0 | go home@3.6,0
do the job:ok@2.2,1.2
s > take a job
take a job > end signal?
end signal? > go home: [yes]
end signal? > do the job: [no]
do the job > take a job
::

## A small pool of our own
Interviewers sometimes ask for exactly this. With a ready queue it is short. `take()` in Java and `get()` in Python **wait** when the queue is empty.

```java
import java.util.*;
import java.util.concurrent.*;

class SmallPool {
    private static final Runnable END = () -> { };        // the signal "go home"
    private final BlockingQueue<Runnable> queue = new LinkedBlockingQueue<>();
    private final List<Thread> workers = new ArrayList<>();

    SmallPool(int size) {
        for (int i = 0; i < size; i++) {
            Thread t = new Thread(this::work);
            t.start();
            workers.add(t);
        }
    }
    void submit(Runnable job) { queue.add(job); }

    private void work() {
        try {
            while (true) {
                Runnable job = queue.take();              // waits if there is nothing
                if (job == END) return;
                try { job.run(); }
                catch (RuntimeException e) {              // a bad job must not end a worker
                    System.out.println("a job failed: " + e.getMessage());
                }
            }
        } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
    }
    /** Finish everything in the queue, then stop. */
    void close() throws InterruptedException {
        for (Thread t : workers) queue.add(END);          // one signal per worker
        for (Thread t : workers) t.join();
    }
}
```
```python
import queue
import threading
from collections.abc import Callable

Job = Callable[[], None]

class SmallPool:
    def __init__(self, size: int) -> None:
        self._queue: queue.Queue[Job | None] = queue.Queue()  # None = "go home"
        self._workers = [threading.Thread(target=self._work) for _ in range(size)]
        for t in self._workers:
            t.start()

    def submit(self, job: Job) -> None:
        self._queue.put(job)

    def _work(self) -> None:
        while True:
            job = self._queue.get()  # waits if there is nothing
            if job is None:
                return
            try:
                job()
            except RuntimeError as e:  # a bad job must not end a worker
                print(f"a job failed: {e}")

    def close(self) -> None:
        """Finish everything in the queue, then stop."""
        for _ in self._workers:
            self._queue.put(None)  # one signal per worker
        for t in self._workers:
            t.join()
```

Six parcels need a label. Number 4 has no address. Three workers share the jobs:

```java
var labels = new ConcurrentSkipListSet<Integer>();        // sorted, safe for many threads
SmallPool pool = new SmallPool(3);
for (int i = 1; i <= 6; i++) {
    int parcel = i;
    pool.submit(() -> {
        if (parcel == 4) throw new IllegalStateException("parcel 4 has no address");
        labels.add(parcel);
    });
}
pool.close();
System.out.println("labels printed for " + labels);
```
```python
from functools import partial

labels: set[int] = set()
lock = threading.Lock()

def print_label(parcel: int) -> None:
    if parcel == 4:
        raise RuntimeError("parcel 4 has no address")
    with lock:
        labels.add(parcel)

pool = SmallPool(3)
for i in range(1, 7):
    pool.submit(partial(print_label, i))  # print_label with i, later
pool.close()
print(f"labels printed for {sorted(labels)}")
```
```text
a job failed: parcel 4 has no address
labels printed for [1, 2, 3, 5, 6]
```

::lanes Three workers, six jobs (example)
x: 0 ms, 10 ms, 20 ms, 30 ms
lane Worker 1 :: 0-1 parcel 1:ok; 1-2 parcel 4 fails:hot; 2-3 waits:dim
lane Worker 2 :: 0-1.5 parcel 2:ok; 1.5-2.5 parcel 6:ok; 2.5-3 :dim
lane Worker 3 :: 0-1.2 parcel 3:ok; 1.2-2.2 parcel 5:ok; 2.2-3 waits:dim
::

Which worker takes which parcel is different each time. So the demo sorts the result before it prints.

## The ready tools
In real programs use the pool of your language. It also gives you a **Future**: a receipt with which you can fetch the result later.

```java
import java.util.*;
import java.util.concurrent.*;

try (ExecutorService pool = Executors.newFixedThreadPool(3)) {    // closes itself
    List<Future<Integer>> receipts = new ArrayList<>();
    for (int kilos : new int[] {2, 5, 11}) {
        receipts.add(pool.submit(() -> kilos * 120 + 300));          // price in cents
    }
    int sum = 0;
    for (Future<Integer> r : receipts) sum += r.get();               // waits for the result
    System.out.println("all parcels: " + sum + " cents");
}
```
```python
from concurrent.futures import ThreadPoolExecutor

with ThreadPoolExecutor(max_workers=3) as pool:  # closes itself at the end
    receipts = [pool.submit(lambda k: k * 120 + 300, kilos) for kilos in (2, 5, 11)]
    total = sum(r.result() for r in receipts)  # waits for the result
    print(f"all parcels: {total} cents")
```
```text
all parcels: 3060 cents
```

::useq submit gives you a receipt at once
you: main | p: Pool | w: a worker
0>1: submit(job)
1-->0: Future (a receipt)
1>>2: job from the queue
0: does other things
2: calculates 540
0>1: future.get(): waits if needed
1-->0: 540
::

## How many workers?
It depends on what the jobs do.

::stack Two kinds of jobs
cols: jobs | good number of workers | why
{hot} They calculate (pictures, prices) | about as many as processor cores | more cannot run at the same time anyway
{good} They wait (network, disk) | many more | a waiting worker needs no processor
::

A well known rule of thumb for jobs that wait: workers = cores × (1 + waiting time / calculating time).

::bars 8 cores, each job calculates for 5 ms
waits 0 ms | 8 × (1 + 0 / 5) = 8 | 8 | good
waits 20 ms | 8 × (1 + 20 / 5) = 40 | 40 | warm
waits 95 ms | 8 × (1 + 95 / 5) = 160 | 160 | hot
::

It is only a first guess. In practice you measure.

## When the queue grows
If jobs come faster than the team works, the queue gets longer and longer, until the memory is full. So give the queue a **limit**, and decide what happens when it is full:

::stack The queue is full. And now?
cols: answer | effect | good for
{hot} Say no | the caller gets an error at once | web servers: "try again later"
{tcp} The caller does it | the caller is busy and sends fewer jobs | simple natural brake
{warm} Throw away the oldest | only fresh jobs count | live positions, sensor values
::

> warn: Jobs that wait for jobs|If all 3 workers do a job that waits for another job in the **same** queue, nobody is left to do it. Everything stands still. Jobs in a pool should not wait for other jobs of the same pool.

> tip: In design questions|"Sending the notification is slow, so I do not do it in the request. I give it to a pool of 10 workers." Then mention the limit of the queue. That is enough for most interviews.

## The official words
| They say | It means |
| **CPU-bound, I/O-bound** | Jobs that mostly calculate, and jobs that mostly wait |
| **Bounded queue** | A queue with a limit |
| **Rejection policy** | The rule for a full queue: say no, or let the caller do it |
| **Graceful shutdown** | Finish the jobs that wait, then go home |
| **Throughput** | How many jobs are finished in one second |

!! A thread pool is a fixed team of workers with one queue of jobs.
!! For calculating, take about as many workers as cores. For waiting, many more.
!! Give the queue a limit, and catch errors so that one bad job does not kill a worker.

?? What does a worker do in its loop?
It takes a job from the queue, does it, and takes the next one. If the queue is empty, it waits.
?? Why is a new thread for each job a bad idea?
Starting a thread costs time and memory, and with thousands of them the computer mostly switches between them.
?? What is a Future?
A receipt for a job. With it you can wait for the result and fetch it later.
?? How many workers for jobs that only calculate on 8 cores?
About 8. More cannot really run at the same time.
?? Why does the pool catch errors of a job?
Otherwise the error would end the worker, and the team would become smaller with each bad job.
