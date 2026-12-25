title: Singleton: exactly one, for everybody
sum: How to make sure there is only one object, four ways to do it safely with threads, and why many people avoid it.
words: singleton pattern one instance getInstance eager lazy double checked locking volatile enum holder static thread safe global state testing dependency injection
code: race safe holder clean
---
A **singleton** is a class of which there is **exactly one object** in the whole program, and everybody can reach it. It is the simplest pattern to understand, the easiest one to get wrong with threads, and the one that is used too often. Interviewers like it for all three reasons.

> ex: The number machine in a bakery|You take a paper with a number: 41, 42, 43. If there were two machines, two people would both have number 42, and there would be a fight about the last bread. There must be one machine, and everybody must know where it stands.

## What the class must do
Three things are enough:

1. The constructor is **private**. Nobody outside can write `new`.
2. The class keeps its **one object** in a static field.
3. A **static method** gives this object to everybody.

::uml The class keeps its own only object
NumberMachine:hl@0,0 | - INSTANCE: NumberMachine $ | - last: int | - NumberMachine() | + get(): NumberMachine $ | + next(): int
note N1@1.2,0 | Underlined = static. It belongs to the class, so there is one of it.
N1 .. NumberMachine
Counter@0,1
Counter ..> NumberMachine: get()
::

## The first try, and what goes wrong
The object is made when somebody needs it for the first time. This is called **lazy** creation.

```java
import java.util.*;
import java.util.concurrent.*;

class LazyMachine {
    static int built = 0;
    private static LazyMachine instance;

    private LazyMachine() {
        try { Thread.sleep(50); } catch (InterruptedException e) { }   // reading a file
        synchronized (LazyMachine.class) { built++; }
    }

    static LazyMachine get() {
        if (instance == null) instance = new LazyMachine();
        return instance;
    }
}

ExecutorService pool = Executors.newFixedThreadPool(2);
Future<LazyMachine> a = pool.submit(LazyMachine::get);
Future<LazyMachine> b = pool.submit(LazyMachine::get);
System.out.println("same machine: " + (a.get() == b.get() && LazyMachine.built == 1));
System.out.println("machines built: " + LazyMachine.built);
pool.shutdown();
```
```python
import threading
import time
from concurrent.futures import ThreadPoolExecutor

class LazyMachine:
    built = 0
    count_lock = threading.Lock()
    _instance: "LazyMachine | None" = None

    def __init__(self) -> None:
        time.sleep(0.05)  # reading a file
        with LazyMachine.count_lock:
            LazyMachine.built += 1

    @classmethod
    def get(cls) -> "LazyMachine":
        if cls._instance is None:
            cls._instance = cls()
        return cls._instance

with ThreadPoolExecutor(2) as pool:
    a = pool.submit(LazyMachine.get)
    b = pool.submit(LazyMachine.get)
print("same machine:", str(a.result() is b.result() and LazyMachine.built == 1).lower())
print("machines built:", LazyMachine.built)
```
```text
same machine: false
machines built: 2
```

Two threads (two workers inside one program) ask at the same moment. Both see "there is none yet", and both build one.

::useq Two threads, two machines, two people with number 1
Thread A:actor | m: LazyMachine | Thread B:actor
0>1: get()
1: none yet, start to build
2>1: get()
1: still none, build too
1-->0: machine 1
1-->2: machine 2
::

## Four safe ways
### 1. Make it at the start (eager)
The shortest and best default. The object is made when the class is loaded. Java does this exactly once, and no thread can come too early.

```java
class NumberMachine {
    private static final NumberMachine INSTANCE = new NumberMachine();
    private int last = 0;

    private NumberMachine() { }

    static NumberMachine get() { return INSTANCE; }

    synchronized int next() { return ++last; }          // two counters may press at once
}

System.out.println(NumberMachine.get().next());
System.out.println(NumberMachine.get().next());
System.out.println(NumberMachine.get() == NumberMachine.get());
```
```python
import threading

class NumberMachine:
    def __init__(self) -> None:
        self._last = 0
        self._lock = threading.Lock()

    def next(self) -> int:
        with self._lock:  # two counters may press at once
            self._last += 1
            return self._last

machine = NumberMachine()  # a file (module) is loaded once: this is the singleton

print(machine.next())
print(machine.next())
print(str(machine is machine).lower())
```
```text
1
2
true
```

