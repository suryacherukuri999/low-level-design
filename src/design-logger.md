title: Design a logger
sum: A small library that writes down what a program does. Levels, several targets with their own look, and a writer in the background that loses nothing.
words: logging framework log4j logger level debug info warn error fatal appender formatter handler sink async asynchronous queue producer consumer poison pill strategy decorator thread safe low level design
code: log log log
---
At night the shop stops working. In the morning you ask: what happened? Nobody was there. But the program has written a diary, line by line: "02:13 card service does not answer". A **logger** writes this diary. You use one every day. Now you build it.

> ex: The log book of a ship|On a ship somebody writes a line every hour: time, place, wind, special things. Most of the lines are boring. But when something goes wrong, the book is the first thing people open. And the captain does not write. The captain says it aloud, goes on steering, and a sailor writes it down.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} Where do the lines go? | "Screen and file. Later other places." | an interface for the target
{hot} Are all lines equally important? | "No. DEBUG, INFO, WARN, ERROR, FATAL." | an enum with an order
{hot} May writing slow the program down? | "As little as possible." | a queue and a writer in the background
{hot} May lines get lost at the end? | "No." | close cleanly, write the rest first
{good} Do all targets look the same? | "No. People read text, machines read JSON." | the look is a rule as an object
{good} Do many threads use it? | "Yes, all of them." | lines must not be mixed
::

## Name
::cells One line and its parts
row part: time, level, logger, text
row example: 02:13, ERROR:hot, shop, card service does not answer
note: The parts stay apart as long as possible. Only the target makes a string out of them.
::

::stack What the five levels mean
cols: level | meaning | example
{plain} DEBUG | details for the people who build it | "cart has 3 lines"
{good} INFO | normal, but worth a note | "order 7 placed"
{warm} WARN | strange, but it goes on | "card service is slow"
{hot} ERROR | something did not work | "card refused"
{hot} FATAL | the program must stop | "no database"
::

## Draw
::uml The classes
Logger:hl@0,0 | - name | - from: Level | - targets: List of Target | + log(level, text) | + info(text), warn(text) ...
interface Target:new@1.6,0 | + write(entry) | + close()
record Entry@0,1.7 | + time, level | + logger, text
TextTarget@1.2,1.7 | - from: Level | - out: takes a line | + write(entry)
Background:ok@2.4,1.7 | - queue | - inner: Target | + write(entry) | + close()
interface Format@1.2,3 | + line(entry): String
Logger --> 0..* Target
Logger ..> Entry: makes
TextTarget ..|> Target
Background ..|> Target
Background --> 1 Target: inner
TextTarget --> 1 Format
::

Three things can change alone: **where** a line goes (`Target`), **how** it looks (`Format`), and **which** lines are wanted (`Level`). In known libraries a target is called *appender* or *handler*, and a format is called *layout* or *formatter*.

`Background` is a target **around** another target, so it is a [Decorator](decorator.html). Any target can be made fast with it, and the logger does not notice.

::stack Every line passes two sieves
cols: the call | logger: INFO or more | screen: WARN or more | file: DEBUG or more
{plain} `debug(...)` | stops here | |
{good} `info(...)` | goes on | stops here | written
{warm} `warn(...)` | goes on | written | written
{hot} `error(...)` | goes on | written | written
::

In some books each level is an object of its own in a [chain of responsibility](chain-of-responsibility.html). Here one comparison does the same work.

