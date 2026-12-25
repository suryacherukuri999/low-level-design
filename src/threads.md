title: Threads: two hands in the same program
sum: What a thread is, how to start one in Java and Python, and why two threads can sell the last egg twice.
words: thread multithreading multi threading concurrency parallel process start join race condition lost update check then act shared memory heap stack GIL virtual thread sleep
code: start race count
---
Until now, our programs did one thing after the other. Real systems do many things at once: two people book a seat in the same second. In interviews this question comes for almost every design: "What happens if two threads do this at the same time?" Here you learn what that means, from zero.

> ex: Two cooks in one kitchen|Anna cooks soup, Ben bakes a cake. Each has a recipe of their own and knows at which line they are. But there is **one** fridge for both. That is faster than one cook alone. And it goes well until both reach for the last egg.

## What is a thread?
A **thread** is one line of work inside a program. Each program starts with one thread, which runs `main`. You can start more. They run side by side and use **the same objects**.

::lanes One cook or two?
x: 0 min, 10 min, 20 min, 30 min, 40 min
lane One thread :: 0-2 soup; 2-4 cake
lane Thread Anna :: 0-2 soup:ok
lane Thread Ben :: 0-2 cake:ok
::

::flow What belongs to one thread, what to all?
zone thread Anna@0,0,0,1
zone thread Ben@2.6,0,2.6,1
its own local variables:s@0,0 | its place in the code:s@0,1
its own local variables#2:s@2.6,0 | its place in the code#2:s@2.6,1
shared objects:hl@1.3,0.5
its own local variables > shared objects: uses
its own local variables#2 > shared objects: uses
::

- **Own**: local variables and the place in the code. Nobody else can see them.
- **Shared**: all objects that both can reach, for example the fridge. Here the trouble starts.

## Start and wait
You give a thread some work, `start` it, and `join` waits until it is finished.

```java
import java.util.concurrent.atomic.AtomicReference;

class Cook extends Thread {
    private final String dish;
    volatile String result = "not ready";
    Cook(String dish) { this.dish = dish; }

    @Override public void run() {                         // this runs in the new thread
        try { Thread.sleep(100); }                        // the work: here only waiting
        catch (InterruptedException e) { return; }
        result = dish + " is ready";
    }
}

Cook anna = new Cook("soup");
Cook ben = new Cook("cake");
anna.start();                                             // both run now, side by side
ben.start();
System.out.println("at once: " + anna.result);
anna.join();                                              // wait here until Anna is done
ben.join();
System.out.println("after join: " + anna.result + ", " + ben.result);
```
```python
import threading
import time

class Cook(threading.Thread):
    def __init__(self, dish: str) -> None:
        super().__init__()
        self._dish = dish
        self.result = "not ready"

    def run(self) -> None:  # this runs in the new thread
        time.sleep(0.1)  # the work: here only waiting
        self.result = f"{self._dish} is ready"

anna = Cook("soup")
ben = Cook("cake")
anna.start()  # both run now, side by side
ben.start()
print(f"at once: {anna.result}")
anna.join()  # wait here until Anna is done
ben.join()
print(f"after join: {anna.result}, {ben.result}")
```
```text
at once: not ready
after join: soup is ready, cake is ready
```

::useq start() returns at once, join() waits
main: main thread | a: Anna | b: Ben
0>>1: start()
0>>2: start()
1: cooks soup
2: bakes a cake
0: join(): waits for both
1-->0: finished
2-->0: finished
0: prints the results
::

> warn: start, not run|If you call `run()` yourself, no new thread is made. The work runs in the old thread, one after the other. It is a favourite trick question.

In real programs you seldom make threads by hand. You give the work to a [thread pool](thread-pool.html).

## The first trap: look, then take
One egg is left. Anna looks: one egg. Ben looks: one egg. Both take it.

```java
class Fridge {
    private int eggs = 1;

    boolean take() throws InterruptedException {
        if (eggs == 0) return false;                      // 1. look
        Thread.sleep(200);                                //    a short moment passes
        eggs = eggs - 1;                                  // 2. take
        return true;
    }
}

Fridge fridge = new Fridge();
int[] got = new int[2];                                   // one place for each cook
Thread[] cooks = new Thread[2];
for (int i = 0; i < 2; i++) {
    int me = i;
    cooks[i] = new Thread(() -> {
        try { got[me] = fridge.take() ? 1 : 0; } catch (InterruptedException e) { return; }
    });
    cooks[i].start();
}
for (Thread c : cooks) c.join();
System.out.println("1 egg, but cooks with an egg: " + (got[0] + got[1]));
```
```python
import threading
import time

class Fridge:
    def __init__(self) -> None:
        self._eggs = 1

    def take(self) -> bool:
        if self._eggs == 0:  # 1. look
            return False
        time.sleep(0.2)  # a short moment passes
        self._eggs = self._eggs - 1  # 2. take
        return True

fridge = Fridge()
got: list[bool] = []  # what each cook got
cooks = [threading.Thread(target=lambda: got.append(fridge.take())) for _ in range(2)]
for c in cooks:
    c.start()
for c in cooks:
    c.join()
print(f"1 egg, but cooks with an egg: {sum(got)}")
```
```text
1 egg, but cooks with an egg: 2
```

