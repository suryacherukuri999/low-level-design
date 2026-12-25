title: Interfaces: a promise without code
sum: How one small promise lets you swap parts, test without real devices, and add new kinds without touching old code.
words: interface contract implements abstract class ABC Protocol duck typing dependency injection coupling plug in mock fake test default method multiple interfaces
code: bad good good good
---
An **interface** is a list of methods without code. It says **what** somebody can do and is silent about **how**. A class that *implements* the interface signs the promise: "I have all these methods."

> ex: The socket in the wall|The socket does not know if you plug in a lamp, a fan or a phone. It only promises: power, two holes, this distance. Whoever fits, works. And the lamp maker never has to call the electrician.

## The problem: the clock knows every signal by name
An alarm clock wakes you up. First it only had a bell. Then the maker added a radio, then a light.

```java
class OldClock {
    private final String signal;
    OldClock(String signal) { this.signal = signal; }

    void ring() {
        if (signal.equals("bell")) {
            System.out.println("RING RING");
        } else if (signal.equals("radio")) {
            System.out.println("music, volume 3");
        } else if (signal.equals("light")) {
            System.out.println("lamp gets brighter");
        }
    }
}

new OldClock("radio").ring();
```
```python
class OldClock:
    def __init__(self, signal: str) -> None:
        self._signal = signal

    def ring(self) -> None:
        if self._signal == "bell":
            print("RING RING")
        elif self._signal == "radio":
            print("music, volume 3")
        elif self._signal == "light":
            print("lamp gets brighter")

OldClock("radio").ring()
```
```text
music, volume 3
```

Next week somebody wants a pillow that shakes. You open the clock again, add a branch, and must test bell, radio and light again, because they live in the same method. The same happens in `stop()` and in `test()`: **one new signal, three places to change.**

::flow The clock hangs on every single signal
OldClock:hl@1,0
Bell:s@0,1 | Radio:s@1,1 | Light:s@2,1
Pillow:bad@2,0
OldClock > Bell
OldClock > Radio
OldClock > Light
Pillow => OldClock: open me and change me
::

## The idea: the clock asks for a promise
What does the clock really need? Something it can `start` and `stop`. It does not care what it is. We write this down as an interface.

::uml The clock knows only the promise. Three classes keep it
AlarmClock@0,0 | - signal: WakeUpSignal | + ring() | + snooze()
interface WakeUpSignal:hl@1.5,0 | + start() | + stop()
Bell@0.5,1 | + start() | + stop() | Radio@1.5,1 | - volume: int | + start() | + stop() | Lamp@2.5,1 | - watts: int | + start() | + stop()
AlarmClock --> WakeUpSignal: uses
Bell ..|> WakeUpSignal
Radio ..|> WakeUpSignal
Lamp ..|> WakeUpSignal
::

Read the picture like this: the dashed lines with the white triangle mean "keeps the promise of". The clock has one line only, and it goes to the promise.

```java
interface WakeUpSignal {
    void start();
    void stop();
}

class Bell implements WakeUpSignal {
    @Override public void start() { System.out.println("RING RING"); }
    @Override public void stop() { System.out.println("bell is quiet"); }
}

class Radio implements WakeUpSignal {
    private final int volume;
    Radio(int volume) { this.volume = volume; }

    @Override public void start() { System.out.println("music, volume " + volume); }
    @Override public void stop() { System.out.println("radio off"); }
}

class AlarmClock {
    private final WakeUpSignal signal;

    AlarmClock(WakeUpSignal signal) { this.signal = signal; }

    void ring() { signal.start(); }
    void snooze() { signal.stop(); }
}
```
```python
from abc import ABC, abstractmethod

class WakeUpSignal(ABC):
    @abstractmethod
    def start(self) -> None: ...

    @abstractmethod
    def stop(self) -> None: ...

class Bell(WakeUpSignal):
    def start(self) -> None:
        print("RING RING")

    def stop(self) -> None:
        print("bell is quiet")

class Radio(WakeUpSignal):
    def __init__(self, volume: int) -> None:
        self._volume = volume

    def start(self) -> None:
        print(f"music, volume {self._volume}")

    def stop(self) -> None:
        print("radio off")

class AlarmClock:
    def __init__(self, signal: WakeUpSignal) -> None:
        self._signal = signal

    def ring(self) -> None:
        self._signal.start()

    def snooze(self) -> None:
        self._signal.stop()
```

Look at the constructor: the clock does not *make* its signal, it **gets it from outside**. This is called [dependency injection](dependency-injection.html): the thing you depend on is handed in.

```java
AlarmClock clock = new AlarmClock(new Radio(3));
clock.ring();
clock.snooze();
new AlarmClock(new Bell()).ring();
```
```python
clock = AlarmClock(Radio(3))
clock.ring()
clock.snooze()
AlarmClock(Bell()).ring()
```
```text
music, volume 3
radio off
RING RING
```

::useq The clock says "start". It does not know that a radio is listening
You:actor | clock: AlarmClock | signal: Radio
0>1: ring()
1>2: start()
2: music, volume 3
2-->1: done
1-->0: done
0>1: snooze()
1>2: stop()
2-->1: done
1-->0: done
::