## Write
```java
import java.util.*;
import java.util.concurrent.*;
import java.util.function.*;

enum Level { DEBUG, INFO, WARN, ERROR, FATAL }          // the order counts

record Entry(String time, Level level, String logger, String text) { }

interface Format { String line(Entry e); }

interface Target {
    void write(Entry e);
    default void close() { }
}

class TextTarget implements Target {                    // screen, file, a list in a test
    private final Level from;
    private final Format format;
    private final Consumer<String> out;

    TextTarget(Level from, Format format, Consumer<String> out) {
        this.from = from; this.format = format; this.out = out;
    }
    public synchronized void write(Entry e) {           // one line at a time
        if (e.level().compareTo(from) >= 0) out.accept(format.line(e));
    }
}

class Logger {
    private final String name;
    private final Level from;
    private final Supplier<String> clock;
    private final List<Target> targets;

    Logger(String name, Level from, Supplier<String> clock, List<Target> targets) {
        this.name = name; this.from = from; this.clock = clock;
        this.targets = List.copyOf(targets);
    }
    void log(Level level, String text) {
        if (level.compareTo(from) < 0) return;          // cheap, before all other work
        Entry e = new Entry(clock.get(), level, name, text);
        for (Target t : targets) t.write(e);
    }
    void debug(String text) { log(Level.DEBUG, text); }
    void info(String text) { log(Level.INFO, text); }
    void warn(String text) { log(Level.WARN, text); }
    void error(String text) { log(Level.ERROR, text); }
    void close() { for (Target t : targets) t.close(); }
}
```
```python
from collections.abc import Callable
from dataclasses import dataclass
from enum import IntEnum
from queue import Queue
from threading import Lock, Thread
from typing import Protocol

class Level(IntEnum):                               # the order counts
    DEBUG = 1
    INFO = 2
    WARN = 3
    ERROR = 4
    FATAL = 5

@dataclass(frozen=True)
class Entry:
    time: str
    level: Level
    logger: str
    text: str

Format = Callable[[Entry], str]

class Target(Protocol):
    def write(self, e: Entry) -> None: ...
    def close(self) -> None: ...

class TextTarget:                                   # screen, file, a list in a test
    def __init__(self, start: Level, format: Format, out: Callable[[str], None]) -> None:
        self._from = start
        self._format = format
        self._out = out
        self._lock = Lock()

    def write(self, e: Entry) -> None:              # one line at a time
        with self._lock:
            if e.level >= self._from:
                self._out(self._format(e))

    def close(self) -> None:
        pass

class Logger:
    def __init__(self, name: str, start: Level, clock: Callable[[], str],
                 targets: list[Target]) -> None:
        self._name = name
        self._from = start
        self._clock = clock
        self._targets = tuple(targets)

    def log(self, level: Level, text: str) -> None:
        if level < self._from:                      # cheap, before all other work
            return
        e = Entry(self._clock(), level, self._name, text)
        for t in self._targets:
            t.write(e)

    def debug(self, text: str) -> None:
        self.log(Level.DEBUG, text)

    def info(self, text: str) -> None:
        self.log(Level.INFO, text)

    def warn(self, text: str) -> None:
        self.log(Level.WARN, text)

    def error(self, text: str) -> None:
        self.log(Level.ERROR, text)

    def close(self) -> None:
        for t in self._targets:
            t.close()
```

## Write: the sailor in the background
A disk is slow. If each thread writes by itself, customers wait for the diary. So the thread only puts the entry into a queue, and **one** writer takes it out. This is [producer and consumer](producer-consumer.html).

::lanes Who waits for the disk?
x: 0, 1, 2, 3, 4, 5, 6
lane without a queue :: 0-1 order:ok; 1-3 waits for the disk:hot; 3-4 order:ok; 4-6 waits for the disk:hot
lane with a queue :: 0-1 order:ok; 1-2 order:ok; 2-3 order:ok
lane writer :: 1-3 line 1; 3-5 line 2; 5-6 line 3
::

```java
class Background implements Target {
    private static final Entry END = new Entry("", Level.FATAL, "", "end");
    private final BlockingQueue<Entry> queue;
    private final Target inner;
    private final Thread writer = new Thread(this::work);

    Background(Target inner, int size) {
        this.inner = inner;
        queue = new ArrayBlockingQueue<>(size);         // never without a limit
        writer.start();
    }
    public void write(Entry e) {
        try { queue.put(e); }                           // waits only if the queue is full
        catch (InterruptedException x) { Thread.currentThread().interrupt(); }
    }
    private void work() {
        try { for (Entry e = queue.take(); e != END; e = queue.take()) inner.write(e); }
        catch (InterruptedException x) { Thread.currentThread().interrupt(); }
    }
    public void close() {
        write(END);                                     // comes after all other entries
        try { writer.join(); }                          // so nothing is lost
        catch (InterruptedException x) { Thread.currentThread().interrupt(); }
        inner.close();
    }
}
```
```python
class Background:
    END = Entry("", Level.FATAL, "", "end")

    def __init__(self, inner: Target, size: int) -> None:
        self._inner = inner
        self._queue: Queue[Entry] = Queue(size)     # never without a limit
        self._writer = Thread(target=self._work)
        self._writer.start()

    def write(self, e: Entry) -> None:
        self._queue.put(e)                          # waits only if the queue is full

    def _work(self) -> None:
        while (e := self._queue.get()) is not self.END:
            self._inner.write(e)

    def close(self) -> None:
        self.write(self.END)                        # comes after all other entries
        self._writer.join()                         # so nothing is lost
        self._inner.close()
```

