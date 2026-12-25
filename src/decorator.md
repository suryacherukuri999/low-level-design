title: Decorator: add something by wrapping it
sum: How to add log, retry or a discount to an object while the program runs, without one new class for each mixture.
words: decorator pattern wrapper add behaviour runtime stack layers input stream python decorator combination subclass explosion logging retry middleware
code: good good streams
---
You want to add something to an object: a log, a second try, a discount. Not always, only sometimes, and in different mixtures. A **decorator** is a wrapper that has the **same methods** as the thing inside. It does its little extra and passes the call on. Because the wrapper looks the same from outside, you can wrap it again.

> ex: Clothes for the weather|You are you. It is cold: put on a sweater. It rains: put a raincoat on top. You are still the same person and can do everything you could do before. And nobody had to breed a new human being "with sweater and raincoat".

## The problem: too many mixtures
A program sends messages. Some should be written into a log, some should be tried again when the network fails, some should be made shorter first. With inheritance you need a class for every mixture:

::uml Three extras, eight classes
Sender@1.5,0
LogSender@0,1 | RetrySender@1,1 | ShortSender@2,1
LogRetrySender:bad@0,2 | LogShortSender:bad@1,2 | RetryShortSender:bad@2,2
LogRetryShortSender:bad@1,3
LogSender --|> Sender
RetrySender --|> Sender
ShortSender --|> Sender
LogRetrySender --|> LogSender
LogShortSender --|> LogSender
RetryShortSender --|> RetrySender
LogRetryShortSender --|> LogShortSender
::

::bars How many classes for all mixtures?
2 extras, inheritance | 4 | 4
3 extras, inheritance | 8 | 8 | warm
4 extras, inheritance | 16 | 16 | hot
4 extras, decorators | 5 | 5 | good
::

Every new extra **doubles** the number of classes. With decorators, every new extra is **one** class.

## The idea
::uml A decorator is a sender and has a sender
interface Sender@1,0 | + send(text): boolean
NetSender@0,1 | + send(text): boolean
WithLog:new@1,1 | - inner: Sender | + send(text): boolean
WithRetry:new@2,1 | - inner: Sender | - times: int | + send(text): boolean
NetSender ..|> Sender
WithLog ..|> Sender
WithRetry ..|> Sender
WithLog o--> Sender: inner
WithRetry o--> Sender: inner
::

Two relations at the same time: it **is** a sender (so nobody notices the wrapper) and it **has** a sender (so it can pass the call on).

```java
import java.util.*;

interface Sender { boolean send(String text); }

class NetSender implements Sender {                       // the real one
    private int failures;                                 // the network is bad today
    NetSender(int failures) { this.failures = failures; }
    @Override public boolean send(String text) {
        if (failures-- > 0) return false;
        System.out.println("  >> " + text);
        return true;
    }
}

class WithLog implements Sender {
    private final Sender inner;
    WithLog(Sender inner) { this.inner = inner; }
    @Override public boolean send(String text) {
        boolean ok = inner.send(text);
        System.out.println("log: " + text + " -> " + (ok ? "sent" : "failed"));
        return ok;
    }
}

class WithRetry implements Sender {
    private final Sender inner;
    private final int times;
    WithRetry(Sender inner, int times) { this.inner = inner; this.times = times; }
    @Override public boolean send(String text) {
        for (int i = 0; i < times; i++) if (inner.send(text)) return true;
        return false;
    }
}

class WithLimit implements Sender {
    private final Sender inner;
    private final int max;
    WithLimit(Sender inner, int max) { this.inner = inner; this.max = max; }
    @Override public boolean send(String text) {
        return inner.send(text.length() <= max ? text : text.substring(0, max) + "...");
    }
}
```
```python
from abc import ABC, abstractmethod

class Sender(ABC):
    @abstractmethod
    def send(self, text: str) -> bool: ...

class NetSender(Sender):  # the real one
    def __init__(self, failures: int) -> None:
        self._failures = failures  # the network is bad today

    def send(self, text: str) -> bool:
        if self._failures > 0:
            self._failures -= 1
            return False
        print(f"  >> {text}")
        return True

class WithLog(Sender):
    def __init__(self, inner: Sender) -> None:
        self._inner = inner

    def send(self, text: str) -> bool:
        ok = self._inner.send(text)
        print(f"log: {text} -> {'sent' if ok else 'failed'}")
        return ok

class WithRetry(Sender):
    def __init__(self, inner: Sender, times: int) -> None:
        self._inner = inner
        self._times = times

    def send(self, text: str) -> bool:
        for _ in range(self._times):
            if self._inner.send(text):
                return True
        return False

class WithLimit(Sender):
    def __init__(self, inner: Sender, longest: int) -> None:
        self._inner = inner
        self._max = longest

    def send(self, text: str) -> bool:
        short = text if len(text) <= self._max else text[:self._max] + "..."
        return self._inner.send(short)
```

Now you put the layers together while the program runs, in the mixture you like:

