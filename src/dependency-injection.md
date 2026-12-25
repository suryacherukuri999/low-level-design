title: Dependency injection: bring me my tools
sum: A class should not make its helpers itself. It gets them through the constructor. A big name for a small and very useful habit.
words: dependency injection di constructor setter container ioc inversion of control spring wire composition root fake mock test clock
code: bad good good
---
Almost every class needs helpers: something that sends mails, something that knows the time, something that stores. The question is: **who makes the helpers?** With *dependency injection* the class does not make them. It gets them **from outside**, mostly through the constructor.

> ex: The surgeon|A surgeon does not walk through the hospital to look for a knife. The tools are handed to them. So they work the same way in every room, and in a training they get a plastic knife without any change in how they work.

(A *dependency* is a thing that a class needs. To *inject* means: to put in from outside.)

## The problem: the class makes everything itself
A small app reminds people of their medicine.

```java
import java.time.LocalTime;

class SmsSender {
    void send(String text) { System.out.println("SMS (costs 7 cents): " + text); }
}

class Reminder {
    private final SmsSender sender = new SmsSender();     // made inside

    boolean remind(String medicine, LocalTime when) {
        if (LocalTime.now().isBefore(when)) return false; // asks the real clock
        sender.send("Please take " + medicine);
        return true;
    }
}

new Reminder().remind("the blue tablet", LocalTime.MIDNIGHT);
```
```python
from datetime import datetime, time

class SmsSender:
    def send(self, text: str) -> None:
        print(f"SMS (costs 7 cents): {text}")

class Reminder:
    def __init__(self) -> None:
        self._sender = SmsSender()  # made inside

    def remind(self, medicine: str, when: time) -> bool:
        if datetime.now().time() < when:
            return False  # asks the real clock
        self._sender.send(f"Please take {medicine}")
        return True

Reminder().remind("the blue tablet", time.min)
```
```text
SMS (costs 7 cents): Please take the blue tablet
```

How do you test "no message before 8 o'clock"? You would have to run the test before 8 o'clock. And each test sends a real SMS. The class is glued to two things of the real world: the clock and the phone network.

::flow The class holds on to the real world
Test:c@0,0.5 | Reminder:hl@1.3,0.5 | SmsSender:bad@2.7,0 | the real clock:bad@2.7,1 | 7 cents per SMS:x@4.1,0
Test > Reminder
Reminder => SmsSender: new
Reminder => the real clock: now()
SmsSender > 7 cents per SMS
::

## The solution: hand them in
::uml Interfaces inside, real tools from outside
Reminder:hl@1.2,0 | - sender: Sender | - clock: Clock | + Reminder(sender, clock) | + remind(medicine, when)
interface Sender@0.4,1 | + send(text)
interface Clock@2,1 | + now(): LocalTime
SmsSender@0,2
ListSender:ok@0.9,2 | + texts: List
SystemClock@1.7,2
FixedClock:ok@2.6,2 | - time
Reminder --> Sender
Reminder --> Clock
SmsSender ..|> Sender
ListSender ..|> Sender
SystemClock ..|> Clock
FixedClock ..|> Clock
::

```java
import java.time.LocalTime;
import java.util.*;

interface Sender { void send(String text); }
interface Clock { LocalTime now(); }

class Reminder {
    private final Sender sender;
    private final Clock clock;

    Reminder(Sender sender, Clock clock) {                // both come from outside
        this.sender = sender;
        this.clock = clock;
    }
    boolean remind(String medicine, LocalTime when) {
        if (clock.now().isBefore(when)) return false;
        sender.send("Please take " + medicine);
        return true;
    }
}
```
```python
from datetime import time
from typing import Protocol

class Sender(Protocol):
    def send(self, text: str) -> None: ...

class Clock(Protocol):
    def now(self) -> time: ...

class Reminder:
    def __init__(self, sender: Sender, clock: Clock) -> None:  # both come from outside
        self._sender = sender
        self._clock = clock

    def remind(self, medicine: str, when: time) -> bool:
        if self._clock.now() < when:
            return False
        self._sender.send(f"Please take {medicine}")
        return True
```

The class has become **shorter**, and its first line now says honestly what it needs. A test hands in a clock that always shows 7:59, and a sender that only writes into a list:

