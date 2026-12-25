title: Design a publish and subscribe system
sum: One sends, many receive, and nobody knows the others. Each receiver gets an inbox of its own, so a slow one cannot stop the rest.
words: pub sub publish subscribe topic broker subscriber publisher message queue kafka event bus offset order decoupling low level design
code: pub pub pub
---
A weather station sends "storm at 18:00". The app, the traffic lights and a web page want to know it. Tomorrow somebody else wants to know it too. The weather station should not have a list of all of them. So a **broker** stands in the middle: senders give it messages for a **topic**, and it passes them on to all who follow this topic.

> ex: Radio with three stations|One station brings news, one traffic, one music. The speaker does not know who listens and does not wait for anybody. You choose the station. If you switch on at nine, you have missed the news of eight. And if your radio is broken, the neighbour still hears everything.

## Ask
::stack Questions and answers
cols: you ask | answer | what it means for the design
{good} Who gets a message? | "Everybody who follows the topic at this moment." | a list of followers per topic
{hot} May a slow receiver slow down the others? | "No." | an inbox and a thread for each
{hot} What if a receiver throws an error? | "The others must not notice." | catch it for this one only
{hot} Is the order important? | "Yes, within one topic." | one lock per topic while handing out
{good} Must the sender wait? | "No." | the sender only fills the inboxes
{tcp} Can I read old messages later? | "Not in the first version." | say how you would add it
{warm} Several computers, saving on disk? | "No, one program." | leave out
::

The answer "whoever follows now gets it, nothing is repeated" has a name: **fire and forget**.

## Draw
::flow Sender and receivers do not know each other
Weather:c@0,0 | Traffic control:c@0,2 | storm:hl@1.4,0 | roads:hl@1.4,2
App:ok@2.8,0 | Web page:ok@2.8,1 | Statistics:ok@2.8,2
Weather > storm: publish
Traffic control > roads: publish
storm > App
storm > Web page
roads > Web page
roads > Statistics
::

Is that not just the [Observer](observer.html) pattern? Nearly. There the subject has the list of observers and calls them itself. Here a broker stands between them, there are topics, and the message waits in an inbox. The sender does not even hold a reference to the receivers.

::uml The classes
Broker:hl@0,0 | - topics: Map of name to Topic | + subscribe(topic, name, handler) | + publish(topic, text) | + close()
Topic:new@1.6,0 | - subscriptions: List | + add(subscription) | + publish(text)
Subscription:ok@1.6,1.6 | + name: String | - inbox: Queue | - worker: Thread | + put(text) | + finish()
interface Handler@0,1.6 | + handle(text)
Broker *--> 0..* Topic
Topic o--> 0..* Subscription
Subscription --> 1 Handler: calls
::

## Draw: one inbox for each
::lanes One shared thread: everybody waits for the slow web page
x: 0, 1, 2, 3, 4
lane Shared thread :: 0-0.5 app:ok; 0.5-3.5 web page is slow:hot; 3.5-4 stat:warm
::

::lanes One inbox and one thread for each receiver
x: 0, 1, 2, 3, 4
lane App :: 0-0.5 done:ok
lane Web page :: 0-3 slow, only for itself:warm
lane Statistics :: 0-0.5 done:ok
::

::useq One message, two inboxes
Weather:actor | t: Topic storm | a: App | w: Web page
0>1: publish("at 18:00")
1>2: put, into the inbox
2-->1: ok
1>3: put, into the inbox
3-->1: ok
1-->0: ok, finished
2>2: take and handle
3>3: take and handle, later
::

