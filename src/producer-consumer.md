title: Producer and consumer: a counter between two people
sum: One side makes, the other side uses, and a queue with a limit stands between them. The most used pattern with threads.
words: producer consumer pattern blocking queue bounded buffer wait notify condition poison pill backpressure buffer decouple asynchronous
code: ready own own
---
One part of a program makes things, another part uses them. If one had to wait for the other each time, both would be slow. So a **queue** stands between them. The *producer* puts in, the *consumer* takes out, each at its own speed.

> ex: The counter between kitchen and dining room|The cook puts finished plates on the counter. The waiter takes them. If the counter is empty, the waiter waits. If it is full, the cook waits, because there is no space for one more plate. Neither has to know what the other is doing at the moment.

## What the queue gives you
::flow Three gifts of one small counter
Cook:s@0,0.5 | Counter, 3 places:q@1.6,0.5 | Waiter 1:s@3.3,0 | Waiter 2:s@3.3,1
Cook > Counter, 3 places: put
Counter, 3 places > Waiter 1: take
Counter, 3 places > Waiter 2: take
::

1. **They do not know each other.** You can add a second waiter without changing the cook.
2. **It catches the rush.** If ten orders come at once, they wait in the queue, and nothing is lost.
3. **It brakes.** When the counter is full, the cook must wait. So the fast side cannot flood the slow side.

::lanes The cook is faster. With three plates on the counter, the cook must wait
x: 0 min, 1 min, 2 min, 3 min, 4 min, 5 min
lane Cook :: 0-0.5 P1:ok; 0.5-1 P2:ok; 1-1.5 P3:ok; 1.5-2 P4:ok; 2-2.5 P5:ok; 2.5-3 P6:ok; 3-3.5 waits:hot; 3.5-4 P7:ok; 4-5 waits:hot
lane Waiter :: 0-0.5 waits:dim; 0.5-2 serves P1:warm; 2-3.5 serves P2:warm; 3.5-5 serves P3:warm
::

## With a ready queue
Java has the `BlockingQueue`, Python `queue.Queue`. "Blocking" means: `put` waits when it is full, and `take` (in Python `get`) waits when it is empty.

```java
import java.util.*;
import java.util.concurrent.*;

BlockingQueue<String> counter = new ArrayBlockingQueue<>(3);         // 3 places
String END = "kitchen is closed";
List<String> served = new ArrayList<>();

Thread cook = new Thread(() -> {
    try {
        for (int i = 1; i <= 5; i++) counter.put("plate " + i);   // waits when it is full
        counter.put(END);                                 // the last thing in the queue
    } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
});
Thread waiter = new Thread(() -> {
    try {
        while (true) {
            String plate = counter.take();                // waits when it is empty
            if (plate.equals(END)) break;
            served.add(plate);
        }
    } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
});
cook.start(); waiter.start();
cook.join(); waiter.join();
System.out.println(served.size() + " served, first " + served.get(0)
        + ", last " + served.get(4));
```
```python
import queue
import threading

counter: queue.Queue[str | None] = queue.Queue(maxsize=3)  # 3 places
served: list[str] = []

def cook() -> None:
    for i in range(1, 6):
        counter.put(f"plate {i}")  # waits when it is full
    counter.put(None)  # the last thing in the queue: "closed"

def waiter() -> None:
    while (plate := counter.get()) is not None:  # waits when it is empty
        served.append(plate)

threads = [threading.Thread(target=cook), threading.Thread(target=waiter)]
for t in threads:
    t.start()
for t in threads:
    t.join()
print(f"{len(served)} served, first {served[0]}, last {served[-1]}")
```
```text
5 served, first plate 1, last plate 5
```

## How does it end?
The waiter cannot know whether an empty counter means "a moment, please" or "we are closed". So the cook puts a last special thing on the counter. It is called a *poison pill*: whoever takes it stops.

::cells The last thing in the queue says: closed
row counter: plate 4, plate 5, closed:hot
note: With two waiters the cook must put two of them, one for each
::

## Build the queue yourself
This is a classic interview task: "Write a blocking queue without the ready class." You need one lock and the possibility to **sleep until something changes**. In Java these are `wait()` and `notifyAll()`, in Python a `Condition`.

```java
import java.util.*;

class Counter {
    private final Deque<String> plates = new ArrayDeque<>();
    private final int places;
    Counter(int places) { this.places = places; }

    synchronized void put(String plate) throws InterruptedException {
        while (plates.size() == places) wait();           // full: give the lock back, sleep
        plates.addLast(plate);
        notifyAll();                                      // wake up those who sleep
    }
    synchronized String take() throws InterruptedException {
        while (plates.isEmpty()) wait();                  // empty: sleep
        String plate = plates.removeFirst();
        notifyAll();
        return plate;
    }
}
```
```python
import threading
from collections import deque

class Counter:
    def __init__(self, places: int) -> None:
        self._plates: deque[str] = deque()
        self._places = places
        self._changed = threading.Condition()  # a lock that you can sleep on

    def put(self, plate: str) -> None:
        with self._changed:
            while len(self._plates) == self._places:
                self._changed.wait()  # full: give the lock back and sleep
            self._plates.append(plate)
            self._changed.notify_all()  # wake up those who sleep

    def take(self) -> str:
        with self._changed:
            while not self._plates:
                self._changed.wait()  # empty: sleep
            plate = self._plates.popleft()
            self._changed.notify_all()
            return plate
```