## The shaking pillow, second try
Now the new signal is one new class. The clock, the bell and the radio stay closed, and nobody has to test them again.

::uml Only the violet class is new
AlarmClock:dim@0,0
interface WakeUpSignal:dim@1.5,0 | + start() | + stop()
Bell:dim@0.5,1 | Radio:dim@1.5,1 | ShakingPillow:new@2.5,1 | + start() | + stop()
AlarmClock --> WakeUpSignal
Bell ..|> WakeUpSignal
Radio ..|> WakeUpSignal
+ ShakingPillow ..|> WakeUpSignal
::

## The same trick makes testing easy
How do you test an alarm clock without waking up the house? You hand in a signal that makes no noise and only writes down what happened. Such a stand-in is called a **fake**.

```java
class SilentSignal implements WakeUpSignal {
    final java.util.List<String> log = new java.util.ArrayList<>();
    @Override public void start() { log.add("start"); }
    @Override public void stop() { log.add("stop"); }
}

SilentSignal fake = new SilentSignal();
AlarmClock underTest = new AlarmClock(fake);
underTest.ring();
underTest.snooze();
System.out.println(String.join(", ", fake.log));
```
```python
class SilentSignal(WakeUpSignal):
    def __init__(self) -> None:
        self.log: list[str] = []

    def start(self) -> None:
        self.log.append("start")

    def stop(self) -> None:
        self.log.append("stop")

fake = SilentSignal()
under_test = AlarmClock(fake)
under_test.ring()
under_test.snooze()
print(", ".join(fake.log))
```
```text
start, stop
```

::flow Same clock, two surroundings
AlarmClock:s@1,0
Radio, loud:ok@0,1 | SilentSignal, a list:w@2,1
At home:t@0,2 | In the test:t@2,2
AlarmClock > Radio, loud
AlarmClock > SilentSignal, a list
At home > Radio, loud
In the test > SilentSignal, a list
::

## One class, several promises
A bedside lamp can wake you up, and it can also be a normal lamp. In Java a class has only one parent, but it may sign as many interfaces as it likes. Each user sees only the promise it needs.

::uml One lamp, seen by two different users
interface WakeUpSignal@0,0 | + start() | + stop() | interface Dimmable@1,0 | + setBrightness(percent)
BedsideLamp:hl@0.5,1 | - percent: int
AlarmClock@-1,0 | PhoneApp@2,0
BedsideLamp ..|> WakeUpSignal
BedsideLamp ..|> Dimmable
AlarmClock --> WakeUpSignal
PhoneApp --> Dimmable
::

## Interface or abstract class?
::stack Two kinds of unfinished plans
cols: | Interface | [Abstract class](abstraction.html)
{plain} Says | "Can do" | "Is a kind of"
{plain} Holds fields of its own | No, only constants | Yes
{plain} Finished code | Only small `default` methods in Java | As much as you like
{plain} How many per class (Java) | Many | One
{good} Use it when | Different things share an ability | Close relatives share data and code
::

In Python both are written with `ABC`. There is also `Protocol`: with it a class does not even have to sign. If it has the right methods, it fits. People call this *duck typing*: if it walks like a duck and quacks like a duck, treat it as a duck.

## When do you need one?
- There are **two or more ways** to do the same job, now or soon: ways to pay, to send, to sort.
- The other side is **outside your program**: a payment company, a clock, a database. You want to replace it in tests.
- Two teams want to work at the same time. They agree on the interface first.

And when not? If there is one way and no sign of a second one, a plain class is enough. An interface with a single class behind it is one more file to read.

> tip: Good promises are small|Two or three methods, named after what the *user* of the interface needs (`start`, `stop`), not after how one class does it (`openRadioStream`). More in [Interface segregation](isp.html).

## The official words
| They say | It means |
| **Contract** | The whole promise: what the methods do and what they expect |
| **Loose coupling** | The clock knows only the promise, not the radio |
| **Stub, mock** | Stand-ins for tests: one gives fixed answers, one checks the calls |
| **Programming to an interface** | You write your code against the promise, not against one class |

!! My clock depends on the promise WakeUpSignal, not on a radio. A new signal is a new class, the clock stays closed.
!! I hand the signal in through the constructor. So the same clock runs with a radio at home and with a fake in the test.
!! An interface is for an ability that different things share. An abstract class is for close relatives that share data and code.

?? What does an interface contain?
Method names with their inputs and outputs, but no fields of its own and normally no code. It says what, not how.
?? Why does the clock get the signal in its constructor?
If it made the signal itself, it would depend on one concrete class again. From outside you can hand in any signal, also a fake one.
?? How many files change when you add the shaking pillow?
One new class, and the single place where the clock is put together. The clock itself does not change.
?? Can a Java class implement two interfaces?
Yes, as many as you like. It can have only one parent class.
?? When is an interface too much?
When there is only one way to do the job and no second one in sight, and you do not need a stand-in for tests.