In Python the usual way is even simpler: make one object at the end of a file and import it. A file is only loaded once.

### 2. Lock the method
If making the object is slow and perhaps never needed, keep it lazy and let only one thread in at a time: write `synchronized` in front of `get()` (Java) or use a `Lock` (Python). It is correct. Every call pays a small price for the lock.

::lanes With a lock, the second thread waits and then finds the finished object
x: 0 ms, 20 ms, 40 ms, 60 ms, 80 ms
lane Thread A :: 0-2.5 holds the lock and builds:hot; 2.5-4 uses the machine:ok
lane Thread B :: 0-2.5 waits at the lock:dim; 2.5-4 finds it, uses it:ok
mark 2.5: ready
::

### 3. Holder class, or double check
Two ways to be lazy **and** fast. The first one uses the fact that Java loads an inner class only when it is needed. (The Python version shows `@cache`: it remembers the answer of a function. That is fine as long as the first call does not come from two threads at once.) The second way looks twice: once without a lock, and once more inside it.

```java
class HolderMachine {
    private HolderMachine() { System.out.println("built"); }
    private static class Holder { static final HolderMachine ONE = new HolderMachine(); }
    static HolderMachine get() { return Holder.ONE; }
}

class CheckedMachine {
    private static volatile CheckedMachine instance;      // volatile is a must here
    private CheckedMachine() { System.out.println("built"); }

    static CheckedMachine get() {
        if (instance == null) {                           // quick look without a lock
            synchronized (CheckedMachine.class) {
                if (instance == null) instance = new CheckedMachine();   // look again
            }
        }
        return instance;
    }
}

HolderMachine.get(); HolderMachine.get();
CheckedMachine.get(); CheckedMachine.get();
System.out.println("done");
```
```python
import threading
from functools import cache

class SimpleMachine:
    def __init__(self) -> None:
        print("built")

@cache
def the_machine() -> SimpleMachine:
    return SimpleMachine()  # runs once, then the answer is remembered

class CheckedMachine:
    _instance: "CheckedMachine | None" = None
    _lock = threading.Lock()

    def __init__(self) -> None:
        print("built")

    @classmethod
    def get(cls) -> "CheckedMachine":
        if cls._instance is None:  # quick look without a lock
            with cls._lock:
                if cls._instance is None:  # look again
                    cls._instance = cls()
        return cls._instance

the_machine(); the_machine()
CheckedMachine.get(); CheckedMachine.get()
print("done")
```
```text
built
built
done
```

::activity Why look twice?
s:start@0,0 | none?:d@1,0 | Take the lock@2,0 | still none?:d@3,0 | Build it:hl@3,1
Give it back:ok@1,1 | e:end@0,1
s > none?
none? > Give it back: [no]
none? > Take the lock: [yes]
Take the lock > still none?
still none? > Build it: [yes]
still none? > Give it back: [no]
Build it > Give it back
Give it back > e
::

While you waited for the lock, somebody else may have built it. That is why you look again. `volatile` in Java makes sure that other threads see the object only when it is completely finished.

### 4. An enum with one value (Java)
`enum NumberMachine { ONE; ... }`. Java promises that each enum value exists once, even when objects are saved to a file and loaded again. Short and very safe, but unusual to read.

::stack Which one do you write?
cols: Way | Lazy? | Say this
{good} Eager field | No | "Simple and safe, my default"
{warm} Locked method | Yes | "Correct, a little slower at each call"
{eth} Holder class | Yes | "Lazy and fast without a lock in my code"
{tcp} Double check | Yes | "Needs `volatile`, easy to get wrong"
{plain} Enum | No | "Safest in Java, also when saved and loaded"
::