::uml Three objects in a row: this is the variable a in the code below
object a: WithLog:new@0,0 | inner
object r: WithRetry:new@1.4,0 | inner | times = 3
object net: NetSender@2.8,0 | failures = 2
a: WithLog --> r: WithRetry
r: WithRetry --> net: NetSender
::

```java
Sender a = new WithLog(new WithRetry(new NetSender(2), 3));
a.send("Hello Anna");
System.out.println("---");
Sender b = new WithRetry(new WithLog(new NetSender(2)), 3);
b.send("Hello Ben");
System.out.println("---");
new WithLimit(new WithLog(new NetSender(0)), 9).send("Good morning, Cara!");
```
```python
a: Sender = WithLog(WithRetry(NetSender(2), 3))
a.send("Hello Anna")
print("---")
b: Sender = WithRetry(WithLog(NetSender(2)), 3)
b.send("Hello Ben")
print("---")
WithLimit(WithLog(NetSender(0)), 9).send("Good morning, Cara!")
```
```text
  >> Hello Anna
log: Hello Anna -> sent
---
log: Hello Ben -> failed
log: Hello Ben -> failed
  >> Hello Ben
log: Hello Ben -> sent
---
  >> Good morn...
log: Good morn... -> sent
```

## The order is part of the design
Look at the first two results. The same two extras, another order, another result.

::wrap Which layer is outside?
Log outside | log:app, retry:tcp, network:good
Retry outside | retry:tcp, log:app, network:good
::

- **Log outside:** one line for the whole message, "sent". You do not see that two tries failed.
- **Retry outside:** one line for each try. You see everything.

Neither is wrong. But you must decide it.

::useq The call goes in through all layers and comes out again
App:actor | log: WithLog | r: WithRetry | net: NetSender
0>1: send("Hello")
1>2: send("Hello")
2>3: send, try 1
3-->2: false
2>3: send, try 2
3-->2: true
2-->1: true
1>1: write the log
1-->0: true
::

## You have used it already
In Java, reading files is built from decorators. Each layer is a reader and has a reader:

```java
import java.io.*;

BufferedReader r = new BufferedReader(new StringReader("first line\nsecond line"));
System.out.println(r.readLine());

StringWriter out = new StringWriter();
PrintWriter p = new PrintWriter(new BufferedWriter(out));     // two layers around it
p.print("one");
System.out.println("before flush: [" + out + "]");
p.flush();
System.out.println("after flush: [" + out + "]");
```
```python
import io

r = io.BufferedReader(io.BytesIO(b"first line\nsecond line"))  # type: ignore[arg-type]
print(r.readline().decode().strip())

raw = io.BytesIO()
p = io.BufferedWriter(raw)  # type: ignore[arg-type]  # a layer that collects first
p.write(b"one")
print(f"before flush: [{raw.getvalue().decode()}]")
p.flush()
print(f"after flush: [{raw.getvalue().decode()}]")
```
```text
first line
before flush: []
after flush: [one]
```

The buffer layer collects small pieces and passes them on together. That is its little extra.

> note: Python has another "decorator"|The sign `@something` above a function in Python is also called a decorator. It wraps **functions**: the same idea in a shorter form. The pattern in this lesson wraps **objects**. If an interviewer asks about Python, mention both.

## When to use it and when not
::stack Decorator or something else?
cols: Situation | Good tool | Why
{good} Optional extras in any mixture | Decorator | One class for each extra
{eth} One of several ways to do it | [Strategy](strategy.html) | You swap the inside, you do not wrap it
{warm} Only the way to it is controlled | [Proxy](proxy.html) | Same drawing, another reason
{plain} One extra that is always there | Just write it into the class | A wrapper would be a detour
::

The price: many small objects, and when you search for a mistake you walk through all layers. Five layers are hard to follow.

> tip: In design questions|A pizza or coffee with toppings is the classic example: `new Milk(new Sugar(new Coffee()))`, each layer adds its price. Another good place: a logger with time stamp and colour. Say: "I wrap instead of making a class for each mixture."

## The official words
| They say | It means |
| **Component, concrete decorator** | The common interface, and a wrapper such as `WithLog` |
| **Subclass explosion** | One class for every mixture: 4 extras make 16 |
| **At runtime** | While the program runs, not when it is written |
| **Middleware** | The same idea in web servers: layers around your code |

!! A decorator has the same interface as the thing inside, adds something and passes the call on.
!! Every extra is one class. Mixtures are made while the program runs.
!! The order of the layers changes the result, so I decide it on purpose.

?? Which two relations does a decorator have to the interface?
It implements the interface, and it holds another object of that interface.
?? Four optional extras: how many classes with inheritance for all mixtures, and how many decorators?
16 classes with inheritance. With decorators 4, plus the real object.
?? What is the difference between log outside and retry outside?
Log outside writes one line for the whole message. Retry outside gives one line for each try.
?? What is the difference between a decorator and a strategy?
A decorator wraps an object and adds something. A strategy replaces the way something is done inside.
?? When is a decorator a bad idea?
When the extra is always there, or when so many layers pile up that nobody can follow them.