::uml Both sides know only the counter
Cook@0,0 | + run()
Counter:hl@1.6,0 | - plates: Deque | - places: int | + put(plate) | + take(): String
Waiter@3.2,0 | + run()
Cook 2 --> 1 Counter: puts
Waiter 2 --> 1 Counter: takes
::

Two cooks and two waiters use it. Nothing may be lost, nothing served twice:

```java
Counter counter = new Counter(3);
int[] sum = new int[2];                                   // one place for each waiter
List<Thread> all = new ArrayList<>();
for (int n = 0; n < 2; n++) {
    int me = n;
    all.add(new Thread(() -> {                            // a cook makes 50 plates
        try { for (int i = 1; i <= 50; i++) counter.put("" + i); }
        catch (InterruptedException e) { return; }
    }));
    all.add(new Thread(() -> {                            // a waiter serves 50 plates
        try { for (int i = 1; i <= 50; i++) sum[me] += Integer.parseInt(counter.take()); }
        catch (InterruptedException e) { return; }
    }));
}
for (Thread t : all) t.start();
for (Thread t : all) t.join();
System.out.println("sum of all plates: " + (sum[0] + sum[1]));       // 2 x (1 + ... + 50)
```
```python
counter = Counter(3)
sums = [0, 0]  # one place for each waiter

def cook() -> None:  # a cook makes 50 plates
    for i in range(1, 51):
        counter.put(str(i))

def waiter(me: int) -> None:  # a waiter serves 50 plates
    for _ in range(50):
        sums[me] += int(counter.take())

threads = [threading.Thread(target=cook) for _ in range(2)]
threads += [threading.Thread(target=waiter, args=(n,)) for n in range(2)]
for t in threads:
    t.start()
for t in threads:
    t.join()
print(f"sum of all plates: {sum(sums)}")  # 2 x (1 + ... + 50)
```
```text
sum of all plates: 2550
```

::useq The waiter sleeps until the cook puts a plate
w: Waiter | c: Counter | k: Cook
0>>1: take()
1: empty: the waiter sleeps, the lock is free
2>1: put(plate 1)
1: notifyAll: wake up!
1-->2: done
1: the waiter looks again: one plate
1-->0: plate 1
::

> warn: while, not if|After waking up, the waiter must look **again**. Perhaps the other waiter was faster, and the counter is already empty. With `if` they would reach for a plate that is not there. This is the most common question about this pattern.

::state What wait() and notifyAll() do with a waiter
RUNNING:ok@0,0 | SLEEPING:hl@1.8,0 | WAITS FOR LOCK@1.8,1.4
RUNNING > SLEEPING: empty, wait()
SLEEPING > WAITS FOR LOCK: notifyAll()
WAITS FOR LOCK > RUNNING: gets the lock, looks again
::

## How large should the queue be?
::stack The size is a decision
cols: size | good | bad
{warm} Very small (1 to 3) | little memory, the brake works at once | the fast side often waits
{good} Medium (100 to 1,000) | catches a short rush | a little waiting time
{hot} Without a limit | the producer never waits | if the consumer is too slow for long, the memory runs full
::

A queue helps against a **rush**, not against a consumer that is always too slow. Then you need more consumers.

## In design questions
A [logger](design-logger.html) that writes in the background, [notifications](design-notifications.html), a [task scheduler](design-task-scheduler.html), a printer. A [thread pool](thread-pool.html) is this pattern too: you are the producer of jobs, the workers are the consumers.

> tip: The sentence for the interview|"The request only puts the message into a queue with 1,000 places and returns at once. Two workers send them. If the queue is full, I tell the caller."

## The official words
| They say | It means |
| **Bounded buffer** | The official name of the queue with a limit |
| **Backpressure** | The brake: a full queue makes the fast side wait |
| **Decoupling** | Both sides know only the queue, not each other |
| **Asynchronous** | You put the work into the queue and go on without waiting |
| **Condition variable** | The tool to sleep until something has changed |
| **Spurious wakeup** | A thread may wake up without any reason. So it must look again |

!! A queue with a limit stands between those who make and those who use.
!! put waits when it is full, take waits when it is empty.
!! After waking up, check the condition again: while, not if.

?? What are the three advantages of the queue in the middle?
Both sides do not know each other, a rush is caught, and the fast side is braked.
?? What does "blocking" mean in BlockingQueue?
put and take do not give an error when it is full or empty. They wait until it is possible.
?? Why must you write `while (empty) wait()` and not `if`?
After waking up, another thread may have been faster. The condition must be checked again.
?? What is a poison pill?
A special last item in the queue. Whoever takes it knows that nothing more comes, and stops.
?? Why is a queue without a limit dangerous?
If the consumer is too slow for a long time, the queue grows until the memory is full.