## Why many people avoid it
A singleton is a **global variable** in a nice coat. Three problems follow:

- **Hidden dependency.** You cannot see from outside that `Counter` needs the machine. It says so nowhere.
- **Tests disturb each other.** Test 1 takes numbers 1 to 3. Test 2 expects to begin with 1 and gets 4.
- **"Only one" is often a wish of today.** Next year the shop opens a second branch with its own numbers.

::cells The second test sees what the first one left behind
row Test 1: gets 1:ok, gets 2:ok, gets 3:ok
row Test 2: wants 1, gets 4:hot
note: run alone, test 2 is green. Run after test 1, it is red
::

## The better way: one object, but handed in
"There should be one" and "everybody can grab it" are two different things. You usually need only the first. Make **one** object at the start of the program and hand it to those who need it.

```java
class NumberMachine {
    private int last = 0;
    synchronized int next() { return ++last; }
}

class Counter {
    private final String name;
    private final NumberMachine machine;
    Counter(String name, NumberMachine machine) {
        this.name = name;
        this.machine = machine;
    }
    String serve() { return name + " serves number " + machine.next(); }
}

NumberMachine one = new NumberMachine();                 // main makes exactly one
Counter bread = new Counter("bread", one);
Counter cakes = new Counter("cakes", one);
System.out.println(bread.serve());
System.out.println(cakes.serve());
System.out.println(new Counter("test", new NumberMachine()).serve());
```
```python
import threading

class NumberMachine:
    def __init__(self) -> None:
        self._last = 0
        self._lock = threading.Lock()

    def next(self) -> int:
        with self._lock:
            self._last += 1
            return self._last

class Counter:
    def __init__(self, name: str, machine: NumberMachine) -> None:
        self._name = name
        self._machine = machine

    def serve(self) -> str:
        return f"{self._name} serves number {self._machine.next()}"

one = NumberMachine()  # the start of the program makes exactly one
bread = Counter("bread", one)
cakes = Counter("cakes", one)
print(bread.serve())
print(cakes.serve())
print(Counter("test", NumberMachine()).serve())
```
```text
bread serves number 1
cakes serves number 2
test serves number 1
```

::uml One object, but nobody grabs it secretly
Main@0.5,0
NumberMachine:ok@1.7,0 | - last: int | + next(): int
Counter@0.5,1 | - machine: NumberMachine | + serve(): String
Main ..> NumberMachine: makes one
Main ..> Counter: makes, hands it in
Counter --> NumberMachine
::

## When a real singleton is fine
For things without changing content or which really exist once in a process: a logger, settings that are read once at the start, a registry of drivers. In Java, `Runtime.getRuntime()` is a singleton. In Python, `None` is one.

> tip: In the interview|If you are asked to write one, write the eager version, then explain why the lazy one breaks with two threads. If you use one in a design ("ParkingLot as a singleton"), add: "I would rather create one in `main` and pass it in, then I can test it."

## The official words
| They say | It means |
| **getInstance()** | The usual name of the method that gives out the one object |
| **Lazy initialization, eager initialization** | Made at the first use, or made at the start |
| **Thread-safe** | Right also when several threads call it at the same moment |
| **Double-checked locking** | Look once without the lock and once more inside it |
| **Race condition** | Both threads see "none yet", and both build one |
| **Global state** | Data that the whole program can read and change |

!! A singleton has a private constructor, one static object and one static way to get it.
!! The lazy version without a lock can build two objects. Eager creation is the simple cure.
!! One object is fine, global access is the problem. I create one in main and hand it in.

?? Why is the constructor private?
So that nobody outside can make a second object.
?? How can the simple lazy version create two objects?
Two threads both see that there is none yet, and both build one.
?? What is `volatile` for in the double check?
Other threads see the object only when it is completely built, never half finished.
?? Why are singletons a problem in tests?
What one test leaves behind changes the result of the next one, because all share the same object.
?? What is a good alternative?
Create one object at the start of the program and hand it to the classes that need it.
