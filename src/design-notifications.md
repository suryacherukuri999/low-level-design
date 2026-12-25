title: Design a notification system
sum: Email, SMS and push messages that never make anybody wait, that try again when something fails, and that do not arrive twice.
words: notification system email sms push channel strategy factory retry backoff queue thread pool worker asynchronous dead letter idempotent duplicate preferences low level design
code: notif notif
---
"Your parcel is on its way." "Your code is 4711." Almost every program must send such messages. The program that wants to send one should only say **what** and **to whom**. How it is sent, and what happens when the mail server is down, is the work of the notification system.

> ex: The wake-up call in a hotel|In the evening you say at the desk: "Please wake me at seven." Then you go to bed. You do not stand at the desk until morning. At seven somebody calls you. If you do not pick up, they call again after some minutes, then after some more. After the third time they stop calling and send a person to your door.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{hot} Which ways of sending are there? | "Email, SMS, push to the phone. More will come." | an interface `Channel`
{hot} Does the caller wait until it is sent? | "No." | a queue and workers in the background
{hot} What if sending fails? | "Try three times, with pauses." | a retry rule
{good} And after the third time? | "We want to see those messages." | a list of failed ones
{tcp} May a person switch off a way? | "Yes, at any time." | ask just before sending
{hot} May a message arrive twice? | "Please not." | every message has an id
{warm} Templates, statistics, timetables? | "Not now." | leave out
::

## Name
::cells What we need
row data: Notice:ok, Way:new
row does one thing: Channel:new, EmailChannel, SmsChannel, PushChannel
row brings all together: Notifier:hot
row ready in the library: queue:dim, pool of workers:dim
note: A Notice says to whom, on which way, and what. It never changes, so it is a record.
::

## Draw
::flow The way of one message
Shop:c@0,0 | Notifier:hl@0,1 | Queue:q@1.2,1
Worker 1:w@2.5,0.5 | Worker 2:w@2.5,1.5
Channel:x@3.8,1
Shop > Notifier: send
Notifier > Queue: put in
Queue > Worker 1
Queue > Worker 2
Worker 1 > Channel
Worker 2 > Channel
::

The shop is free again after "put in". That takes some millionths of a second. The mail server may need half a second, but only a worker waits for it. The official word for this is **asynchronous**: you hand the work over and go on.

::lanes What the customer feels
x: 0, 1, 2, 3, 4
lane Without a queue :: 0-1 save order:ok; 1-3 mail server:hot; 3-4 answer
lane With a queue :: 0-1 save order:ok; 1-2 answer:ok
lane Worker :: 1-3 mail server
::

::uml The classes
Notifier:hl@0,0 | - channels: Map of Way to Channel | - workers: Pool | - seen: Set of ids | - failed: Queue | + send(notice): boolean | + switchOff(who, way) | + close()
record Notice:ok@1.7,0 | + id: String | + to: String | + way: Way | + text: String
interface Channel:new@0,1.8 | + send(notice)
EmailChannel@0,3.1
SmsChannel@1,3.1
PushChannel@2,3.1
Notifier ..> Notice
Notifier --> 1..* Channel: one for each way
EmailChannel ..|> Channel
SmsChannel ..|> Channel
PushChannel ..|> Channel
::

A map from way to channel replaces a long `switch`. This is the [Strategy](strategy.html) idea: same question "send this", different ways to do it. A new way is one class and one entry in the map.

## Draw: trying again
Do not try again at once. If the mail server is overloaded, 10,000 workers that knock every millisecond keep it down. So wait, and wait **longer each time**: 1 second, 2 seconds, 4 seconds. The official name is **exponential backoff**.

::lanes Three attempts of one message
x: 0 s, 1 s, 2 s, 3 s, 4 s, 5 s
lane Worker :: 0-0.5 try 1:hot; 1.5-2 try 2:hot; 4-4.5 try 3:ok
lane Pause :: 0.5-1.5 1 s; 2-4 2 s
::

::state The life of a notice
s:start@0,0 | WAITING@1,0 | SENDING:hl@2.4,0 | SENT:ok@4,0 | FAILED:bad@4,1.3
s > WAITING
WAITING > SENDING: worker takes it
SENDING > SENT: worked
SENDING > WAITING: failed, try 1 or 2
SENDING > FAILED: failed, try 3
::

The failed ones are kept in a list, so that a person or a program can look at them later. The official name is **dead letter queue**.