## Write
```java
import java.util.*;
import java.util.concurrent.*;
import java.util.function.Consumer;

class Subscription {
    private static final String END = new String("end");    // an object of its own
    final String name;
    private final BlockingQueue<String> inbox = new LinkedBlockingQueue<>();
    private final Consumer<String> handler;
    private final Thread worker = new Thread(this::work);

    Subscription(String name, Consumer<String> handler) {
        this.name = name;
        this.handler = handler;
        worker.start();
    }
    void put(String text) { inbox.add(text); }

    void finish() throws InterruptedException {
        inbox.add(END);
        worker.join();                      // waits until the inbox is empty
    }
    private void work() {
        try {
            for (String m = inbox.take(); m != END; m = inbox.take()) handleOne(m);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
    private void handleOne(String text) {
        try { handler.accept(text); }
        catch (RuntimeException e) { System.err.println(name + ": " + e); }
    }
}

class Topic {
    private final List<Subscription> subscriptions = new ArrayList<>();

    synchronized void add(Subscription s) { subscriptions.add(s); }
    synchronized void publish(String text) {
        for (Subscription s : subscriptions) s.put(text);
    }
}
```
```python
import sys
from collections.abc import Callable
from queue import SimpleQueue
from threading import Lock, Thread

Handler = Callable[[str], None]

class Subscription:
    def __init__(self, name: str, handler: Handler) -> None:
        self.name = name
        self._handler = handler
        self._inbox: SimpleQueue[str | None] = SimpleQueue()
        self._worker = Thread(target=self._work)
        self._worker.start()

    def put(self, text: str) -> None:
        self._inbox.put(text)

    def finish(self) -> None:
        self._inbox.put(None)               # None means: the end
        self._worker.join()                 # waits until the inbox is empty

    def _work(self) -> None:
        while (text := self._inbox.get()) is not None:
            try:
                self._handler(text)
            except Exception as error:
                print(f"{self.name}: {error}", file=sys.stderr)

class Topic:
    def __init__(self) -> None:
        self._subscriptions: list[Subscription] = []
        self._lock = Lock()

    def add(self, s: Subscription) -> None:
        with self._lock:
            self._subscriptions.append(s)

    def publish(self, text: str) -> None:
        with self._lock:
            for s in self._subscriptions:
                s.put(text)
```

`publish` holds the lock of the topic, but only while it drops the message into the inboxes. That is very fast. Because of this lock two messages can never overtake each other: **all inboxes have the same order**. A handler that throws an error is caught in `handleOne`, so its worker goes on with the next message.

```java
class Broker {
    private final Map<String, Topic> topics = new ConcurrentHashMap<>();
    private final Queue<Subscription> all = new ConcurrentLinkedQueue<>();

    void subscribe(String topic, String name, Consumer<String> handler) {
        Subscription s = new Subscription(name, handler);
        all.add(s);
        topic(topic).add(s);
    }
    void publish(String topic, String text) { topic(topic).publish(text); }

    void close() throws InterruptedException {
        for (Subscription s : all) s.finish();
    }
    private Topic topic(String name) {
        return topics.computeIfAbsent(name, n -> new Topic());
    }
}
```
```python
class Broker:
    def __init__(self) -> None:
        self._topics: dict[str, Topic] = {}
        self._all: list[Subscription] = []
        self._lock = Lock()

    def subscribe(self, topic: str, name: str, handler: Handler) -> None:
        s = Subscription(name, handler)
        self._all.append(s)
        self._topic(topic).add(s)

    def publish(self, topic: str, text: str) -> None:
        self._topic(topic).publish(text)

    def close(self) -> None:
        for s in self._all:
            s.finish()

    def _topic(self, name: str) -> Topic:
        with self._lock:
            return self._topics.setdefault(name, Topic())
```

The demo has a broken receiver, and one that comes late. Then four senders write 1,000 messages at the same time, and we compare what two receivers got:

```java
Broker broker = new Broker();
List<String> app = new ArrayList<>(), late = new ArrayList<>();
broker.subscribe("storm", "app", app::add);
broker.subscribe("storm", "broken", text -> {
    if (text.isEmpty()) throw new RuntimeException("empty");
});
broker.publish("storm", "at 18:00");
broker.subscribe("storm", "late", late::add);
broker.publish("storm", "");
broker.publish("storm", "it is over");
broker.publish("news", "nobody listens here");
broker.close();
System.out.println("app got " + app.size() + ", late got " + late.size());

Broker busy = new Broker();
List<String> one = new ArrayList<>(), two = new ArrayList<>();
busy.subscribe("t", "one", one::add);
busy.subscribe("t", "two", two::add);
Thread[] senders = new Thread[4];
for (int s = 0; s < 4; s++) {
    String name = "sender " + s;
    senders[s] = new Thread(() -> {
        for (int i = 0; i < 250; i++) busy.publish("t", name + " " + i);
    });
    senders[s].start();
}
for (Thread s : senders) s.join();
busy.close();
System.out.println(one.size() + " and " + two.size() + " messages");
System.out.println("same order: " + (one.equals(two) ? "yes" : "no"));
```
```python
def fragile(text: str) -> None:
    if not text:
        raise ValueError("empty")

broker = Broker()
app: list[str] = []
late: list[str] = []
broker.subscribe("storm", "app", app.append)
broker.subscribe("storm", "broken", fragile)
broker.publish("storm", "at 18:00")
broker.subscribe("storm", "late", late.append)
broker.publish("storm", "")
broker.publish("storm", "it is over")
broker.publish("news", "nobody listens here")
broker.close()
print(f"app got {len(app)}, late got {len(late)}")

busy = Broker()
one: list[str] = []
two: list[str] = []
busy.subscribe("t", "one", one.append)
busy.subscribe("t", "two", two.append)

def send_all(name: str) -> None:
    for i in range(250):
        busy.publish("t", f"{name} {i}")

senders = [Thread(target=send_all, args=(f"sender {s}",)) for s in range(4)]
for s in senders:
    s.start()
for s in senders:
    s.join()
busy.close()
print(f"{len(one)} and {len(two)} messages")
print("same order:", "yes" if one == two else "no")
```
```text
app got 3, late got 2
1000 and 1000 messages
same order: yes
```

## Change: read old messages again
The favourite next wish: "a new receiver wants the messages of yesterday". With inboxes they are gone. The other design keeps **one list per topic**, like a book, and every receiver has a **bookmark**. The official word for the bookmark is **offset**. The well known system Kafka works like this.

::cells One book, three bookmarks
row topic storm: m0, m1, m2, m3, m4, m5, :gap
ptr 1: Web page
ptr 4: Statistics
ptr 6: App
note: Nothing is copied. Reading again means moving the bookmark back.
::

::stack Inboxes or bookmarks?
cols: | an inbox for each | one list and bookmarks
{tcp} memory | a message waits in every inbox | each message once, but it stays
{good} read again, come late | not possible | move the bookmark
{hot} who throws away old messages? | nobody has to, taken means gone | a rule is needed, for example after 7 days
::

::stack What else the interviewer may ask
cols: new wish | what changes
{hot} A receiver is slow for hours | its inbox needs a limit. Then: drop old ones, or make the sender wait, or remove the receiver. The word is **backpressure**
{good} "Only storms above level 8" | a filter in `Subscription`, before the inbox
{good} Stop following | `remove(subscription)` under the lock of the topic
{tcp} Nothing may get lost | the receiver confirms each message, until then it is kept and sent again
::

## How to say it
> "Senders publish to a topic and do not know who receives. A topic holds subscriptions, and each subscription has its own inbox and its own thread. So a slow or broken receiver only hurts itself. While a message is put into the inboxes, the topic is locked, so everybody sees the same order. For reading old messages I would keep one log per topic and an offset for each receiver."

## The official words
| They say | It means |
| **Publisher, subscriber** | The one who sends, and the one who receives |
| **Event bus** | Another name for the broker inside one program |
| **Decoupling** | Sender and receiver do not know each other |
| **Fan-out** | One message goes to many receivers |
| **At least once** | Each message arrives, sometimes twice, because it is sent again until confirmed |

!! A topic in the middle: senders and receivers do not know each other.
!! One inbox and one thread per receiver, so slow ones stay alone with their problem.
!! Inboxes for "now", a list with bookmarks (offsets) for "read again".

?? What is the difference between Observer and publish/subscribe?
In Observer the subject knows its observers and calls them directly. Here a broker with topics is in between, and messages wait in queues, so sender and receiver know nothing of each other.
?? Why does each subscription have its own thread?
With one shared thread a slow receiver makes all others wait. With its own inbox and thread only its own messages are late.
?? How do you make sure that all receivers see the same order?
The topic is locked while a message goes into all inboxes. The next message comes only after that, and each inbox is a queue.
?? A receiver throws an error. What happens to the others?
Nothing. The error is caught around this one call, is written down, and its worker takes the next message.
?? What is an offset?
The place in the list of a topic up to which a receiver has read, like a bookmark. Moving it back means reading again.