```java
class ListSender implements Sender {
    final List<String> texts = new ArrayList<>();
    @Override public void send(String text) { texts.add(text); }
}

ListSender sent = new ListSender();
Reminder early = new Reminder(sent, () -> LocalTime.of(7, 59));   // the clock stands still
Reminder onTime = new Reminder(sent, () -> LocalTime.of(8, 0));

System.out.println("7:59 reminds: " + early.remind("the blue tablet", LocalTime.of(8, 0)));
System.out.println("8:00 reminds: " + onTime.remind("the blue tablet", LocalTime.of(8, 0)));
System.out.println("sent: " + sent.texts);
```
```python
class ListSender:
    def __init__(self) -> None:
        self.texts: list[str] = []
    def send(self, text: str) -> None:
        self.texts.append(text)

class FixedClock:  # a clock that stands still
    def __init__(self, fixed: time) -> None:
        self._time = fixed
    def now(self) -> time:
        return self._time

sent = ListSender()
early = Reminder(sent, FixedClock(time(7, 59)))
on_time = Reminder(sent, FixedClock(time(8, 0)))

print(f"7:59 reminds: {str(early.remind('the blue tablet', time(8, 0))).lower()}")
print(f"8:00 reminds: {str(on_time.remind('the blue tablet', time(8, 0))).lower()}")
print(f"sent: [{', '.join(sent.texts)}]")
```
```text
7:59 reminds: false
8:00 reminds: true
sent: [Please take the blue tablet]
```

::stack The same class in three worlds
cols: world | the sender is | the clock is
{good} Test | a list that the test reads | fixed at 7:59
{tcp} Your demo in the interview | a print line | one that you can turn forward
{plain} Real life | the SMS provider | the clock of the computer
::

Such a stand-in for tests is called a *fake*. It costs nothing, it is fast, and it can show any time of the day.

## Who makes the helpers then?
One place at the very start of the program: `main`. There all objects are made and plugged together. Everywhere else, objects only **use** what they got.

::useq main builds, the others only use
main: main | s: SmsSender | c: SystemClock | r: Reminder
new 0>1: create
new 0>2: create
new 0>3: create with s and c
0>3: remind("tablet", 8:00)
3>2: now()
2-->3: 8:00
3>1: send(...)
1-->3: ok
3-->0: true
::

## Three ways to hand something in
::stack Three doors
cols: way | when | example
{good} Constructor | nearly always: the object is complete from the first second | `new Reminder(sender, clock)`
{tcp} Method parameter | needed only for this one call | `remind(medicine, clock)`
{warm} Setter | optional things. Danger: somebody forgets to call it | `setLogger(log)`
::

## What frameworks add
In a program with 300 classes, plugging everything together by hand is long work. A *container* does it: it reads what each constructor needs, makes the helpers and hands them in. Spring does this for Java, FastAPI has a small version of it (`Depends`) for Python.

::flow A container reads the constructors
Container:hl@0,0.8 | 1. make Sender:s@1.6,0 | 2. make Clock:s@1.6,0.8 | 3. make Reminder with both:ok@1.6,1.6
Container > 1. make Sender
Container > 2. make Clock
Container > 3. make Reminder with both
::

You do **not** need a container for dependency injection, and in an interview you should not talk long about one. Constructor and `main` are enough.

> note: Three names that sound alike|*Dependency inversion* is the **principle**: depend on interfaces, not on details ([DIP](dip.html)). *Dependency injection* is the **technique**: hand the helper in. A *container* is a **tool** that does it for you.

## Not everything must be injected
A list, a string, a date: make them inside. Hand in what touches the **outside world** (network, database, clock, chance) and what you want to **exchange** (a price rule, a [strategy](strategy.html)). If a constructor needs eight helpers, the class does too much: see [one reason to change](srp.html).

::cells Inject it, or make it inside?
row hand in: clock:ok, dice:ok, database:ok, mail:ok, price rule:ok
row make inside: list, map, text, date
::

> tip: The clock trick|In every design with time (parking fees, expiry, rate limiter), hand in a clock. Interviewers love it, because then you can show in your demo what happens after two hours, without waiting.

## The official words
| They say | It means |
| **DI** | Short for dependency injection |
| **IoC (inversion of control)** | The wider idea: others give you what you need, or call you |
| **Composition root** | The one place where all objects are connected: `main` |
| **Wiring** | Plugging the objects together |
| **Mock** | A stand-in that also checks how it was called |
| **Tight coupling** | The class makes its own `SmsSender` and is glued to it |

!! A class gets its helpers from outside, mostly through the constructor.
!! The helpers are interfaces, so tests can hand in fakes.
!! One place at the start of the program builds and connects all objects.

?? What is a dependency?
A thing that a class needs to do its work, for example a sender or a clock.
?? Why is `LocalTime.now()` inside a class a problem for tests?
The result depends on the real time. You cannot test 7:59 in the evening. With a clock from outside you can.
?? Which way of injection is the best default?
The constructor. The object is complete from the start, and everybody sees what it needs.
?? What is the difference between dependency inversion and dependency injection?
Inversion is the principle: depend on interfaces. Injection is the technique: hand the helper in from outside.
?? Do you need a framework for it?
No. A constructor and a main method that connects the objects are enough.