**Two** cooks believe that they have the last egg. The pause in the middle is only there so that you see the mistake every time. Without it the mistake happens too, but perhaps once in a million times. That makes it so nasty: all tests are green, and one night it goes wrong.

::useq Both looked before anybody took
Anna:actor | f: Fridge | Ben:actor
0>1: take()
1: looks: 1 egg
2>>1: take()
1: looks: still 1 egg
1-->0: true, here is the egg
1-->2: true, here is the egg
::

This is called a **race condition**: the result depends on who is faster. This kind has the name *check then act*. Look for it in every design: *Is the seat free? Then book it. Is there enough money? Then pay.*

## The second trap: count = count + 1
It looks like one step. The computer needs three: **read** the number, **add** one, **write** it back. Another thread may come in between.

::cells Two people are counted, but the number grows only by one
row Anna: read 5, 5 + 1, write 6:ok
row Ben: :gap, read 5:hot, 5 + 1, write 6:hot
note: Ben read the 5 before Anna wrote the 6. One of the two steps is lost
::

This is a **lost update**. With 5 people at 5 doors it looks like this:

```java
class Counter {
    int people = 0;
    void enter() throws InterruptedException {
        int seen = people;                                // read
        Thread.sleep(200);                                // the others read too
        people = seen + 1;                                // write
    }
}

Counter counter = new Counter();
Thread[] doors = new Thread[5];
for (int i = 0; i < 5; i++) {
    doors[i] = new Thread(() -> {
        try { counter.enter(); } catch (InterruptedException e) { return; }
    });
    doors[i].start();
}
for (Thread d : doors) d.join();
System.out.println("5 people came in, counted: " + counter.people);
```
```python
import threading
import time

class Counter:
    def __init__(self) -> None:
        self.people = 0

    def enter(self) -> None:
        seen = self.people  # read
        time.sleep(0.2)  # the others read too
        self.people = seen + 1  # write

counter = Counter()
doors = [threading.Thread(target=counter.enter) for _ in range(5)]
for d in doors:
    d.start()
for d in doors:
    d.join()
print(f"5 people came in, counted: {counter.people}")
```
```text
5 people came in, counted: 1
```

The repair is a **lock**. It is the topic of the [next lesson](locks.html).

## When is there no danger?
::stack Three safe situations, and one that needs a lock
cols: situation | why it is safe | example
{good} Nothing is shared | each thread has its own objects | local variables
{good} Nothing changes | reading together is harmless | records, frozen dataclasses
{good} Only one thread writes | the others hand it their wishes | a queue with one worker
{hot} Shared **and** changing | needs a lock | seats, balances, counters
::

This is a good reason for [objects that never change](encapsulation.html): you can give them to a hundred threads.

## The life of a thread
::state From new to finished
NEW@0,0 | RUNNING:ok@1.6,0 | WAITING:hl@1.6,1.3 | FINISHED@3.2,0
NEW > RUNNING: start()
RUNNING > WAITING: sleep, join, lock is taken
WAITING > RUNNING: goes on
RUNNING > FINISHED: run() ends
::

A finished thread cannot be started again. For the next job you need a new one, or a pool that keeps its threads.

## Java and Python differ here
::stack How much can really run at the same time?
cols: | Java | Python (normal version)
{good} Threads that wait (network, disk) | side by side | side by side
{hot} Threads that calculate | side by side, one per processor core | only **one at a time**
{plain} For heavy calculation | threads | several processes
::

In the normal Python, a rule called *GIL* (global interpreter lock) lets only one thread run Python code at a time. **This does not protect your program.** Python may switch threads between "look" and "take", as you saw above. You need locks in Python too.

Java has a second kind since version 21, *virtual threads*. They are very light, so you can start 100,000 of them for work that mostly waits.

::bars Eight downloads, each waits one second for the network
One after the other | 8 s | 8 | hot
Eight threads | about 1 s | 1 | good
::

> tip: How to use this in an interview|First build the design without threads. Then point to one place and say: "Two people could both see this seat as free. Look and book must be one step, so I put a lock here."

## The official words
| They say | It means |
| **Concurrency** | Several things are in progress during the same time |
| **Parallelism** | Several things really run at the same moment, each on its own core |
| **Process** | A running program with its own memory. Its threads live inside it |
| **Context switch** | The computer puts one thread aside and goes on with another |
| **Shared mutable state** | Data that many threads can see and change: the danger |
| **Thread-safe** | Right, however many threads use it at the same moment |

!! A thread is one line of work. All threads of a program share the same objects.
!! A race: the result depends on who is faster. Typical forms are check then act, and lost update.
!! No race if nothing is shared or nothing changes.

?? What do two threads share, and what does each have for itself?
They share the objects. Each has its own local variables and its own place in the code.
?? What does join do?
It waits until the other thread is finished.
?? Why is `count = count + 1` dangerous with two threads?
It is three steps: read, add, write. Both may read the same old number, and then one step is lost.
?? What is "check then act"?
You look first and act later. In between, another thread can change what you saw, for example take the last egg.
?? Does the GIL in Python protect your data?
No. It lets only one thread run at a time, but the switch can come between two of your lines. You still need locks.