## Write
```java
import java.io.IOException;
import java.util.*;
import java.util.concurrent.*;
import java.util.function.LongConsumer;

enum Way { EMAIL, SMS, PUSH }
record Notice(String id, String to, Way way, String text) { }

interface Channel { void send(Notice n) throws IOException; }

class Notifier implements AutoCloseable {
    private static final int TRIES = 3;
    private final Map<Way, Channel> channels;
    private final ExecutorService workers;
    private final LongConsumer pause;                       // milliseconds
    private final Set<String> seen = ConcurrentHashMap.newKeySet();
    private final Set<String> off = ConcurrentHashMap.newKeySet();
    private final Queue<Notice> failed = new ConcurrentLinkedQueue<>();

    Notifier(Map<Way, Channel> channels, int workers, LongConsumer pause) {
        this.channels = Map.copyOf(channels);
        this.workers = Executors.newFixedThreadPool(workers);
        this.pause = pause;
    }
    // comes back at once; false: this id was handed in before
    boolean send(Notice n) {
        if (!channels.containsKey(n.way()))
            throw new IllegalArgumentException("no " + n.way());
        if (!seen.add(n.id())) return false;
        workers.execute(() -> deliver(n));
        return true;
    }
    void switchOff(String who, Way way) { off.add(who + " " + way); }
    List<Notice> failed() { return List.copyOf(failed); }

    private void deliver(Notice n) {
        for (int attempt = 1; attempt <= TRIES; attempt++) {
            if (off.contains(n.to() + " " + n.way())) return;
            try {
                channels.get(n.way()).send(n);
                return;
            } catch (IOException e) {
                if (attempt < TRIES) pause.accept(1000L << (attempt - 1));   // 1 s, 2 s
            }
        }
        failed.add(n);
    }
    public void close() { workers.close(); }                // waits for the last one
}
```
```python
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from enum import Enum, auto
from threading import Lock
from typing import Protocol

class Way(Enum):
    EMAIL = auto()
    SMS = auto()
    PUSH = auto()

@dataclass(frozen=True)
class Notice:
    id: str
    to: str
    way: Way
    text: str

class Channel(Protocol):
    def send(self, n: Notice) -> None: ...      # OSError if it fails

class Notifier:
    TRIES = 3

    def __init__(self, channels: dict[Way, Channel], workers: int,
                 pause: Callable[[int], None]) -> None:
        self._channels = dict(channels)
        self._workers = ThreadPoolExecutor(workers)
        self._pause = pause                     # milliseconds
        self._seen: set[str] = set()
        self._off: set[tuple[str, Way]] = set()
        self.failed: list[Notice] = []
        self._lock = Lock()

    def send(self, n: Notice) -> bool:
        """comes back at once; False: this id was handed in before"""
        if n.way not in self._channels:
            raise ValueError(f"no {n.way.name}")
        with self._lock:
            if n.id in self._seen:
                return False
            self._seen.add(n.id)
        self._workers.submit(self._deliver, n)
        return True

    def switch_off(self, who: str, way: Way) -> None:
        self._off.add((who, way))

    def _deliver(self, n: Notice) -> None:
        for attempt in range(1, self.TRIES + 1):
            if (n.to, n.way) in self._off:
                return
            try:
                self._channels[n.way].send(n)
                return
            except OSError:
                if attempt < self.TRIES:
                    self._pause(1000 << (attempt - 1))      # 1 s, 2 s
        self.failed.append(n)

    def close(self) -> None:
        self._workers.shutdown(wait=True)       # waits for the last one
```

Three details to point out. `send` checks the id and puts the work into the pool, nothing more. The pause is **handed in**, so a test does not really wait. And "switched off" is asked just before sending, because Ben may press the button while a message still waits in the queue.

In the demo the SMS line fails two times and then works, and the push line is broken for good. First one worker, so that you can follow it:

```java
int[] smsCalls = { 0 };
Channel email = n -> System.out.println("  email to " + n.to() + ": " + n.text());
Channel sms = n -> {
    if (++smsCalls[0] < 3) throw new IOException("line is busy");
    System.out.println("  sms to " + n.to() + ": " + n.text());
};
Channel push = n -> { throw new IOException("no connection"); };
var channels = Map.of(Way.EMAIL, email, Way.SMS, sms, Way.PUSH, push);

Notifier one = new Notifier(channels, 1, ms -> System.out.println("  wait " + ms + " ms"));
one.switchOff("Dev", Way.EMAIL);
one.send(new Notice("a1", "Anna", Way.EMAIL, "Your parcel is on its way"));
one.send(new Notice("a2", "Ben", Way.SMS, "Your code is 4711"));
one.send(new Notice("a3", "Dev", Way.EMAIL, "News of the week"));
one.send(new Notice("a4", "Cara", Way.PUSH, "Hello"));
boolean again = one.send(new Notice("a1", "Anna", Way.EMAIL, "Your parcel is on its way"));
one.close();
System.out.println("a1 again: " + (again ? "taken" : "ignored"));
System.out.println("failed: " + one.failed().get(0).id());

Set<String> arrived = ConcurrentHashMap.newKeySet();
Channel fast = n -> arrived.add(n.id());
try (Notifier four = new Notifier(Map.of(Way.EMAIL, fast), 4, ms -> { })) {
    for (int i = 0; i < 1000; i++) four.send(new Notice("n" + i, "x", Way.EMAIL, "hi"));
}
System.out.println(arrived.size() + " arrived");
```
```python
class Email:
    def send(self, n: Notice) -> None:
        print(f"  email to {n.to}: {n.text}")

class Sms:
    calls = 0

    def send(self, n: Notice) -> None:
        self.calls += 1
        if self.calls < 3:
            raise OSError("line is busy")
        print(f"  sms to {n.to}: {n.text}")

class Push:
    def send(self, n: Notice) -> None:
        raise OSError("no connection")

channels: dict[Way, Channel] = {Way.EMAIL: Email(), Way.SMS: Sms(), Way.PUSH: Push()}
one = Notifier(channels, 1, lambda ms: print(f"  wait {ms} ms"))
one.switch_off("Dev", Way.EMAIL)
one.send(Notice("a1", "Anna", Way.EMAIL, "Your parcel is on its way"))
one.send(Notice("a2", "Ben", Way.SMS, "Your code is 4711"))
one.send(Notice("a3", "Dev", Way.EMAIL, "News of the week"))
one.send(Notice("a4", "Cara", Way.PUSH, "Hello"))
again = one.send(Notice("a1", "Anna", Way.EMAIL, "Your parcel is on its way"))
one.close()
print("a1 again:", "taken" if again else "ignored")
print("failed:", one.failed[0].id)

class Fast:
    def __init__(self) -> None:
        self.arrived: set[str] = set()

    def send(self, n: Notice) -> None:
        self.arrived.add(n.id)

fast = Fast()
four = Notifier({Way.EMAIL: fast}, 4, lambda ms: None)
for i in range(1000):
    four.send(Notice(f"n{i}", "x", Way.EMAIL, "hi"))
four.close()
print(len(fast.arrived), "arrived")
```
```text
  email to Anna: Your parcel is on its way
  wait 1000 ms
  wait 2000 ms
  sms to Ben: Your code is 4711
  wait 1000 ms
  wait 2000 ms
a1 again: ignored
failed: a4
1000 arrived
```

## Change
> warn: "Never twice" has a limit. The mail server sends the mail, but its answer "ok" gets lost. Our worker thinks it failed and tries again. So pass the id on to the server as well, then **it** can throw away the second one. Something that can be repeated without harm is called **idempotent**.

::stack What else the interviewer may ask
cols: new wish | what changes
{good} A new way, for example chat | one class, one entry in the map
{good} Codes before news | two queues, or a queue ordered by importance
{tcp} Workers sleep during the pause | put the notice back with a time, "not before 14:03", and take the next one
{tcp} SMS fails, then send an email | a list of ways per notice, see [Chain of responsibility](chain-of-responsibility.html)
{warm} The program stops, the queue is lost | write notices to a database first, delete them when they are sent
{hot} One provider allows 100 a second | a [rate limiter](design-rate-limiter.html) in front of the channel
::

## How to say it
> "The caller hands in a notice and is free at once. The notice goes into a queue, and a pool of workers sends it. Each way of sending is a channel behind one interface, and a map finds the right one. If sending fails, the worker tries again up to three times with growing pauses, then the notice goes to a list of failed ones. Every notice has an id, so the same one is not sent twice."

## The official words
| They say | It means |
| **Retry policy** | How often and after which pause you try again |
| **Deduplication** | Throwing away a message that is already known by its id |
| **Preferences** | What each person has switched on or off |
| **Factory method** | One place that makes the right channel. Here a map is enough |
| **Fire and forget** | The caller hands it in and does not wait for the result |

!! The caller never waits: queue in the middle, workers behind it.
!! Try again with growing pauses (backoff), then keep the failed ones (dead letters).
!! An id per notice stops duplicates, also at the next server.

?? Why does send() return before the mail is sent?
The mail server can be slow or down. The caller, for example an order page, must not wait for it. A worker does the slow part in the background.
?? Why do the pauses grow?
If many workers knock on a sick server again and again, it cannot recover. Growing pauses (exponential backoff) take the pressure away.
?? What is a dead letter queue?
The place for messages that failed after the last try. Nothing is lost silently, somebody can look at them and send them again.
?? How is a new way of sending added?
One new class that implements `Channel` and one new entry in the map. `Notifier` does not change.
?? Why do you ask "switched off?" only just before sending?
Between handing in and sending some time can pass. The person may have switched the way off in the meantime.