```java
List<String> file = new ArrayList<>();
Format text = e -> e.time() + " " + e.level() + " " + e.logger() + ": " + e.text();
Format json = e -> "{\"level\": \"" + e.level() + "\", \"text\": \"" + e.text() + "\"}";
Target screen = new TextTarget(Level.WARN, text, System.out::println);
Target disk = new Background(new TextTarget(Level.DEBUG, json, file::add), 100);
Logger log = new Logger("shop", Level.INFO, () -> "02:13", List.of(screen, disk));

log.debug("cart has 3 lines");                          // the logger wants INFO or more
log.info("order 7 placed");                             // only the file wants this
log.warn("card service is slow");                       // both want this
log.error("card refused");

List<Thread> people = new ArrayList<>();
for (int i = 0; i < 4; i++) people.add(new Thread(() -> {
    for (int n = 0; n < 250; n++) log.info("click");
}));
for (Thread t : people) t.start();
for (Thread t : people) t.join();
log.close();
System.out.println(file.get(0));
System.out.println(file.size() + " lines in the file");
```
```python
file: list[str] = []

def text(e: Entry) -> str:
    return f"{e.time} {e.level.name} {e.logger}: {e.text}"

def json(e: Entry) -> str:
    return f'{{"level": "{e.level.name}", "text": "{e.text}"}}'

screen = TextTarget(Level.WARN, text, print)
disk = Background(TextTarget(Level.DEBUG, json, file.append), 100)
log = Logger("shop", Level.INFO, lambda: "02:13", [screen, disk])

log.debug("cart has 3 lines")                       # the logger wants INFO or more
log.info("order 7 placed")                          # only the file wants this
log.warn("card service is slow")                    # both want this
log.error("card refused")

def click() -> None:
    for _ in range(250):
        log.info("click")

people = [Thread(target=click) for _ in range(4)]
for t in people:
    t.start()
for t in people:
    t.join()
log.close()
print(file[0])
print(len(file), "lines in the file")
```
```text
02:13 WARN shop: card service is slow
02:13 ERROR shop: card refused
{"level": "INFO", "text": "order 7 placed"}
1003 lines in the file
```

::useq How the program ends without losing a line
main: Program | queue: Queue | writer: Writer
0>>1: put(line 41)
0>>1: put(END)
2>1: take()
1-->2: line 41
2: writes it
2>1: take()
1-->2: END
2-->0: finished
::

The mark `END` is called a **poison pill**. It stands behind all other entries in the queue. When the writer finds it, everything before it is on the disk.

## Change
> warn: What if the queue is full? You can **wait** (nothing is lost, but the program gets slow) or **throw away** (fast, but there are gaps). A good answer: drop DEBUG lines, never drop ERROR.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} Send errors by mail | one more `Target`
{good} Hide card numbers | a target around a target that changes the text first
{good} Building the text is expensive | hand in a function. It is called only if the level is wanted
{tcp} Other levels for `shop.payment` | loggers form a tree by name, and a logger without its own level asks its parent
{warm} The file grows for ever | start a new file every day or at 100 MB (log rotation)
::

## How to say it
> "A logger turns a call into an entry and gives it to its targets. The level is an enum with an order, so filtering is one comparison, and it comes first. Each target has its own level and its own format, which is a strategy. Slow targets are wrapped in a background target: a bounded queue and one writer thread. So callers do not wait and lines are never mixed. At the end a poison pill makes sure that everything is written."

## The official words
| They say | It means |
| **Sink** | Another word for a target |
| **Asynchronous logging** | Writing in the background, while the program goes on |
| **Structured logging** | Lines with named parts, such as JSON, for machines |
| **Thread-safe** | Many threads may log at once, and no line is mixed |
| **Backpressure** | The queue is full, so the callers must wait |
| **Singleton pattern** | Often named here. Real libraries keep one logger for each name |

!! Where, how and which lines: three things that change alone. So three small types.
!! Check the level first. A line that nobody wants must cost almost nothing.
!! Writing in the background needs two decisions: what if the queue is full, and how do we end?

?? Why does the entry keep its parts and not one finished string?
Each target wants another look: text for people, JSON for machines. A finished string could not be taken apart again.
?? Two threads log at the same time. Why are the lines never mixed?
Only one writer thread takes entries out of the queue. A target without a queue writes one line at a time under its lock.
?? What does the poison pill do?
It is a special last entry. The writer stops when it finds it, and all entries before it are already written.
?? Why must the queue have a limit?
If the disk is slower than the program, a queue without a limit grows until the memory is full.
?? How do you add a target that sends mails?
Write a class with `write` that implements `Target` and hand it to the logger. Nothing else changes.
