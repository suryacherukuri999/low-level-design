title: Locks: one after the other, please
sum: The tool against races, how much to lock, and the mistake that stops a whole program forever.
words: lock mutex semaphore synchronized reentrantlock critical section deadlock lock order atomic concurrenthashmap volatile read write lock granularity trylock
code: egg shelf atom
---
A race happens when two threads change the same thing at the same time. A **lock** makes them take turns. Only one can hold it, the others wait in front of it.

> ex: The key of a changing room|A small shop has one changing room and one key. You take the key, go in, change, and bring it back. Whoever comes in the meantime waits. Nobody runs into you, as long as **everybody** takes the key. One person who climbs over the wall is enough, and the key was useless.

## Look and take become one step
The part of the code that only one thread may run at a time is called the *critical section*. Java has the word `synchronized` for it, Python the word `with` and a lock object.

```java
class Fridge {
    private int eggs = 1;

    /** Only one thread at a time can be in here. */
    synchronized boolean take() throws InterruptedException {
        if (eggs == 0) return false;                      // look
        Thread.sleep(50);                                 // the other one must wait
        eggs = eggs - 1;                                  // take
        return true;
    }
    synchronized int eggs() { return eggs; }              // reading takes the key too
}

Fridge fridge = new Fridge();
int[] got = new int[2];
Thread[] cooks = new Thread[2];
for (int i = 0; i < 2; i++) {
    int me = i;
    cooks[i] = new Thread(() -> {
        try { got[me] = fridge.take() ? 1 : 0; } catch (InterruptedException e) { return; }
    });
    cooks[i].start();
}
for (Thread c : cooks) c.join();
int winners = got[0] + got[1];
System.out.println("eggs left: " + fridge.eggs() + ", cooks with an egg: " + winners);
```
```python
import threading
import time

class Fridge:
    def __init__(self) -> None:
        self._eggs = 1
        self._lock = threading.Lock()

    def take(self) -> bool:
        with self._lock:  # only one thread at a time can be in here
            if self._eggs == 0:  # look
                return False
            time.sleep(0.05)  # the other one must wait
            self._eggs -= 1  # take
            return True

    def eggs(self) -> int:
        with self._lock:  # reading takes the key too
            return self._eggs

fridge = Fridge()
got: list[bool] = []
cooks = [threading.Thread(target=lambda: got.append(fridge.take())) for _ in range(2)]
for c in cooks:
    c.start()
for c in cooks:
    c.join()
print(f"eggs left: {fridge.eggs()}, cooks with an egg: {sum(got)}")
```
```text
eggs left: 0, cooks with an egg: 1
```

::useq Ben waits in front of the lock
Anna:actor | f: Fridge | Ben:actor
0>1: take()
1: Anna has the lock
2>>1: take()
2: waits
1: looks: 1 egg. Takes it
1-->0: true, lock is free again
1: now Ben has the lock
1: looks: 0 eggs
1-->2: false
::

::lanes With a lock, "look and take" never overlap
x: 0 ms, 50 ms, 100 ms, 150 ms
lane Anna :: 0-1 look and take:ok
lane Ben :: 0-1 waits:dim; 1-2 look, none left:warm
::

What `synchronized` does: every Java object has one invisible key. A `synchronized` method takes the key of `this`, and gives it back at the end, also when an error comes. `with self._lock` does the same in Python.

> warn: The wall next to the door|A lock only helps when **every** place that touches the data takes the **same** lock. One method without it, even a method that only reads, breaks the protection. Keep the data `private`, then you can count the places.

## How much to lock
Two people want to book two **different** seats in a cinema. Must one wait for the other?

::stack One big key or many small ones?
cols: what you lock | good | bad
{warm} The whole cinema | simple, hard to do wrong | everybody waits for everybody
{tcp} One show | good middle way | people of the same show wait
{good} One seat | nearly nobody waits | booking 3 seats needs 3 locks: danger of a deadlock
::

Start with the big lock, it is correct. Then say how you would make it smaller. And keep the work **inside** the lock short: calculate and send emails outside.

::lanes Slow work inside the lock makes the queue long
x: 0 s, 1 s, 2 s, 3 s
lane Bad, Anna :: 0-1.5 book and send mail:hot
lane Bad, Ben :: 0-1.5 waits:dim; 1.5-3 book and mail:hot
lane Good, Anna :: 0-0.5 book:ok; 0.5-1.5 mail
lane Good, Ben :: 0-0.5 waits:dim; 0.5-1 book:ok; 1-2 mail
::

## Deadlock: two wait for each other forever
Anna moves books from shelf 1 to shelf 2. Ben moves books from 2 to 1. Each needs **both** locks.

::flow Each holds what the other one needs
Anna:c@0,0 | Ben:c@2,1
Shelf 1:st@0,1 | Shelf 2:st@2,0
Anna +> Shelf 1: holds
Ben +> Shelf 2: holds
Anna => Shelf 2: waits for
Ben => Shelf 1: waits for
::

Nobody gives anything back, so both wait until the program is killed. This is a **deadlock**. The easiest cure: everybody takes the locks **in the same order**, for example the smaller number first.

```java
class Shelf {
    final int id;
    private int books;
    Shelf(int id, int books) { this.id = id; this.books = books; }

    static void move(Shelf from, Shelf to, int n) {
        Shelf first = from.id < to.id ? from : to;        // always the smaller id first
        Shelf second = first == from ? to : from;
        synchronized (first) {
            synchronized (second) {
                if (from.books < n) return;
                from.books -= n;
                to.books += n;
            }
        }
    }
    synchronized int books() { return books; }
}

Shelf one = new Shelf(1, 100), two = new Shelf(2, 100);
Thread anna = new Thread(() -> { for (int i = 0; i < 1000; i++) Shelf.move(one, two, 3); });
Thread ben = new Thread(() -> { for (int i = 0; i < 1000; i++) Shelf.move(two, one, 3); });
anna.start(); ben.start();
anna.join(); ben.join();
System.out.println("no deadlock, books together: " + (one.books() + two.books()));
```
```python
import threading

class Shelf:
    def __init__(self, shelf_id: int, books: int) -> None:
        self.id = shelf_id
        self._books = books
        self._lock = threading.Lock()

    @staticmethod
    def move(source: "Shelf", target: "Shelf", n: int) -> None:
        first, second = sorted((source, target), key=lambda s: s.id)  # smaller id first
        with first._lock:
            with second._lock:
                if source._books < n:
                    return
                source._books -= n
                target._books += n

    def books(self) -> int:
        with self._lock:
            return self._books

one, two = Shelf(1, 100), Shelf(2, 100)

def work(source: Shelf, target: Shelf) -> None:
    for _ in range(1000):
        Shelf.move(source, target, 3)

anna = threading.Thread(target=work, args=(one, two))
ben = threading.Thread(target=work, args=(two, one))
anna.start()
ben.start()
anna.join()
ben.join()
print(f"no deadlock, books together: {one.books() + two.books()}")
```
```text
no deadlock, books together: 200
```

::flow Same order for everybody: no circle is possible
Anna:c@0,0 | Ben:c@0,1
Shelf 1 first:st@1.7,0.5 | then Shelf 2:st@3.3,0.5
Anna +> Shelf 1 first
Ben ~> Shelf 1 first: waits here, holds nothing
Shelf 1 first > then Shelf 2
::

Another cure is a time limit: try to get the lock for one second, otherwise give everything back and try again later. In Java `lock.tryLock(1, SECONDS)` of a `ReentrantLock`, in Python `lock.acquire(timeout=1)`.

## Ready tools save you the lock
For simple things there are classes with the lock built in.

::stack Which tool for what?
cols: you need | Java | Python
{tcp} A counter | `AtomicInteger` | `Lock` and `+= 1`
{tcp} A map for many threads | `ConcurrentHashMap` | `dict` and a `Lock`
{tcp} Hand work to others | `BlockingQueue` | `queue.Queue`
{tcp} Let 3 in at once | `Semaphore(3)` | `threading.Semaphore(3)`
{tcp} Many readers, few writers | `ReentrantReadWriteLock` | not in the standard library
::

*Atomic* means: cannot be cut in the middle. But be careful. Two safe steps one after the other are **not** one safe step:

```java
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

ConcurrentHashMap<String, Integer> visits = new ConcurrentHashMap<>();
AtomicInteger total = new AtomicInteger();
Runnable visitor = () -> {
    for (int i = 0; i < 1000; i++) {
        // wrong: visits.put("home", visits.get("home") + 1) are two steps
        visits.merge("home", 1, Integer::sum);            // right: one step
        total.incrementAndGet();
    }
};
Thread a = new Thread(visitor), b = new Thread(visitor);
a.start(); b.start();
a.join(); b.join();
System.out.println("home: " + visits.get("home") + ", total: " + total.get());
```
```python
import threading

visits: dict[str, int] = {}
total = 0
lock = threading.Lock()

def visitor() -> None:
    global total
    for _ in range(1000):
        with lock:  # both changes in one step
            visits["home"] = visits.get("home", 0) + 1
            total += 1

a = threading.Thread(target=visitor)
b = threading.Thread(target=visitor)
a.start()
b.start()
a.join()
b.join()
print(f"home: {visits['home']}, total: {total}")
```
```text
home: 2000, total: 2000
```

> note: Locks also carry news|Each processor core keeps copies of values close to itself. Without a lock, one thread may not see what another has just written. Taking a lock makes the newest values visible. In Java, a single flag can also be marked `volatile` for this.

## Your five rules
::steps Rules for locks in an interview
Find what is shared and changes | seats, balances, counters | first
One lock, private, beside the data | not a public object | where
Look and act inside the same lock | also the methods that only read | what
Keep it short | no network, no email, no foreign code inside | how long
Two locks? Always in the same order | for example by number | safety
::

> tip: Say it aloud|"Booking checks and changes the seat, so both go into one lock per show. I send the ticket after the lock is released. If I ever need two shows at once, I lock the smaller id first."

## The official words
| They say | It means |
| **Mutex** | Another word for a lock that only one thread can hold |
| **Lock granularity** | How much one lock protects: the whole cinema or one seat |
| **Contention** | Many threads want the same lock and have to wait |
| **Reentrant lock** | The thread that holds the lock may take it once more |
| **Monitor** | The invisible key that every Java object has |
| **Starvation** | One thread waits and waits, and never gets its turn |

!! A lock lets one thread at a time into the critical section. Everybody must use the same lock.
!! Keep locks short and close to the data. Start with one big lock, then make it smaller.
!! Deadlock: two threads hold what the other needs. Always take locks in the same order.

?? What does a `synchronized` method lock in Java?
The object itself, `this`. Two different objects do not block each other.
?? Why must a method that only reads take the lock too?
Otherwise it can see a half finished change or an old value.
?? What is a deadlock?
Two threads each hold a lock and wait for the lock of the other one. Both wait forever.
?? How do you prevent it most easily?
All threads take the locks in the same order, for example by the id of the objects.
?? Why is `map.put(k, map.get(k) + 1)` wrong even with a ConcurrentHashMap?
get and put are each safe, but another thread can come between them. Use one step such as `merge`.
